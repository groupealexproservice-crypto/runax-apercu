/**
 * Avis aux personnes touchées par un incident de confidentialité : règles pures (lib/domain/avis-incident.ts), gabarit
 * du courriel, et suite partagée jouée sur le fichier JSON (sur PostgreSQL dans tests/postgres/avis-incident.test.ts).
 */
import { describe, expect, it } from 'vitest';
import {
  estContenuAvis,
  LANGUES_AVIS,
  LONGUEUR_MAX,
  lignesDestinataires,
  nomChamp,
  RUBRIQUES_AVIS,
  TITRES_RUBRIQUES,
  validerContenuAvis,
  type ContenuAvis,
  type TexteAvis,
} from '@/lib/domain/avis-incident';
import { composerCourriel } from '@/lib/serveur/courriel/gabarits';
import { suiteAvisIncident } from '../partages/avis-incident';
import { stockageJsonDeTest } from '../partages/stockages';

suiteAvisIncident(stockageJsonDeTest);

function texte(prefixe: string): TexteAvis {
  return Object.fromEntries(RUBRIQUES_AVIS.map((r) => [r, `${prefixe} ${r}.`])) as TexteAvis;
}

function champs(contenu: ContenuAvis): Record<string, string> {
  return Object.fromEntries(
    LANGUES_AVIS.flatMap((langue) => RUBRIQUES_AVIS.map((r) => [nomChamp(langue, r), contenu[langue][r]])),
  );
}

describe('avis d’incident : texte', () => {
  const contenu: ContenuAvis = { fr: texte('Texte de test'), en: texte('Test text') };

  it('garde chaque rubrique des deux langues, sans les espaces de début et de fin', () => {
    const saisie = champs(contenu);
    saisie['fr-mesures'] = '  Première ligne.\n\nDeuxième ligne.  ';
    const resultat = validerContenuAvis(saisie);
    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    expect(resultat.valeur.fr.mesures).toBe('Première ligne.\n\nDeuxième ligne.');
    expect(resultat.valeur.en).toEqual(contenu.en);
    expect(estContenuAvis(resultat.valeur)).toBe(true);
  });

  it('exige chaque rubrique et limite leur longueur, en comptant les caractères et non les octets', () => {
    const saisie = champs(contenu);
    saisie['fr-periode'] = 'é'.repeat(LONGUEUR_MAX.periode);
    saisie['en-circonstances'] = 'x'.repeat(LONGUEUR_MAX.circonstances + 1);
    saisie['en-periode'] = '   ';
    delete saisie['fr-conseils'];
    const resultat = validerContenuAvis(saisie);
    expect(resultat).toEqual({
      ok: false,
      erreurs: [
        { champ: 'fr-conseils', message: 'Rubrique obligatoire.' },
        { champ: 'en-circonstances', message: 'Ce texte ne doit pas dépasser 2000 caractères.' },
        { champ: 'en-periode', message: 'Rubrique obligatoire, en anglais.' },
      ],
    });
  });

  it('la période tient sur une ligne', () => {
    const saisie = champs(contenu);
    saisie['fr-periode'] = 'Du 1er décembre\nau 3 décembre 2026';
    const resultat = validerContenuAvis(saisie);
    expect(resultat.ok && resultat.valeur.fr.periode).not.toContain('\n');
  });

  it('reconnaît un contenu complet, et seulement lui', () => {
    expect(estContenuAvis(contenu)).toBe(true);
    expect(estContenuAvis(null)).toBe(false);
    expect(estContenuAvis({ fr: contenu.fr })).toBe(false);
    expect(estContenuAvis({ ...contenu, de: contenu.fr })).toBe(false);
    expect(estContenuAvis({ ...contenu, en: { ...contenu.en, conseils: ' ' } })).toBe(false);
    expect(estContenuAvis({ ...contenu, en: { ...contenu.en, autre: 'x' } })).toBe(false);
    const incomplet: Record<string, string> = { ...contenu.fr };
    delete incomplet.conseils;
    expect(estContenuAvis({ ...contenu, fr: incomplet })).toBe(false);
  });
});

describe('avis d’incident : liste des comptes choisis', () => {
  it('lit un pseudo ou une adresse par ligne, ou séparés par une virgule ou un point-virgule, sans doublon', () => {
    expect(
      lignesDestinataires(' Test-Ana \n\nBEN@Example.test;test-ana , cleo@example.test\r\nben@example.test'),
    ).toEqual([
      { type: 'pseudo', valeur: 'test-ana' },
      { type: 'courriel', valeur: 'ben@example.test' },
      { type: 'courriel', valeur: 'cleo@example.test' },
    ]);
    expect(lignesDestinataires(' \n ; , ')).toEqual([]);
  });
});

describe('avis d’incident : courriel', () => {
  const variables = { pseudo: 'test-gabarit', contact: 'https://runax.example.test/contact' };

  it('reprend les six rubriques dans l’ordre, avec leur titre, dans la langue du compte', () => {
    for (const langue of LANGUES_AVIS) {
      const avis = texte(langue === 'fr' ? 'Texte de test' : 'Test text');
      const { texte: corps } = composerCourriel('avis-incident', langue, { ...variables, avis });
      const positions = RUBRIQUES_AVIS.map((r) => corps.indexOf(`${TITRES_RUBRIQUES[langue][r]}\n${avis[r]}`));
      expect(positions.every((p) => p > 0)).toBe(true);
      expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    }
  });

  it('cite la personne responsable quand elle est désignée, sinon le contact de BENEX ATHLETIC', () => {
    const avis = texte('Texte de test');
    const avecResponsable = composerCourriel('avis-incident', 'en', {
      ...variables,
      avis,
      responsable: 'Responsable de test, vie-privee@example.test',
    }).texte;
    expect(avecResponsable).toContain(
      'write to the person in charge of the protection of personal information at BENEX ATHLETIC:\nResponsable de test, vie-privee@example.test',
    );
    expect(avecResponsable).not.toContain(variables.contact);
    const sansResponsable = composerCourriel('avis-incident', 'en', { ...variables, avis, responsable: '' }).texte;
    expect(sansResponsable).toContain(`write to the BENEX ATHLETIC team:\n${variables.contact}`);
  });

  it('refuse de composer un avis sans texte, ou sans moyen de joindre BENEX ATHLETIC', () => {
    expect(() => composerCourriel('avis-incident', 'fr', variables)).toThrow('variable avis manquante');
    expect(() => composerCourriel('avis-incident', 'fr', { pseudo: 'test-gabarit', avis: texte('Texte') })).toThrow(
      'contact',
    );
    expect(() =>
      composerCourriel('avis-incident', 'fr', { ...variables, avis: { ...texte('Texte'), mesures: '' } }),
    ).toThrow('avis.mesures');
  });
});
