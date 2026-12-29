import { describe, expect, it } from 'vitest';
import {
  comparerTests,
  JOURS_PREVUS_MAX,
  validerJourPrevu,
  validerTest,
  valeursTirees,
  type ContenuTest,
  type SaisieTest,
  type TestFait,
} from '@/lib/domain/tests-sportifs';
import type { CodeProtocole } from '@/lib/domain/protocoles';

const AUJOURDHUI = '2026-12-25';
const saisie = (champs: Record<string, string>, reste: Partial<SaisieTest> = {}): SaisieTest => ({
  jour: '2026-12-20',
  surface: 'piste',
  temperatureC: '12',
  vent: 'nul',
  materiel: '',
  encadrePar: '',
  note: '',
  champs,
  ...reste,
});
const lire = (protocole: CodeProtocole, valeurs: SaisieTest) => validerTest(protocole, valeurs, AUJOURDHUI, 'fr');
const champsRefuses = (protocole: CodeProtocole, valeurs: SaisieTest) => {
  const resultat = lire(protocole, valeurs);
  return resultat.ok ? [] : resultat.erreurs.map(({ champ }) => champ);
};

function fait(
  protocole: CodeProtocole,
  resultats: Record<string, number>,
  conditions: Partial<ContenuTest['conditions']> = {},
  reste: Partial<TestFait> & { encadrePar?: string } = {},
): TestFait {
  const { encadrePar = '', ...test } = reste;
  return {
    id: `test-${JSON.stringify(resultats)}`,
    protocole,
    version: 1,
    jour: '2026-12-20',
    contenu: {
      v: 1,
      conditions: { surface: 'piste', temperatureC: 12, vent: 'nul', materiel: '', ...conditions },
      resultats,
      encadrePar,
      note: '',
    },
    ...test,
  };
}

describe('saisie des résultats d’un test', () => {
  it('garde des nombres lus, dans leurs unités', () => {
    const resultat = lire(
      'palier-fixe',
      saisie({ allure: '5:30', fc: '152', effort: '4' }, { note: ' Belle journée ', materiel: 'Ceinture' }),
    );
    expect(resultat.ok && resultat.valeur).toEqual({
      jour: '2026-12-20',
      contenu: {
        v: 1,
        conditions: { surface: 'piste', temperatureC: 12, vent: 'nul', materiel: 'Ceinture' },
        resultats: { allure: 330, fc: 152, effort: 4 },
        encadrePar: '',
        note: 'Belle journée',
      },
    });
  });

  it('lit une distance écrite avec une espace, et refuse « 430 » pour une allure', () => {
    const trente = lire('trente-minutes', saisie({ distance: '6 400', effort: '9', fc: '' }));
    expect(trente.ok && trente.valeur.contenu.resultats).toEqual({ distance: 6400, effort: 9 });
    expect(champsRefuses('palier-fixe', saisie({ allure: '430', fc: '152', effort: '4' }))).toEqual(['allure']);
  });

  it('demande ce qui est requis, et refuse ce qui sort des bornes', () => {
    expect(champsRefuses('palier-fixe', saisie({}))).toEqual(['allure', 'fc', 'effort']);
    expect(champsRefuses('palier-fixe', saisie({ allure: '5:30', fc: '60', effort: '11' }))).toEqual(['fc', 'effort']);
    expect(champsRefuses('cinq-minutes', saisie({ distance: '2600', effort: '10' }))).toEqual(['distance']);
    expect(champsRefuses('cinq-minutes', saisie({ distance: '1350,5', effort: '10' }))).toEqual(['distance']);
  });

  it('refuse un jour à venir et une surface inconnue ; la météo ne se demande pas sur un tapis', () => {
    const bons = { distance: '1350', effort: '10' };
    expect(champsRefuses('cinq-minutes', saisie(bons, { jour: '2026-12-26' }))).toEqual(['jour']);
    expect(champsRefuses('cinq-minutes', saisie(bons, { surface: 'sentier' }))).toEqual(['surface']);
    expect(champsRefuses('cinq-minutes', saisie(bons, { temperatureC: '70' }))).toEqual(['temperatureC']);
    const tapis = lire('cinq-minutes', saisie(bons, { surface: 'tapis', temperatureC: '21', vent: 'fort' }));
    expect(tapis.ok && tapis.valeur.contenu.conditions).toMatchObject({
      surface: 'tapis',
      vent: null,
      temperatureC: null,
    });
  });

  it('au test de la parole, l’allure difficile est plus rapide que l’allure à l’aise', () => {
    expect(lire('parole', saisie({ aise: '6:15', hesitante: '6:00' })).ok).toBe(true);
    expect(champsRefuses('parole', saisie({ aise: '6:00', hesitante: '6:15' }))).toEqual(['hesitante']);
    expect(champsRefuses('parole', saisie({ aise: '6:00', hesitante: '6:00' }))).toEqual(['hesitante']);
  });

  it('un test de laboratoire nomme qui l’a mené, et garde au moins une valeur', () => {
    expect(champsRefuses('laboratoire', saisie({ 'fc-max': '188' }))).toEqual(['encadrePar']);
    expect(champsRefuses('laboratoire', saisie({}, { encadrePar: 'Laboratoire fictif' }))).toEqual(['resultats']);
    const resultat = lire(
      'laboratoire',
      saisie({ 'fc-max': '188', vo2max: '52,4', vma: '' }, { encadrePar: 'Laboratoire fictif' }),
    );
    expect(resultat.ok && resultat.valeur.contenu.resultats).toEqual({ 'fc-max': 188, vo2max: 52.4 });
    expect(champsRefuses('laboratoire', saisie({ vo2max: '110' }, { encadrePar: 'Laboratoire fictif' }))).toEqual([
      'vo2max',
    ]);
  });

  it('un test se prévoit d’aujourd’hui à six mois', () => {
    expect(validerJourPrevu(AUJOURDHUI, AUJOURDHUI, 'fr').ok).toBe(true);
    expect(validerJourPrevu('2026-12-24', AUJOURDHUI, 'fr').ok).toBe(false);
    expect(validerJourPrevu('2027-06-23', AUJOURDHUI, 'fr').ok).toBe(true);
    expect(validerJourPrevu('2027-06-24', AUJOURDHUI, 'fr').ok).toBe(false);
    expect(JOURS_PREVUS_MAX).toBe(180);
  });
});

