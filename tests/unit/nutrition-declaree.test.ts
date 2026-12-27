import { describe, expect, it } from 'vitest';
import {
  syntheseNutritionDeclaree as synthese,
  libelleNutritionDeclaree,
  libelleNutrimentDeclare,
  type DeclarationNutrition,
} from '@/lib/domain/nutrition-declaree';

const solide = (modifications: Partial<DeclarationNutrition> = {}): DeclarationNutrition => ({
  id: 'fixture-a',
  quantite: 150,
  unite: 'g',
  etiquette: {
    source: 'etiquette-declaree',
    base: { type: '100', unite: 'g' },
    valeurs: { glucides: 20, sodium: 40, fibres: 0 },
  },
  ...modifications,
});
const liquide = (modifications: Partial<DeclarationNutrition> = {}): DeclarationNutrition => ({
  id: 'fixture-b',
  quantite: 500,
  unite: 'mL',
  etiquette: {
    source: 'etiquette-declaree',
    base: { type: 'portion', unite: 'mL', taille: 250 },
    valeurs: { glucides: 5, sodium: 10, fibres: 0 },
  },
  ...modifications,
});
describe('Synthèse nutrition déclarative, non prescriptive', () => {
  it('per100/portion conversions exactes, g/mL séparés, nutriments g et sodium mg', () => {
    const r = synthese([solide(), liquide()]);
    expect(r).toMatchObject({
      etat: 'disponible',
      declarations: 2,
      quantites: {
        g: { valeur: 150, unite: 'g', etat: 'complete' },
        mL: { valeur: 500, unite: 'mL', etat: 'complete' },
      },
      nutriments: {
        glucides: { valeur: 40, unite: 'g', etat: 'complete', connues: 2 },
        sodium: { valeur: 80, unite: 'mg', etat: 'complete' },
        fibres: { valeur: 0, etat: 'complete' },
        proteines: { valeur: null, etat: 'indisponible', inconnues: 2 },
      },
    });
  });
  it('étiquette manquante, quantité connue : partiel, pas un total', () => {
    expect(synthese([solide(), liquide({ etiquette: null })])).toMatchObject({
      nutriments: {
        glucides: { valeur: 30, etat: 'partielle', nature: 'sous-total-connu', connues: 1, inconnues: 1 },
      },
    });
  });
  it('quantité manquante, étiquette présente : aucune extrapolation', () => {
    expect(synthese([solide({ quantite: null })])).toMatchObject({
      quantites: { g: { valeur: null, etat: 'indisponible' }, mL: { valeur: null, etat: 'vide' } },
      nutriments: { glucides: { valeur: null, etat: 'indisponible' } },
    });
  });
  it('zéro quantité explicite et étiquette connue, mais étiquette manquante reste inconnue', () => {
    expect(synthese([solide({ quantite: 0 })])).toMatchObject({
      quantites: { g: { valeur: 0, etat: 'complete' } },
      nutriments: { glucides: { valeur: 0, etat: 'complete' }, proteines: { valeur: null } },
    });
    expect(synthese([liquide({ quantite: 0, etiquette: null })])).toMatchObject({
      nutriments: { glucides: { valeur: null, etat: 'indisponible' } },
    });
  });
  it('zéro partiel n’est pas un total, journal vide ne prouve pas zéro', () => {
    expect(synthese([solide(), liquide({ etiquette: null })])).toMatchObject({
      nutriments: { fibres: { valeur: 0, etat: 'partielle' } },
    });
    expect(synthese([])).toMatchObject({
      declarations: 0,
      quantites: { g: { valeur: null, etat: 'vide' } },
      nutriments: { fibres: { valeur: null, etat: 'vide' } },
    });
  });
  it('portion en g et base par100 mL', () => {
    const a = solide({
      quantite: 50,
      etiquette: {
        source: 'etiquette-declaree',
        base: { type: 'portion', unite: 'g', taille: 25 },
        valeurs: { proteines: 2 },
      },
    });
    const b = liquide({
      quantite: 200,
      etiquette: { source: 'etiquette-declaree', base: { type: '100', unite: 'mL' }, valeurs: { proteines: 3 } },
    });
    expect(synthese([a, b])).toMatchObject({ nutriments: { proteines: { valeur: 10, etat: 'complete' } } });
  });
  it.each([NaN, Infinity, -Infinity, -1])('quantité invalide %s refusée', (quantite) => {
    expect(synthese([solide({ quantite })])).toEqual({
      version: 1,
      etat: 'abstention',
      raison: 'declaration-invalide',
    });
  });
  it.each([NaN, Infinity, -1])('valeur étiquette invalide %s refusée', (v) => {
    const a = solide();
    a.etiquette!.valeurs.glucides = v;
    expect(synthese([a])).toMatchObject({ etat: 'abstention', raison: 'declaration-invalide' });
  });
  it.each([0, -1, NaN, Infinity])('portion invalide %s refusée', (taille) => {
    expect(
      synthese([
        liquide({
          etiquette: { source: 'etiquette-declaree', base: { type: 'portion', unite: 'mL', taille }, valeurs: {} },
        }),
      ]),
    ).toMatchObject({ etat: 'abstention' });
  });
  it('unités incompatibles : aucune densité ni conversion inventée', () => {
    expect(synthese([solide({ unite: 'mL' })])).toMatchObject({ etat: 'abstention' });
  });
  it('déduplication par id identique, ordre invariant, même quantité sous id distinct = distinct', () => {
    expect(synthese([solide(), solide(), liquide()])).toEqual(synthese([liquide(), solide()]));
    expect(synthese([solide(), solide({ id: 'fixture-c' })])).toMatchObject({
      declarations: 2,
      nutriments: { glucides: { valeur: 60 } },
    });
  });
  it('même id et contenu divergent : abstention entière', () => {
    expect(synthese([solide(), solide({ quantite: 10 })])).toMatchObject({
      etat: 'abstention',
      raison: 'conflit-rejeu',
    });
  });
  it('somme ou produit débordant, sous-flux positif refusés', () => {
    expect(
      synthese([solide({ quantite: Number.MAX_VALUE }), solide({ id: 'fixture-c', quantite: Number.MAX_VALUE })]),
    ).toMatchObject({ etat: 'abstention', raison: 'arithmetique-invalide' });
    const a = solide({ quantite: Number.MAX_VALUE });
    a.etiquette!.valeurs.glucides = Number.MAX_VALUE;
    expect(synthese([a])).toMatchObject({ etat: 'abstention', raison: 'arithmetique-invalide' });
    expect(synthese([solide({ quantite: Number.MIN_VALUE })])).toMatchObject({
      etat: 'abstention',
      raison: 'arithmetique-invalide',
    });
  });
  it('FR/EN explicites, projection sans IDs/texte libre ni score', () => {
    const a = Object.assign(solide(), { note: 'PRIVATE_FIXTURE' });
    const r = synthese([a]);
    expect(JSON.stringify(r)).not.toMatch(/PRIVATE_FIXTURE|fixture-a|score|objectif/i);
    expect(libelleNutritionDeclaree('partielle', 'fr').etat).toBe('Sous-total connu seulement');
    expect(libelleNutritionDeclaree('partielle', 'en').etat).toBe('Known subtotal only');
    expect(libelleNutritionDeclaree('abstention', 'fr').etat).toContain('refusée');
    expect(libelleNutritionDeclaree('abstention', 'en').etat).toContain('refused');
    expect(libelleNutrimentDeclare('proteines', 'fr')).toEqual({ texte: 'Protéines', unite: 'g' });
    expect(libelleNutrimentDeclare('sodium', 'en')).toEqual({ texte: 'Sodium', unite: 'mg' });
  });
});
