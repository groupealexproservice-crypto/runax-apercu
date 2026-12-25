import { describe, expect, it } from 'vitest';
import {
  attribuer,
  ecartPossible,
  lireReglesConcours,
  manquesDuConcours,
  phrasesDuConcours,
  REGLES_CONCOURS_PAR_DEFAUT,
  suitesDuGagnant,
  VALIDATIONS_CONCOURS,
  validerReglesConcours,
  type EtatDuConcours,
} from '@/lib/domain/concours';

const PRET: EtatDuConcours = {
  interrupteur: true,
  demonstration: false,
  publiee: true,
  validations: [...VALIDATIONS_CONCOURS],
  territoires: ['CA-QC'],
  lots: [{ confirme: true, partenariatApprouve: true, accordSigne: true }],
};

describe('règles du concours', () => {
  it('le nombre de semaines du tirage final tient dans le challenge', () => {
    const saisie = { exclusion: 'semaines', semainesFinal: '3', delaiReponseJours: '14', territoires: ['CA-QC'] };
    const codes = ['CA-QC', 'FR', 'AUTRE'];
    expect(validerReglesConcours(saisie, 4, codes)).toEqual({
      ok: true,
      valeur: { exclusion: 'semaines', semainesFinal: 3, delaiReponseJours: 14, territoires: ['CA-QC'] },
    });
    const refuses = (plus: object) => {
      const r = validerReglesConcours({ ...saisie, ...plus }, 4, codes);
      return r.ok ? [] : r.erreurs.map((e) => e.champ);
    };
    expect(refuses({ semainesFinal: '5' })).toEqual(['semainesFinal']);
    expect(refuses({ semainesFinal: '0', exclusion: 'aucune' })).toEqual(['exclusion', 'semainesFinal']);
    expect(refuses({ delaiReponseJours: '61' })).toEqual(['delaiReponseJours']);
    expect(refuses({ territoires: ['CA-QC', 'BE'] })).toEqual(['territoires']);
    expect(refuses({ territoires: [] })).toEqual([]);
  });

  it('des règles enregistrées abîmées ne se lisent pas : aucun tirage ne part de règles devinées', () => {
    const justes = { ...REGLES_CONCOURS_PAR_DEFAUT, territoires: ['FR'] };
    expect(lireReglesConcours(justes)).toEqual(justes);
    for (const plus of [
      { exclusion: 'autre' },
      { semainesFinal: 0 },
      { delaiReponseJours: 90 },
      { territoires: 'FR' },
    ]) {
      expect(lireReglesConcours({ ...justes, ...plus })).toBeNull();
    }
    expect(lireReglesConcours(null)).toBeNull();
  });

  it('les phrases disent les règles appliquées, dans les deux langues', () => {
    const phrases = (langue: 'fr' | 'en', plus = {}) =>
      phrasesDuConcours({ ...REGLES_CONCOURS_PAR_DEFAUT, ...plus }, langue).join(' ');
    expect(phrases('fr')).toContain('Une chance par personne');
    expect(phrases('fr')).toContain('ne gagne qu’une fois');
    expect(phrases('fr', { exclusion: 'semaines' })).toContain('le tirage final reste ouvert à tous');
    expect(phrases('fr', { semainesFinal: 3 })).toContain('au moins 3 semaines validées');
    expect(phrases('fr')).toContain('au moins une semaine validée');
    expect(phrases('en', { delaiReponseJours: 10 })).toContain('within 10 days');
    expect(phrases('en', { semainesFinal: 3 })).toContain('at least 3 completed weeks');
    // Le territoire se dit par son nom, et seulement quand il y en a un.
    expect(phrases('fr')).not.toContain('Tirage réservé');
    expect(phrasesDuConcours(REGLES_CONCOURS_PAR_DEFAUT, 'fr', ['Québec', 'France'])).toContain(
      'Tirage réservé aux personnes qui ont déclaré l’un de ces territoires à l’inscription : Québec, France.',
    );
  });
});

describe('ouverture d’un concours réel', () => {
  it('demande tout : interrupteur, publication, validations, lots confirmés, accords et partenariats approuvés', () => {
    expect(manquesDuConcours(PRET)).toEqual([]);
    expect(manquesDuConcours({ ...PRET, interrupteur: false })).toEqual(['interrupteur']);
    expect(manquesDuConcours({ ...PRET, publiee: false })).toEqual(['publication']);
    expect(manquesDuConcours({ ...PRET, validations: ['juridique', 'lots'] })).toEqual([
      'reglement',
      'territoires',
      'reclamations',
      'renseignements',
    ]);
    expect(manquesDuConcours({ ...PRET, territoires: [] })).toEqual(['aucun-territoire']);
    expect(manquesDuConcours({ ...PRET, lots: [] })).toEqual(['aucun-lot']);
    const lot = PRET.lots[0]!;
    expect(manquesDuConcours({ ...PRET, lots: [lot, { ...lot, confirme: false }] })).toEqual(['lot-non-confirme']);
    expect(manquesDuConcours({ ...PRET, lots: [{ ...lot, accordSigne: false, partenariatApprouve: false }] })).toEqual([
      'accord',
      'partenariat',
    ]);
  });

  it('une démonstration n’en ouvre jamais, même complète', () => {
    expect(manquesDuConcours({ ...PRET, demonstration: true })).toEqual(['demonstration']);
  });
});

describe('gagnants', () => {
  it('les lots suivent l’ordre du tirage, un par personne, dans l’ordre où ils ont été écrits', () => {
    const lots = [
      { id: 'sac', quantite: 2 },
      { id: 'bon', quantite: 1 },
    ];
    expect(attribuer(['c', 'a', 'd', 'b'], lots)).toEqual([
      { rang: 1, usagerId: 'c', lotId: 'sac' },
      { rang: 2, usagerId: 'a', lotId: 'sac' },
      { rang: 3, usagerId: 'd', lotId: 'bon' },
    ]);
    // Moins de personnes que de lots : les lots restants ne vont à personne.
    expect(attribuer(['a'], lots)).toEqual([{ rang: 1, usagerId: 'a', lotId: 'sac' }]);
    expect(attribuer([], lots)).toEqual([]);
  });

  it('un gagnant est vérifié avant qu’on lui écrive ; un lot remis ne se reprend pas', () => {
    expect(suitesDuGagnant('tire')).toEqual(['verifie', 'ecarte']);
    expect(suitesDuGagnant('verifie')).toEqual(['accepte', 'ecarte']);
    expect(suitesDuGagnant('accepte')).toEqual(['remis', 'ecarte']);
    expect(suitesDuGagnant('remis')).toEqual([]);
    expect(suitesDuGagnant('ecarte')).toEqual([]);
  });

  it('personne ne refuse ni ne tarde avant qu’on lui ait écrit, et une personne qui a accepté a répondu', () => {
    const raisons = ['non-admissible', 'refus', 'sans-reponse'] as const;
    const possibles = (statut: Parameters<typeof ecartPossible>[0]) =>
      raisons.filter((raison) => ecartPossible(statut, raison));
    expect(possibles('tire')).toEqual(['non-admissible']);
    expect(possibles('verifie')).toEqual(['non-admissible', 'refus', 'sans-reponse']);
    expect(possibles('accepte')).toEqual(['non-admissible', 'refus']);
    expect(possibles('remis')).toEqual([]);
  });
});
