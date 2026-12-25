/** Mesures du Performance Lab : nature décidée par la source, bornes, historique et écarts à vérifier. */
import { describe, expect, it } from 'vitest';
import {
  comparerMesures,
  DESCRIPTIONS_INDICATEURS,
  ecartsAVerifier,
  etatDesMesures,
  formaterMesure,
  INDICATEURS,
  moisDepuis,
  natureDeMesure,
  natureDeSortie,
  precedenteComparable,
  sourcesDe,
  validerMesure,
  type Mesure,
  type SaisieMesure,
} from '@/lib/domain/mesures';

const AUJOURDHUI = '2026-12-25';
const SAISIE: SaisieMesure = {
  indicateur: 'fc-max',
  source: 'capteur',
  valeur: '188',
  date: '2026-12-20',
  methode: '',
  realisePar: '',
  note: '',
};
const mesure = (partiel: Partial<Mesure>): Mesure => ({
  id: 'm1',
  indicateur: 'fc-max',
  nature: 'mesuree',
  source: 'capteur',
  valeur: 188,
  methode: '',
  realisePar: '',
  note: '',
  mesureLe: '2026-12-01',
  remplaceId: null,
  retireeLe: null,
  motifRetrait: null,
  creeLe: '2026-12-01T10:00:00.000Z',
  ...partiel,
});
const erreurs = (saisie: Partial<SaisieMesure>, langue: 'fr' | 'en' = 'fr') => {
  const resultat = validerMesure({ ...SAISIE, ...saisie }, AUJOURDHUI, langue);
  return resultat.ok ? [] : resultat.erreurs;
};

describe('nature d’une mesure', () => {
  it('vient de sa source : un laboratoire mesure, une montre estime, une personne déclare', () => {
    expect(natureDeMesure('vo2max', 'laboratoire')).toBe('mesuree');
    expect(natureDeMesure('vo2max', 'montre')).toBe('estimee');
    expect(natureDeMesure('vo2max', 'saisie')).toBe('declaree');
    expect(natureDeMesure('fc-max', 'capteur')).toBe('mesuree');
    expect(natureDeMesure('allure-seuil-2', 'journal')).toBe('estimee');
    expect(natureDeMesure('sudation', 'calcul')).toBe('estimee');
  });

  it('les chiffres d’une sortie : mesurés par une montre, déclarés dès qu’une main les a écrits ou corrigés', () => {
    expect(natureDeSortie({ origine: 'fichier', chiffresCorriges: false })).toBe('mesuree');
    expect(natureDeSortie({ origine: 'fichier', chiffresCorriges: true })).toBe('declaree');
    expect(natureDeSortie({ origine: 'saisie', chiffresCorriges: false })).toBe('declaree');
  });

  it('n’offre pas une source qui n’a pas de sens pour l’indicateur', () => {
    expect(sourcesDe('vo2max')).not.toContain('capteur');
    expect(sourcesDe('economie')).toEqual(['laboratoire']);
    expect(sourcesDe('sodium-sueur')).toEqual(['laboratoire']);
    for (const indicateur of INDICATEURS) {
      expect(sourcesDe(indicateur), indicateur).toContain('laboratoire');
      expect(sourcesDe(indicateur), indicateur).not.toContain('journal');
    }
    expect(erreurs({ indicateur: 'vo2max', source: 'capteur', valeur: '52' })).toEqual([
      { champ: 'source', message: 'Choisissez d’où vient cette valeur.' },
    ]);
  });
});