describe('valeurs tirées d’un test', () => {
  it('trente minutes : allure au second seuil, avec l’erreur publiée', () => {
    expect(valeursTirees('trente-minutes', { distance: 6000, effort: 9, fc: 171 })).toEqual([
      { indicateur: 'allure-seuil-2', valeur: 300, nature: 'estimee', fourchette: [282, 320] },
      { indicateur: 'fc-seuil-2', valeur: 171, nature: 'estimee', fourchette: [163, 179] },
    ]);
    expect(valeursTirees('trente-minutes', { distance: 6000, effort: 9 })).toHaveLength(1);
  });

  it('cinq minutes : vitesse maximale aérobie, à 2 % près', () => {
    expect(valeursTirees('cinq-minutes', { distance: 1400, effort: 10 })).toEqual([
      { indicateur: 'vma', valeur: 16.8, nature: 'estimee', fourchette: [16.5, 17.1] },
    ]);
  });

  it('parole : un repère entre les deux allures', () => {
    expect(valeursTirees('parole', { aise: 375, hesitante: 360 })).toEqual([
      { indicateur: 'allure-seuil-1', valeur: 360, nature: 'estimee', fourchette: [360, 375] },
    ]);
  });

  it('laboratoire : des valeurs mesurées, sans marge inventée ; palier fixe : rien à en tirer', () => {
    expect(valeursTirees('laboratoire', { vo2max: 52.4, 'fc-max': 188 })).toEqual([
      { indicateur: 'fc-max', valeur: 188, nature: 'mesuree', fourchette: null },
      { indicateur: 'vo2max', valeur: 52.4, nature: 'mesuree', fourchette: null },
    ]);
    expect(valeursTirees('palier-fixe', { allure: 330, fc: 152, effort: 4 })).toEqual([]);
  });
});

