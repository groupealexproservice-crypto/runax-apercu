import { describe, expect, it } from 'vitest';
import {
  CHAMPS_OBJECTIF,
  couvreLaDistance,
  joursRestants,
  libelleDistance,
  lireObjectif,
  nomObjectif,
  peutSeConclure,
  prochaineCourse,
  rangerObjectifs,
  resultatDe,
  saisieDepuis,
  type Objectif,
  type ObjectifSaisi,
} from '@/lib/domain/objectifs';
import { recordsParDistance } from '@/lib/domain/records';
import { formaterTemps } from '@/lib/domain/temps';
import { suiteObjectifs } from '../partages/objectifs';
import { stockageJsonDeTest } from '../partages/stockages';

suiteObjectifs(stockageJsonDeTest);

const LE_1ER_MARS = new Date('2027-03-01T15:00:00.000Z');
const saisie = (change: Partial<ObjectifSaisi> = {}): ObjectifSaisi => ({
  ...{ nature: 'course', titre: '', date: '2027-05-02', fuseau: 'America/Montreal', distance: '10000' },
  ...{ autreDistance: '', priorite: 'A', temps: '', terrain: '', note: '' },
  ...change,
});
const lire = (change: Partial<ObjectifSaisi> = {}) => lireObjectif(saisie(change), LE_1ER_MARS);
const objectif = (change: Partial<Objectif> = {}): Objectif => ({
  ...{ id: 'o', nature: 'course', titre: '', date: '2027-05-02', fuseau: 'America/Montreal', distanceM: 10_000 },
  ...{ priorite: 'A', objectifS: null, terrain: null, note: '', etat: 'prevu', resultatS: null, sortieId: null },
  ...change,
});

describe('lecture d’un objectif saisi', () => {
  it('lit une course et un but personnel, et se remet dans le formulaire tel quel', () => {
    const lu = lire({ temps: '45:00', terrain: 'route', titre: '  Course du parc ', note: 'a\r\nb' });
    expect(lu).toEqual({
      champs: {
        ...{ nature: 'course', titre: 'Course du parc', date: '2027-05-02', fuseau: 'America/Montreal' },
        ...{ distanceM: 10_000, priorite: 'A', objectifS: 2700, terrain: 'route', note: 'a\nb' },
      },
    });
    expect(lire({ nature: 'personnel', titre: 'Courir sans m’arrêter', distance: '' })).toMatchObject({
      champs: { distanceM: null, objectifS: null },
    });
    for (const distance of [{ distance: '21097.5' }, { distance: 'autre', autreDistance: '12,5' }]) {
      const avant = lire({ ...distance, temps: '1:45:00' });
      if (!('champs' in avant)) throw new Error('Saisie refusée.');
      expect(lireObjectif(saisieDepuis(avant.champs, formaterTemps), LE_1ER_MARS)).toEqual(avant);
    }
  });

  it('garde les distances exactes, et reconnaît le semi et le marathon écrits à la main', () => {
    const metres = (autreDistance: string) => {
      const lu = lire({ distance: 'autre', autreDistance });
      return 'champs' in lu ? lu.champs.distanceM : lu.erreurs.autreDistance;
    };
    expect(['12,5', '0.8', '21,1', '21.098', '42,195', '42.2', '42,3', '300'].map(metres)).toEqual([
      ...[12_500, 800, 21_097.5, 21_097.5, 42_195, 42_195, 42_300, 300_000],
    ]);
    expect(['', '0', '-3', 'dix', '301', '1,2345'].map(metres)).toEqual(Array(6).fill('distance'));
  });

  it.each([
    [{ nature: 'pari' }, { nature: 'choix' }],
    [{ priorite: 'D' }, { priorite: 'choix' }],
    [{ terrain: 'lune' }, { terrain: 'choix' }],
    [{ fuseau: 'Mars/Phobos' }, { fuseau: 'choix' }],
    [{ distance: '7777' }, { distance: 'choix' }],
    [{ distance: '' }, { distance: 'distanceAbsente' }],
    // Une seule chose à corriger d'abord : la distance, pas le temps qui en dépend.
    [{ distance: '', temps: '45:00' }, { distance: 'distanceAbsente' }],
    [{ nature: 'personnel', distance: '' }, { titre: 'titreAbsent' }],
    [{ nature: 'personnel', titre: 'But', distance: '', temps: '45:00' }, { temps: 'tempsSansDistance' }],
    [{ titre: 'é'.repeat(81) }, { titre: 'titreLong' }],
    [{ note: 'é'.repeat(1001) }, { note: 'noteLongue' }],
    [{ date: '2027-02-29' }, { date: 'date' }],
    [{ date: '1949-12-31' }, { date: 'date' }],
    [{ date: '2033-01-01' }, { date: 'dateLointaine' }],
    [{ temps: '45' }, { temps: 'temps' }],
    [{ temps: '72:00:01' }, { temps: 'temps' }],
    // Une heure quarante-cinq écrite « 1:45 » : une minute quarante-cinq pour un semi.
    [{ temps: '1:45', distance: '21097.5' }, { temps: 'tempsImpossible' }],
  ] as [Partial<ObjectifSaisi>, object][])('refuse %j', (change, erreurs) => {
    expect(lire(change)).toEqual({ erreurs });
  });

  it('accepte le 29 février d’une année bissextile et la dernière date permise', () => {
    for (const date of ['2028-02-29', '2032-12-31', '1950-01-01']) expect(lire({ date })).toHaveProperty('champs');
  });

  it('n’a qu’une liste de champs', () => {
    expect(Object.keys(saisie()).sort()).toEqual([...CHAMPS_OBJECTIF].sort());
  });
});