describe('saisie d’une mesure', () => {
  it('lit une fréquence, une allure et un nombre à virgule', () => {
    const lire = (partiel: Partial<SaisieMesure>) => {
      const resultat = validerMesure({ ...SAISIE, ...partiel }, AUJOURDHUI, 'fr');
      return resultat.ok ? resultat.valeur : null;
    };
    expect(lire({})).toMatchObject({ indicateur: 'fc-max', valeur: 188, nature: 'mesuree', mesureLe: '2026-12-20' });
    expect(lire({ indicateur: 'allure-seuil-2', source: 'saisie', valeur: '4:35' })?.valeur).toBe(275);
    expect(lire({ indicateur: 'vo2max', source: 'montre', valeur: '52,3' })).toMatchObject({
      valeur: 52.3,
      nature: 'estimee',
    });
    expect(lire({ valeur: '188,4' })).toBeNull();
    // « 430 » sans ses deux-points se lirait 430 secondes, soit 7:10 au lieu de 4:30.
    expect(lire({ indicateur: 'allure-seuil-2', source: 'saisie', valeur: '430' })).toBeNull();
  });

  it('refuse une valeur hors des bornes connues, et les dit', () => {
    expect(erreurs({ valeur: '18' })).toEqual([
      { champ: 'valeur', message: expect.stringMatching(/entre\s100\set\s230/i) },
    ]);
    expect(erreurs({ indicateur: 'allure-seuil-2', source: 'saisie', valeur: '1:05' })[0]?.message).toMatch(
      /2:10.*15:00/,
    );
    expect(erreurs({ indicateur: 'vo2max', source: 'montre', valeur: 'cinquante' })[0]?.champ).toBe('valeur');
    expect(erreurs({ valeur: '18' }, 'en')[0]?.message).toMatch(/between 100 and 230/i);
    for (const indicateur of INDICATEURS) {
      const { min, max } = DESCRIPTIONS_INDICATEURS[indicateur];
      expect(max, indicateur).toBeGreaterThan(min);
    }
  });

  it('demande qui a fait une mesure de laboratoire, et une date passée', () => {
    expect(erreurs({ source: 'laboratoire' }).map((e) => e.champ)).toEqual(['realisePar']);
    expect(erreurs({ source: 'laboratoire', realisePar: 'Laboratoire d’exemple' })).toEqual([]);
    expect(erreurs({ date: '2026-12-26' })[0]?.champ).toBe('date');
    expect(erreurs({ date: '1999-12-31' })[0]?.champ).toBe('date');
    expect(erreurs({ date: '2026-02-30' })[0]?.champ).toBe('date');
    expect(erreurs({ note: 'x'.repeat(301) })[0]?.champ).toBe('note');
    expect(erreurs({ indicateur: 'inconnu' })[0]?.champ).toBe('indicateur');
  });
});

