import { describe, expect, it } from 'vitest';
import {
  CONTESTATION_MAX,
  DECISION_HUMAINE,
  DELAI_CONTESTATION_JOURS,
  EXPLICATION_MAX,
  IDS_REGLES,
  LIBELLES_CONTESTATION,
  REGLES_COMMUNAUTE,
  STATUTS_CONTESTATION,
  descriptionRegle,
  estRegle,
  finDelaiContestation,
  libelleRegle,
  peutContester,
  statutPourSignaleur,
  validerContestation,
  validerDecision,
  validerReponse,
} from '@/lib/domain/moderation';
import { suiteModeration } from '../partages/moderation';
import { stockageJsonDeTest } from '../partages/stockages';

suiteModeration(stockageJsonDeTest);

const DECIDE_LE = '2026-06-01T10:00:00.000Z';

describe('règles de la communauté', () => {
  it('chaque règle a un identifiant unique, un libellé et une description', () => {
    expect(new Set(IDS_REGLES).size).toBe(REGLES_COMMUNAUTE.length);
    for (const regle of REGLES_COMMUNAUTE) {
      expect(regle.libelle.length).toBeGreaterThan(5);
      expect(regle.description.length).toBeGreaterThan(20);
      expect(estRegle(regle.id)).toBe(true);
      expect(libelleRegle(regle.id)).toBe(regle.libelle);
      expect(descriptionRegle(regle.id)).toBe(regle.description);
    }
  });

  it('un identifiant inconnu n’est pas une règle', () => {
    expect(estRegle('autre')).toBe(false);
    expect(estRegle('')).toBe(false);
    expect(libelleRegle('autre')).toBe('Règle inconnue');
    expect(descriptionRegle('autre')).toBe('');
  });

  it('la décision se dit humaine, sans outil automatisé', () => {
    expect(DECISION_HUMAINE).toContain('personne de l’équipe RUNAX');
    expect(DECISION_HUMAINE).toContain('sans outil automatisé');
  });
});

describe('validation de la décision, de la contestation et de la réponse', () => {
  it('la décision exige une règle connue et une explication de 10 à 1000 caractères', () => {
    expect(validerDecision('spam', '  Lien commercial répété.  ')).toEqual({
      ok: true,
      valeur: { regle: 'spam', explication: 'Lien commercial répété.' },
    });
    const sansRien = validerDecision('', '');
    expect(sansRien.ok).toBe(false);
    if (!sansRien.ok) expect(sansRien.erreurs.map((e) => e.champ)).toEqual(['regle', 'explication']);
    expect(validerDecision('spam', 'Trop bref').ok).toBe(false);
    expect(validerDecision('spam', 'Dix lettres').ok).toBe(true);
    expect(validerDecision('spam', 'x'.repeat(EXPLICATION_MAX)).ok).toBe(true);
    const tropLong = validerDecision('spam', 'x'.repeat(EXPLICATION_MAX + 1));
    expect(tropLong.ok).toBe(false);
    if (!tropLong.ok) expect(tropLong.erreurs[0]?.message).toContain(`${EXPLICATION_MAX} caractères`);
  });

  it('les caractères accentués comptent pour un, emoji compris', () => {
    expect(validerDecision('respect', 'é'.repeat(10)).ok).toBe(true);
    expect(validerDecision('respect', '🏃'.repeat(EXPLICATION_MAX)).ok).toBe(true);
  });

  it('la contestation et la réponse ont leurs propres champs et bornes', () => {
    const vide = validerContestation('   ');
    expect(vide.ok).toBe(false);
    if (!vide.ok) expect(vide.erreurs[0]).toEqual({ champ: 'texte', message: expect.stringContaining('contestez') });
    expect(validerContestation('x'.repeat(CONTESTATION_MAX)).ok).toBe(true);
    expect(validerContestation('x'.repeat(CONTESTATION_MAX + 1)).ok).toBe(false);
    const reponse = validerReponse('court');
    expect(reponse.ok).toBe(false);
    if (!reponse.ok) expect(reponse.erreurs[0]?.champ).toBe('reponse');
    expect(validerReponse('Réponse de test suffisante.').ok).toBe(true);
  });
});

describe('délai de contestation', () => {
  it('court six mois au moins depuis la décision', () => {
    expect(DELAI_CONTESTATION_JOURS).toBeGreaterThanOrEqual(183);
    expect(finDelaiContestation(DECIDE_LE)).toBe('2026-12-01T10:00:00.000Z');
  });

  it('se conteste une fois, tant que la décision est en vigueur et jusqu’au terme compris', () => {
    const decision = { etat: 'en-vigueur' as const, contestation: 'aucune' as const, decideLe: DECIDE_LE };
    expect(peutContester(decision, new Date(DECIDE_LE))).toBe(true);
    expect(peutContester(decision, new Date('2026-12-01T10:00:00.000Z'))).toBe(true);
    expect(peutContester(decision, new Date('2026-12-01T10:00:00.001Z'))).toBe(false);
    expect(peutContester({ ...decision, etat: 'levee' }, new Date(DECIDE_LE))).toBe(false);
    for (const contestation of STATUTS_CONTESTATION.filter((s) => s !== 'aucune')) {
      expect(peutContester({ ...decision, contestation }, new Date(DECIDE_LE))).toBe(false);
    }
  });
});

describe('ce que voit la personne qui a signalé', () => {
  it('un libellé par état, sans rien sur la décision adressée à l’auteur', () => {
    expect(statutPourSignaleur('ouvert', false)).toBe('En cours d’examen');
    expect(statutPourSignaleur('ouvert', true)).toBe('Contenu supprimé depuis le signalement');
    expect(statutPourSignaleur('traite', false)).toBe('Contenu retiré par l’équipe');
    expect(statutPourSignaleur('traite', false, true)).toBe('Contenu retiré, puis rétabli après réexamen');
    expect(statutPourSignaleur('traite', true, true)).toBe('Contenu retiré par l’équipe');
    expect(statutPourSignaleur('classe', false)).toBe('Examiné : aucun retrait');
  });

  it('chaque statut de contestation a son libellé', () => {
    for (const statut of STATUTS_CONTESTATION) expect(LIBELLES_CONTESTATION[statut].length).toBeGreaterThan(5);
  });
});