describe('compte à rebours', () => {
  const restants = (date: string, fuseau: string, instant: string) =>
    joursRestants({ date, fuseau }, new Date(instant));

  it('change de jour à minuit au lieu de la course', () => {
    // 23 h 30 à Montréal le 1er mai : déjà 5 h 30 le 2 à Paris.
    const soir = '2027-05-02T03:30:00.000Z';
    expect(restants('2027-05-02', 'America/Montreal', soir)).toBe(1);
    expect(restants('2027-05-02', 'Europe/Paris', soir)).toBe(0);
    expect(restants('2027-05-02', 'Europe/Paris', '2027-05-01T21:59:59.999Z')).toBe(1);
    expect(restants('2027-05-02', 'Europe/Paris', '2027-05-01T22:00:00.000Z')).toBe(0);
  });

  it('compte des jours entiers aux changements d’heure et en février d’une année bissextile', () => {
    // Montréal avance l'heure le 14 mars 2027 et la recule le 7 novembre ; Paris les 28 mars et 31 octobre.
    expect(restants('2027-03-15', 'America/Montreal', '2027-03-13T17:00:00.000Z')).toBe(2);
    expect(restants('2027-11-08', 'America/Montreal', '2027-11-06T16:00:00.000Z')).toBe(2);
    expect(restants('2027-03-29', 'Europe/Paris', '2027-03-27T12:00:00.000Z')).toBe(2);
    expect(restants('2027-11-01', 'Europe/Paris', '2027-10-30T12:00:00.000Z')).toBe(2);
    expect(restants('2028-03-01', 'Europe/Paris', '2028-02-28T12:00:00.000Z')).toBe(2);
    expect(restants('2027-03-01', 'Europe/Paris', '2027-02-28T12:00:00.000Z')).toBe(1);
  });

  it('range les objectifs par ce qu’ils attendent, et trouve la prochaine course', () => {
    const tous = [
      objectif({ id: 'loin', date: '2027-09-01' }),
      objectif({ id: 'proche-b', date: '2027-04-01', priorite: 'B' }),
      objectif({ id: 'proche-a', date: '2027-04-01' }),
      objectif({ id: 'but', nature: 'personnel', titre: 'But', date: '2027-03-05' }),
      objectif({ id: 'oubli', date: '2027-02-20' }),
      objectif({ id: 'couru', date: '2027-01-10', etat: 'couru' }),
      objectif({ id: 'couru-recent', date: '2027-02-10', etat: 'couru' }),
      objectif({ id: 'abandon', date: '2027-04-02', etat: 'abandonne' }),
    ];
    const { aVenir, aConclure, termines, abandonnes } = rangerObjectifs(tous, LE_1ER_MARS);
    expect([aVenir, aConclure, termines, abandonnes].map((groupe) => groupe.map((o) => o.id))).toEqual([
      ['but', 'proche-b', 'proche-a', 'loin'],
      ['oubli'],
      ['couru-recent', 'couru'],
      ['abandon'],
    ]);
    expect(prochaineCourse(tous, LE_1ER_MARS)?.id).toBe('proche-a');
    expect(prochaineCourse([], LE_1ER_MARS)).toBeNull();
    expect(peutSeConclure(objectif({ nature: 'personnel' }), LE_1ER_MARS)).toBe(true);
    expect(peutSeConclure(objectif({ date: '2027-03-01' }), LE_1ER_MARS)).toBe(true);
    expect(peutSeConclure(objectif({ date: '2027-03-02' }), LE_1ER_MARS)).toBe(false);
  });
});

