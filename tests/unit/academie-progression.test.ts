import { describe, expect, it } from 'vitest';
import {
  corrigerEssai,
  progressionEducative as progres,
  sectionEducative,
  type EvenementPedagogique,
  type CatalogueEducatif,
} from '@/lib/domain/academie-progression';
import { CATALOGUE_EDUCATIF as C } from '../fixtures/catalogue-educatif';
const lire = (id: string, section = 'donnee-manquante'): EvenementPedagogique => ({
  id,
  section,
  version: C.version,
  type: 'lecture',
});
const quiz = (id: string, reponses: string[], section = 'donnee-manquante'): EvenementPedagogique => ({
  id,
  section,
  version: C.version,
  type: 'quiz',
  reponses,
});
describe('Academy : progression synthétique versionnée', () => {
  it('sans action, aucun résultat ni achèvement', () => {
    expect(progres(C, []).sections).toEqual([
      { section: 'donnee-manquante', etat: 'non-lue', tentatives: 0, connaissances: null },
      { section: 'lecture-score', etat: 'non-lue', tentatives: 0, connaissances: null },
    ]);
  });
  it('lecture explicite et prérequis, tentative complète, nouvelle tentative puis achèvement', () => {
    const r = progres(C, [
      quiz('a', ['inconnue']),
      lire('b', 'lecture-score'),
      lire('c'),
      quiz('d', ['zero']),
      quiz('e', ['inconnue']),
      lire('f', 'lecture-score'),
      quiz('g', ['non'], 'lecture-score'),
      quiz('h', ['non', 'oui'], 'lecture-score'),
      quiz('i', ['non', 'non'], 'lecture-score'),
    ]);
    expect(r.decisions).toEqual([
      'bloque',
      'bloque',
      'accepte',
      'accepte',
      'accepte',
      'accepte',
      'incomplet',
      'accepte',
      'accepte',
    ]);
    expect(r.sections).toEqual([
      { section: 'donnee-manquante', etat: 'terminee', tentatives: 2, connaissances: { correctes: 1, total: 1 } },
      { section: 'lecture-score', etat: 'terminee', tentatives: 2, connaissances: { correctes: 2, total: 2 } },
    ]);
  });
  it('score zéro explicite ne signifie pas absence ou achèvement', () => {
    expect(progres(C, [lire('a'), quiz('b', ['zero'])]).sections[0]).toMatchObject({
      etat: 'lue',
      tentatives: 1,
      connaissances: { correctes: 0, total: 1 },
    });
  });
  it('réponse inconnue, incomplète et ancienne version ne comptent pas', () => {
    const r = progres(C, [
      lire('a'),
      quiz('b', []),
      quiz('c', ['inconnue', 'zero']),
      quiz('d', ['autre']),
      { ...quiz('e', ['inconnue']), version: 'fixture-0' },
    ]);
    expect(r.decisions).toEqual(['accepte', 'incomplet', 'incomplet', 'invalide', 'invalide']);
    expect(r.sections[0]).toMatchObject({ etat: 'lue', tentatives: 0, connaissances: null });
  });
  it('rejeu exact sans incrément, conflit refuse toute projection, achèvement stable', () => {
    const q = quiz('q', ['inconnue']);
    const r = progres(C, [lire('a'), q, q, quiz('r', ['zero'])]);
    expect(r.decisions).toEqual(['accepte', 'accepte', 'rejeu', 'deja-terminee']);
    expect(r.sections[0]).toMatchObject({ etat: 'terminee', tentatives: 1, connaissances: { correctes: 1, total: 1 } });
    expect(progres(C, [lire('a'), q, quiz('q', ['zero'])])).toMatchObject({
      etat: 'abstention',
      raison: 'conflit-rejeu',
      sections: [],
    });
  });
  it('rejeu d’un événement bloqué ne l’active pas rétroactivement', () => {
    const b = lire('b', 'lecture-score');
    expect(progres(C, [b, lire('a'), quiz('q', ['inconnue']), b]).decisions).toEqual([
      'bloque',
      'accepte',
      'accepte',
      'rejeu',
    ]);
  });
  it('FR/EN mêmes ids et choix, textes distincts, jamais clé de correction', () => {
    const fr = sectionEducative(C, 'donnee-manquante', 'fr')!;
    const en = sectionEducative(C, 'donnee-manquante', 'en')!;
    expect(fr.titre).not.toBe(en.titre);
    expect(fr.quiz[0]!.choix.map((x) => x.id)).toEqual(en.quiz[0]!.choix.map((x) => x.id));
    expect(JSON.stringify(fr)).not.toContain('correcte');
    expect(sectionEducative(C, 'inconnu', 'fr')).toBeNull();
  });
  it.each([
    (c: CatalogueEducatif) => ({ ...c, sections: [] }),
    (c: CatalogueEducatif) => ({ ...c, sections: [{ ...c.sections[0]!, contenu: { fr: 'texte', en: '' } }] }),
    (c: CatalogueEducatif) => ({ ...c, sections: [{ ...c.sections[0]!, prerequis: ['absent'] }] }),
    (c: CatalogueEducatif) => ({ ...c, sections: [{ ...c.sections[0]!, quiz: [] }] }),
    (c: CatalogueEducatif) => ({
      ...c,
      sections: [{ ...c.sections[0]!, quiz: [{ ...c.sections[0]!.quiz[0]!, correcte: 'absente' }] }],
    }),
    (c: CatalogueEducatif) => ({ ...c, sections: [c.sections[0]!, c.sections[0]!] }),
  ])('catalogue incohérent ou traduction absente : abstention', (modifier) => {
    const c = modifier(C);
    expect(sectionEducative(c, 'donnee-manquante', 'fr')).toBeNull();
    expect(progres(c, [lire('a')])).toMatchObject({ etat: 'abstention', raison: 'catalogue-incomplet', sections: [] });
  });
  it('déterminisme, vue indépendante et pas de données identifiantes projetées', () => {
    const e = Object.assign(lire('event-a'), { identite: 'FIXTURE_PRIVEE' });
    const avant = JSON.stringify(C);
    const r = progres(C, [e, quiz('q', ['inconnue'])]);
    expect(progres(C, [e, quiz('q', ['inconnue'])])).toEqual(r);
    expect(JSON.stringify(r)).not.toMatch(/FIXTURE_PRIVEE|event-a|scoreAthlete/);
    expect(JSON.stringify(C)).toBe(avant);
  });
  it('corrige un essai complet de la bonne version, et lui seul', () => {
    const essai = (reponses: Record<string, string>, version = C.version) =>
      corrigerEssai(C, { section: 'donnee-manquante', version, reponses });
    expect(essai({ vide: 'inconnue' })).toEqual({ correctes: 1, total: 1 });
    expect(essai({ vide: 'zero' })).toEqual({ correctes: 0, total: 1 });
    // Une question que la section n'a pas ne change rien à la correction.
    expect(essai({ vide: 'inconnue', autre: 'zero' })).toEqual({ correctes: 1, total: 1 });
    for (const refuse of [essai({}), essai({ vide: 'autre' }), essai({ vide: 'inconnue' }, 'fixture-0')])
      expect(refuse).toBeNull();
    expect(corrigerEssai(C, { section: 'absente', version: C.version, reponses: {} })).toBeNull();
  });
});