describe('deux tests se comparent-ils', () => {
  const palier = (
    fc: number,
    ...reste: [Partial<ContenuTest['conditions']>?, (Partial<TestFait> & { encadrePar?: string })?]
  ) => fait('palier-fixe', { allure: 330, fc, effort: 4 }, ...reste);

  it('oui, faits de la même façon : l’écart ne parle qu’au-delà de la variation habituelle', () => {
    const net = comparerTests(palier(160), palier(152, {}, { jour: '2026-12-24' }));
    expect(net).toMatchObject({ niveau: 'comparables', refus: [], reserves: [] });
    expect(net.ecarts.find(({ champ }) => champ === 'fc')).toEqual({
      champ: 'fc',
      avant: 160,
      apres: 152,
      ecart: -8,
      sens: 'mieux',
    });
    expect(comparerTests(palier(160), palier(154)).ecarts.find(({ champ }) => champ === 'fc')?.sens).toBe('stable');
    expect(comparerTests(palier(150), palier(158)).ecarts.find(({ champ }) => champ === 'fc')?.sens).toBe('moins-bien');
  });

  it('non, sur une autre surface, à une autre allure, par une autre chaleur ou un autre vent, ou d’un autre protocole', () => {
    expect(comparerTests(palier(160), palier(152, { surface: 'tapis', temperatureC: null, vent: null })).refus).toEqual(
      ['surface'],
    );
    expect(comparerTests(palier(160), fait('palier-fixe', { allure: 345, fc: 152, effort: 4 })).refus).toEqual([
      'allure',
    ]);
    expect(comparerTests(palier(160), palier(152, { temperatureC: 26 })).refus).toEqual(['temperature']);
    expect(comparerTests(palier(160), palier(152, { vent: 'fort' })).refus).toEqual(['vent']);
    const autre = comparerTests(palier(160), fait('parole', { aise: 375, hesitante: 360 }));
    expect(autre).toMatchObject({ niveau: 'non-comparables', refus: ['protocole'], ecarts: [] });
  });

  it('sans conclusion quand ils ne se comparent pas : les écarts se lisent, aucun sens n’en sort', () => {
    const { ecarts } = comparerTests(palier(160), palier(152, { surface: 'route' }));
    expect(ecarts.map(({ sens }) => sens)).toEqual([null, null]);
  });

  it('avec réserve, quand il manque la température ou que la version, l’appareil ou le laboratoire a changé', () => {
    expect(comparerTests(palier(160), palier(152, { temperatureC: null }))).toMatchObject({
      niveau: 'avec-reserve',
      reserves: ['temperature-inconnue'],
    });
    expect(comparerTests(palier(160), palier(152, {}, { version: 2 })).reserves).toEqual(['version']);
    expect(comparerTests(palier(160, { materiel: 'Ceinture' }), palier(152, { materiel: 'Montre' })).reserves).toEqual([
      'materiel',
    ]);
    const labo = (vo2max: number, encadrePar: string) => fait('laboratoire', { vo2max }, {}, { encadrePar });
    expect(comparerTests(labo(50, 'Laboratoire A'), labo(52, 'laboratoire a ')).reserves).toEqual([]);
    expect(comparerTests(labo(50, 'Laboratoire A'), labo(52, 'Laboratoire B')).reserves).toEqual(['laboratoire']);
  });

  it('un test maximal se lit à 2 % près ; un test de laboratoire ne se juge pas sans sa marge', () => {
    const cinq = (distance: number) => fait('cinq-minutes', { distance, effort: 10 });
    expect(comparerTests(cinq(1400), cinq(1420)).ecarts[0]).toEqual({
      champ: 'vma',
      avant: 16.8,
      apres: 17,
      ecart: 0.2,
      sens: 'stable',
    });
    expect(comparerTests(cinq(1400), cinq(1440)).ecarts[0]?.sens).toBe('mieux');
    const trente = (distance: number) => fait('trente-minutes', { distance, effort: 9 });
    expect(comparerTests(trente(6000), trente(6200)).ecarts[0]).toMatchObject({
      champ: 'allure-seuil-2',
      sens: 'mieux',
    });
    const labo = (vo2max: number) => fait('laboratoire', { vo2max }, {}, { encadrePar: 'Laboratoire A' });
    expect(comparerTests(labo(50), labo(55)).ecarts).toEqual([
      { champ: 'vo2max', avant: 50, apres: 55, ecart: 5, sens: null },
    ]);
  });

  it('au test de la parole, l’écart doit dépasser la largeur d’un palier', () => {
    const parole = (aise: number, hesitante: number) => fait('parole', { aise, hesitante });
    expect(comparerTests(parole(375, 360), parole(360, 345)).ecarts[0]?.sens).toBe('stable');
    expect(comparerTests(parole(375, 360), parole(355, 340)).ecarts[0]?.sens).toBe('mieux');
  });
});