describe('résultat', () => {
  it('compare un temps écrit à la distance de la course, un temps du journal à sa propre distance', () => {
    const vise = { distanceM: 10_000, objectifS: 2700, resultatS: null };
    expect(resultatDe({ ...vise, resultatS: 2650 }, { distanceM: 10_120, dureeS: 2700 })).toEqual({
      ...{ tempsS: 2650, source: 'saisie', allureSKm: 265, ecartS: -50, autreDistance: false },
    });
    expect(resultatDe(vise, { distanceM: 10_000, dureeS: 2700 })).toMatchObject({ source: 'journal', ecartS: 0 });
    expect(resultatDe(vise, { distanceM: 9_990, dureeS: 2600 })).toEqual({
      ...{ tempsS: 2600, source: 'journal', allureSKm: (2600 * 1000) / 9990, ecartS: null, autreDistance: true },
    });
    expect(resultatDe({ ...vise, objectifS: null }, { distanceM: 10_100, dureeS: 2600 }).ecartS).toBeNull();
    expect(resultatDe(vise, null)).toEqual({
      ...{ tempsS: null, source: null, allureSKm: null, ecartS: null, autreDistance: false },
    });
  });

  it('une sortie couvre une distance selon la règle des records', () => {
    for (const distanceM of [9_999, 10_000, 10_200, 10_201]) {
      const sortie = { id: 's', titre: '', date: '2027-01-01', sport: 'course' as const, doublonDe: null };
      const record = recordsParDistance([{ ...sortie, distanceM, dureeS: 2700, allure: '' }]).find(
        (r) => r.id === '10km',
      );
      expect(couvreLaDistance(distanceM, 10_000)).toBe(record?.sortie !== null);
    }
  });
});

it('nomme une course sans nom par sa distance, dans les deux langues', () => {
  const noms = (distanceM: number) => (['fr', 'en'] as const).map((l) => nomObjectif({ titre: '', distanceM }, l));
  expect(noms(10_000)).toEqual(['Course de 10 km', '10 km race']);
  expect(noms(12_500)).toEqual(['Course de 12,5 km', '12.5 km race']);
  expect(noms(21_097.5)).toEqual(['Semi-marathon', 'Half marathon']);
  expect(noms(42_195)).toEqual(['Marathon', 'Marathon']);
  expect(nomObjectif({ titre: 'Course du parc', distanceM: 10_000 }, 'en')).toBe('Course du parc');
  expect(libelleDistance(5000, 'fr')).toBe('5 km');
});