describe('lecture des mesures', () => {
  it('garde la dernière de chaque nature : une estimation ne remplace pas une mesure', () => {
    const labo = mesure({ id: 'a', indicateur: 'vo2max', source: 'laboratoire', valeur: 51, mesureLe: '2026-03-01' });
    const montre = mesure({
      id: 'b',
      indicateur: 'vo2max',
      nature: 'estimee',
      source: 'montre',
      valeur: 56,
      mesureLe: '2026-12-01',
    });
    const vieille = mesure({ ...labo, id: 'c', valeur: 48, mesureLe: '2025-03-01' });
    const [etat] = etatDesMesures([vieille, montre, labo]);
    expect(etat).toMatchObject({ indicateur: 'vo2max', mesuree: { id: 'a' }, declaree: null, estimee: { id: 'b' } });
  });

  it('écarte une mesure retirée ou corrigée', () => {
    const fausse = mesure({ id: 'a', valeur: 218, retireeLe: '2026-12-02T10:00:00.000Z', motifRetrait: 'corrigee' });
    const juste = mesure({ id: 'b', valeur: 188, remplaceId: 'a', mesureLe: '2026-11-30' });
    expect(etatDesMesures([fausse, juste])[0]?.mesuree?.id).toBe('b');
    expect(etatDesMesures([fausse])).toEqual([]);
  });

  it('signale des valeurs qui se contredisent, sans en choisir une', () => {
    const max = mesure({ id: 'a', valeur: 170 });
    const seuil = mesure({ id: 'b', indicateur: 'fc-seuil-2', valeur: 176 });
    expect(ecartsAVerifier([max, seuil])).toEqual([{ code: 'seuil-au-dessus-du-max', ids: ['a', 'b'] }]);
    expect(ecartsAVerifier([mesure({ valeur: 190 }), seuil])).toEqual([]);
    // Une estimation trop basse ne met pas en doute une valeur mesurée.
    const montre = mesure({ id: 'e', nature: 'estimee', source: 'montre', valeur: 170, mesureLe: '2026-12-20' });
    expect(ecartsAVerifier([mesure({ valeur: 190 }), montre, seuil])).toEqual([]);
    const lent = mesure({ id: 'c', indicateur: 'allure-seuil-1', valeur: 300 });
    const vite = mesure({ id: 'd', indicateur: 'allure-seuil-2', valeur: 310 });
    expect(ecartsAVerifier([lent, vite])).toEqual([{ code: 'seuils-inverses', ids: ['c', 'd'] }]);
  });

  it('compte les mois écoulés, au jour près', () => {
    expect(moisDepuis('2026-12-25', AUJOURDHUI)).toBe(0);
    expect(moisDepuis('2026-06-25', AUJOURDHUI)).toBe(6);
    expect(moisDepuis('2026-06-26', AUJOURDHUI)).toBe(5);
    expect(moisDepuis('2025-12-25', AUJOURDHUI)).toBe(12);
  });

  it('compare deux mesures seulement si elles viennent de la même méthode', () => {
    const avant = mesure({ indicateur: 'vo2max', source: 'laboratoire', valeur: 50, methode: 'Tapis' });
    const apres = { ...avant, id: 'm2', valeur: 52.5, mesureLe: '2026-12-20' };
    expect(comparerMesures(avant, apres)).toEqual({ comparable: true, ecart: 2.5, raisons: [] });
    expect(comparerMesures(avant, { ...apres, source: 'montre', nature: 'estimee' })).toMatchObject({
      comparable: false,
      raisons: ['nature'],
    });
    expect(comparerMesures(avant, { ...apres, methode: 'Vélo' })).toMatchObject({
      comparable: false,
      raisons: ['methode'],
    });
    expect(comparerMesures(avant, { ...apres, methode: ' tapis ' }).comparable).toBe(true);
    expect(comparerMesures(avant, { ...apres, indicateur: 'vma' })).toMatchObject({ raisons: ['indicateur'] });
  });

  it('compare une mesure à la dernière faite de la même façon, par-dessus celles qui ne se comparent pas', () => {
    const [ancienne, donnee, recente] = [
      mesure({ id: 'm1', indicateur: 'fc-repos', source: 'capteur', valeur: 56, mesureLe: '2026-11-13' }),
      mesure({ id: 'm2', indicateur: 'fc-repos', source: 'saisie', nature: 'declaree', mesureLe: '2026-11-27' }),
      mesure({ id: 'm3', indicateur: 'fc-repos', source: 'capteur', valeur: 53, mesureLe: '2026-12-11' }),
    ];
    // Les précédentes, la plus récente d'abord.
    expect(precedenteComparable(recente, [donnee, ancienne])).toBe(ancienne);
    expect(precedenteComparable(donnee, [ancienne])).toBeNull();
    expect(precedenteComparable(ancienne, [])).toBeNull();
  });

  it('écrit chaque valeur avec son unité, dans la langue de la page', () => {
    const fr = (i: Mesure['indicateur'], v: number) => formaterMesure(i, v, 'fr').replace(/[\u00a0\u202f]/g, ' ');
    expect(fr('fc-max', 188)).toBe('188 bpm');
    expect(fr('allure-seuil-2', 275)).toBe('4:35 /km');
    expect(fr('vo2max', 52.3)).toBe('52,3 ml/kg/min');
    expect(fr('vma', 17.5)).toBe('17,5 km/h');
    expect(formaterMesure('fc-max', 188, 'en')).toBe('188 bpm');
    expect(formaterMesure('sudation', 1.25, 'en')).toBe('1.25 L/h');
  });
});
