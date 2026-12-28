import { describe, expect, it } from 'vitest';
import { formaterAllure } from '@/lib/domain/temps';
import {
  DISTANCE_30_MAX_KM,
  DISTANCE_30_MIN_KM,
  lireEssais,
  lireMetres,
  lireTest30,
  refusDate,
  refusEssai,
  type Essai,
} from '@/lib/performance-lab/zones-terrain';

/**
 * Valeurs attendues calculées hors du code, en fractions exactes : docs/science/zones-et-tests-de-terrain.md. Elles
 * prouvent que le code applique la formule écrite, pas que la formule convient à une personne.
 */
const essais = (...paires: [number, number][]): Essai[] => paires.map(([distanceM, dureeS]) => ({ distanceM, dureeS }));
const DOCUMENT = essais([1200, 243], [2400, 529], [3600, 814]);

function lue(serie: readonly Essai[]) {
  const lecture = lireEssais(serie);
  if ('refus' in lecture) throw new Error(lecture.refus);
  return lecture;
}

describe('test de 30 minutes', () => {
  it('7 200 m : 4,00 m/s, 4:10 au kilomètre, à 0,21 m/s près', () => {
    const limite = lireTest30(7200)!;
    expect(limite.vitesseMS).toBeCloseTo(4, 12);
    expect([limite.allureSKm, limite.lenteSKm, limite.rapideSKm].map(formaterAllure)).toEqual([
      '4:10 /km',
      '4:24 /km',
      '3:58 /km',
    ]);
    expect(limite.lenteSKm).toBeCloseTo(263.852, 3);
    expect(limite.rapideSKm).toBeCloseTo(237.53, 3);
  });

  it('refuse une distance dont la plage sort de 5 à 24 km/h', () => {
    expect([DISTANCE_30_MIN_KM, DISTANCE_30_MAX_KM].map((km) => km.toFixed(3))).toEqual(['2.878', '11.622']);
    expect(lireTest30(2877)).toBeNull();
    expect(lireTest30(2879)).not.toBeNull();
    expect(lireTest30(11_621)).not.toBeNull();
    expect(lireTest30(11_623)).toBeNull();
    for (const distance of [0, -7200, Number.NaN, Number.POSITIVE_INFINITY]) expect(lireTest30(distance)).toBeNull();
  });
});

describe('vitesse critique', () => {
  it('exemple du document : 4,203 m/s, réserve de 178 m, largeur publiée de 0,14 m/s', () => {
    const lecture = lue(DOCUMENT);
    expect(lecture.vitesseMS).toBeCloseTo(4.203148, 6);
    expect(lecture.reserveM).toBeCloseTo(177.936, 3);
    expect(lecture.erreurMS).toBe(0.14);
    expect([lecture.allureSKm, lecture.lenteSKm, lecture.rapideSKm].map(formaterAllure)).toEqual([
      '3:58 /km',
      '4:06 /km',
      '3:50 /km',
    ]);
  });

  it('des essais plus dispersés élargissent la plage au-delà de l’erreur publiée', () => {
    const lecture = lue(essais([1200, 240], [2400, 560], [3000, 780]));
    expect(lecture.vitesseMS).toBeCloseTo(3.363472, 6);
    expect(lecture.erreurMS).toBeCloseTo(0.28189, 5);
    expect([lecture.allureSKm, lecture.lenteSKm, lecture.rapideSKm].map(formaterAllure)).toEqual([
      '4:57 /km',
      '5:25 /km',
      '4:34 /km',
    ]);
  });

  it('un essai vide nomme ses deux champs', () => {
    expect(refusEssai({ distanceM: Number.NaN, dureeS: Number.NaN })).toEqual({
      distanceM: 'distanceEssai',
      dureeS: 'dureeEssai',
    });
  });

  it('l’ordre de saisie ne change rien, et la série donnée reste intacte', () => {
    const inverse = [...DOCUMENT].reverse();
    expect(lireEssais(inverse)).toEqual(lireEssais(DOCUMENT));
    expect(inverse[0]).toEqual({ distanceM: 3600, dureeS: 814 });
  });

  it.each([
    ['deux essais', essais([1200, 243], [3600, 814]), 'nombreEssais'],
    ['quatre essais', [...DOCUMENT, ...essais([3000, 670])], 'nombreEssais'],
    ['un essai de moins de 2 minutes', essais([600, 119], [2400, 529], [3600, 814]), 'dureeEssai'],
    ['un essai de plus de 15 minutes', essais([1200, 243], [2400, 529], [3900, 901]), 'dureeEssai'],
    ['une vitesse impossible', essais([1200, 170], [2400, 529], [3600, 814]), 'vitesseEssai'],
    ['une distance illisible', essais([Number.NaN, 243], [2400, 529], [3600, 814]), 'distanceEssai'],
    ['deux distances identiques', essais([1200, 243], [2400, 529], [2400, 560]), 'distancesIdentiques'],
    ['un essai plus long couru plus vite', essais([1200, 300], [2400, 529], [3600, 814]), 'vitesseNeBaissePas'],
    ['la même vitesse partout', essais([1200, 300], [2400, 600], [3600, 900]), 'vitesseNeBaissePas'],
    ['des essais trop proches', essais([1200, 243], [1600, 340], [2400, 542]), 'essaisTropProches'],
    ['une série irrégulière', essais([1000, 160], [2000, 330], [2100, 890]), 'essaisIrreguliers'],
  ])('%s : aucune limite, et la raison', (_nom, serie, refus) => {
    expect(lireEssais(serie)).toEqual({ refus });
  });

  it('les bornes exactes sont admises : 2 et 15 minutes, 5 minutes d’écart', () => {
    expect(refusEssai({ distanceM: 600, dureeS: 120 })).toEqual({});
    expect(refusEssai({ distanceM: 3600, dureeS: 900 })).toEqual({});
    expect(lireEssais(essais([1200, 243], [1600, 340], [2400, 543]))).toHaveProperty('vitesseMS');
  });

  it('dès que la vitesse baisse à chaque essai, vitesse critique et réserve sont positives', () => {
    let graine = 7;
    const alea = () => (graine = (graine * 48_271) % 2_147_483_647) / 2_147_483_647;
    let lues = 0;
    for (let i = 0; i < 4000; i += 1) {
      const serie = Array.from({ length: 3 }, () => {
        const dureeS = 120 + Math.floor(alea() * 781);
        return { dureeS, distanceM: Math.round(dureeS * (1.5 + alea() * 5)) };
      });
      const lecture = lireEssais(serie);
      if ('refus' in lecture) continue;
      lues += 1;
      expect(lecture.vitesseMS).toBeGreaterThan(0);
      expect(lecture.reserveM).toBeGreaterThan(0);
      expect(lecture.lenteSKm).toBeGreaterThan(lecture.allureSKm);
      expect(lecture.rapideSKm).toBeLessThan(lecture.allureSKm);
    }
    expect(lues).toBeGreaterThan(100);
  });
});

it('une date illisible ou future est refusée, et des mètres se lisent avec ou sans espace', () => {
  expect(refusDate('2026-12-28', '2026-12-28')).toBeNull();
  expect(refusDate('2026-12-29', '2026-12-28')).toBe('dateFuture');
  expect(refusDate('1949-12-31', '2026-12-28')).toBe('date');
  expect(refusDate('hier', '2026-12-28')).toBe('date');
  expect(['1200', '1 200', ' 3\u00a0600 '].map(lireMetres)).toEqual([1200, 1200, 3600]);
  for (const saisie of ['', '1,2', '1.2', '-1200', '1200 m', '123456']) expect(lireMetres(saisie)).toBeNaN();
});
