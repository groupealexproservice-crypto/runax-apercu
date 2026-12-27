import { describe, expect, it, vi } from 'vitest';
import { DISTANCES_CALCUL } from '@/lib/domain/riegel';
import { passagesObjectif } from '@/lib/performance-lab/race';
import {
  BORNES_OBJECTIF,
  calculerPassagesObjectif,
  DISTANCES_OBJECTIF_IDS,
  type EntreeObjectif,
  type MotifObjectifInvalide,
  type ResultatObjectif,
} from '@/lib/race-strategy/objectifs';

type Calcule = Extract<ResultatObjectif, { statut: 'calcule' }>;
const ENTREE: EntreeObjectif = { distanceId: '10km', objectifS: 2400 };

function calcule(entree: unknown, langue: 'fr' | 'en' = 'fr'): Calcule {
  const resultat = calculerPassagesObjectif(entree, langue);
  expect(resultat.statut).toBe('calcule');
  if (resultat.statut !== 'calcule') throw new Error(resultat.motif);
  return resultat;
}

function refuse(entree: unknown, motif: MotifObjectifInvalide): void {
  const resultat = calculerPassagesObjectif(entree);
  expect(resultat).toMatchObject({ statut: 'invalide', nature: 'objectif-declaratif', motif });
  expect(resultat).not.toHaveProperty('segments');
  expect(resultat).not.toHaveProperty('allureMoyenneSKm');
}

function verifierInvariants(r: Calcule): void {
  const { segments, pasM, objectifS, distanceM } = r;
  expect(r.nature).toBe('objectif-declaratif');
  expect(segments.length).toBe(Math.ceil(distanceM / pasM));
  let metres = 0;
  let secondes = 0;
  for (const [i, s] of segments.entries()) {
    expect(s.rang).toBe(i + 1);
    expect(s.distanceSegmentM).toBeGreaterThan(0);
    expect(s.distanceSegmentM).toBeLessThanOrEqual(pasM);
    expect(s.segmentFractionnaire).toBe(s.distanceSegmentM < pasM);
    if (i < segments.length - 1) expect(s.distanceSegmentM).toBe(pasM);
    expect(Number.isSafeInteger(s.dureeSegmentS)).toBe(true);
    expect(s.dureeSegmentS).toBeGreaterThan(0);
    metres += s.distanceSegmentM;
    secondes += s.dureeSegmentS;
    expect(s.distanceCumuleeM).toBe(metres);
    expect(s.tempsCumuleS).toBe(secondes);
    expect(s.allureSegmentSKm).toBe(s.dureeSegmentS / (s.distanceSegmentM / 1000));
    expect(Number.isFinite(s.allureSegmentSKm)).toBe(true);
  }
  expect(secondes).toBe(objectifS);
  expect(metres).toBe(distanceM);
  expect(r.allureMoyenneSKm).toBe(objectifS / (distanceM / 1000));
  expect(JSON.parse(JSON.stringify(r))).toStrictEqual(r);
}

describe('RACE-MVP-01 — objectif arithmétique déclaré, distinct de toute estimation', () => {
  it('partage le catalogue de distances existant et vérifie les quatre distances exactes', () => {
    const attendues = [5000, 10000, 21097.5, 42195];
    expect(DISTANCES_OBJECTIF_IDS).toEqual(['5km', '10km', 'semi', 'marathon']);
    DISTANCES_OBJECTIF_IDS.forEach((id, i) => {
      expect(DISTANCES_CALCUL.find((d) => d.id === id)?.km).toBe(attendues[i]! / 1000);
      const result = calcule({ distanceId: id, objectifS: 7200 });
      expect(result.distanceM).toBe(attendues[i]);
      verifierInvariants(result);
    });
  });

  it('allure régulière par défaut: 10 km en 40 min, dix segments de 240 s', () => {
    const result = calcule(ENTREE);
    expect(result).toMatchObject({
      nature: 'objectif-declaratif',
      profil: 'regulier',
      decalagePct: 0,
      pasM: 1000,
      distanceM: 10000,
      objectifS: 2400,
      allureMoyenneSKm: 240,
    });
    expect(result.segments.map((s) => s.dureeSegmentS)).toEqual(Array(10).fill(240));
    expect(result.segments.at(-1)?.tempsCumuleS).toBe(2400);
    expect(result.segments.at(-1)?.segmentFractionnaire).toBe(false);
    expect(result.libelles.avertissement).toContain('Aucun chrono');
    expect(result).not.toHaveProperty('prediction');
    expect(result).not.toHaveProperty('score');
    verifierInvariants(result);
  });

  it('conserve la dernière fraction exacte: semi 97,5 m, marathon 195 m', () => {
    const semi = calcule({ distanceId: 'semi', objectifS: 5400 });
    const marathon = calcule({ distanceId: 'marathon', objectifS: 10800 });
    expect(semi.segments).toHaveLength(22);
    expect(semi.segments.at(-1)).toMatchObject({
      distanceSegmentM: 97.5,
      distanceCumuleeM: 21097.5,
      dureeSegmentS: 25,
      tempsCumuleS: 5400,
      segmentFractionnaire: true,
    });
    expect(marathon.segments).toHaveLength(43);
    expect(marathon.segments.at(-1)).toMatchObject({
      distanceSegmentM: 195,
      distanceCumuleeM: 42195,
      dureeSegmentS: 50,
      tempsCumuleS: 10800,
      segmentFractionnaire: true,
    });
    verifierInvariants(semi);
    verifierInvariants(marathon);
  });

  it('découpage configurable: 5 km, pas de 2 km, fraction de 1 km', () => {
    const r = calcule({ distanceId: '5km', objectifS: 1600, pasM: 2000 });
    expect(r.segments.map((s) => [s.distanceSegmentM, s.dureeSegmentS])).toEqual([
      [2000, 640],
      [2000, 640],
      [1000, 320],
    ]);
    expect(r.segments.map((s) => s.tempsCumuleS)).toEqual([640, 1280, 1600]);
    verifierInvariants(r);
  });

  it('arrondit les cumuls rationnels, demi-seconde vers le supérieur, somme exacte sans dérive', () => {
    const demi = calcule({ distanceId: '5km', objectifS: 1001, pasM: 2500 });
    expect(demi.segments.map((s) => s.dureeSegmentS)).toEqual([501, 500]);
    const dix = calcule({ distanceId: '10km', objectifS: 2211 });
    expect(dix.segments.map((s) => s.dureeSegmentS)).toEqual([221, 221, 221, 221, 222, 221, 221, 221, 221, 221]);
    verifierInvariants(demi);
    verifierInvariants(dix);
  });

  it('régulier: parité de temps cumulés avec le helper Lab historique sans lui emprunter son étiquette estimation', () => {
    for (const distanceId of DISTANCES_OBJECTIF_IDS) {
      const r = calcule({ distanceId, objectifS: 7200 });
      const historique = passagesObjectif(r.distanceM, r.objectifS);
      expect(historique?.map((p) => p.tempsCumule)).toEqual(r.segments.map((s) => s.tempsCumuleS));
      expect(r.nature).toBe('objectif-declaratif');
      // Le helper historique arrondit les km à deux décimales, le nouveau conserve 97,5 m exactement.
      expect(r.segments.at(-1)?.distanceCumuleeM).toBe(r.distanceM);
    }
  });

  it('progressif +10% / −10%: variation choisie, cumul à mi-course et somme exacte', () => {
    const base = { ...ENTREE, pasM: 2500, profil: 'progressif' };
    const positif = calcule({ ...base, decalagePct: 10 });
    const negatif = calcule({ ...base, decalagePct: -10 });
    expect(positif.segments.map((s) => s.dureeSegmentS)).toEqual([645, 615, 585, 555]);
    expect(negatif.segments.map((s) => s.dureeSegmentS)).toEqual([555, 585, 615, 645]);
    expect(positif.segments[1]?.tempsCumuleS).toBe(1260);
    expect(negatif.segments[1]?.tempsCumuleS).toBe(1140);
    verifierInvariants(positif);
    verifierInvariants(negatif);
  });

  it('progressif choisi à 0% donne les mêmes nombres que régulier', () => {
    const base = { distanceId: 'semi', objectifS: 5939, pasM: 1600 };
    const regulier = calcule(base);
    const neutre = calcule({ ...base, profil: 'progressif', decalagePct: -0 });
    expect(neutre.segments).toStrictEqual(regulier.segments);
    expect(neutre.decalagePct).toBe(0);
    expect(neutre.libelles.profil).not.toBe(regulier.libelles.profil);
  });

  it('refuse d’arrondir un segment à zéro au lieu d’inventer un temps', () => {
    refuse({ ...ENTREE, objectifS: 1 }, 'arrondi');
    refuse({ distanceId: '5km', objectifS: 49, pasM: 100 }, 'arrondi');
    refuse({ distanceId: 'semi', objectifS: 22, pasM: 1000, profil: 'progressif', decalagePct: 20 }, 'arrondi');
    // Bornes techniques, pas une performance humaine possible.
    const r = calcule({ distanceId: '5km', objectifS: 50, pasM: 100 });
    expect(r.segments.every((s) => s.dureeSegmentS === 1)).toBe(true);
    verifierInvariants(r);
    const unique = calcule({ distanceId: '5km', objectifS: 1, pasM: 5000 });
    expect(unique.segments).toHaveLength(1);
    expect(unique.segments[0]?.tempsCumuleS).toBe(1);
    verifierInvariants(unique);
  });

  it('invariants sur 360 cas déterministes (4 distances × 5 pas × 3 durées × 6 répartitions)', () => {
    for (const distanceId of DISTANCES_OBJECTIF_IDS) {
      for (const pasM of [100, 333, 1000, 1054, 5000]) {
        for (const objectifS of [10000, 10801, BORNES_OBJECTIF.objectifMaxS]) {
          for (const p of [null, -20, -1, 0, 1, 20]) {
            const r = calcule({
              distanceId,
              pasM,
              objectifS,
              ...(p === null ? {} : { profil: 'progressif', decalagePct: p }),
            });
            verifierInvariants(r);
          }
        }
      }
    }
  });

  it('libellés FR/EN localisés, valeurs et états identiques ; pas de mutation, pas de données personnelles', () => {
    const entree = Object.freeze({ distanceId: 'semi', objectifS: 6912, profil: 'progressif', decalagePct: 5 });
    const fr = calcule(entree, 'fr');
    const en = calcule(entree, 'en');
    const sansLibelles = (r: Calcule) => ({ ...r, libelles: null });
    expect(sansLibelles(fr)).toStrictEqual(sansLibelles(en));
    expect(fr.libelles.distanceChoisie).toBe('Semi-marathon');
    expect(en.libelles.distanceChoisie).toBe('Half marathon');
    expect(en.libelles.avertissement).toContain('not a fitness prediction');
    expect(en.libelles.profil).toBe('Chosen progressive variation');
    expect(calculerPassagesObjectif({ ...ENTREE, objectifS: 0 }, 'en')).toMatchObject({
      statut: 'invalide',
      motif: 'duree',
      message: expect.stringContaining('whole-second goal'),
    });
    expect(calcule(entree)).toStrictEqual(fr);
    expect(fr).not.toHaveProperty('athleteId');
    expect(fr).not.toHaveProperty('compte');
    expect(fr).not.toHaveProperty('rpe');
  });
});

describe('RACE-MVP-01 — refus bornés, absence de conversion silencieuse', () => {
  it.each([undefined, null, [], '', 42, false, Object.create({ ...ENTREE }), { ...ENTREE, athleteId: 'inutile' }])(
    'refuse entrée non contractuelle',
    (entree) => refuse(entree, 'entree'),
  );
  it('ne lit pas les accesseurs et refuse symboles/champs supplémentaires', () => {
    const getter = vi.fn(() => 2400);
    const hostile = {
      distanceId: '10km',
      get objectifS() {
        return getter();
      },
    };
    refuse(hostile, 'entree');
    expect(getter).not.toHaveBeenCalled();
    refuse({ ...ENTREE, [Symbol('secret')]: 'valeur' }, 'entree');
    refuse(JSON.parse('{"distanceId":"10km","objectifS":2400,"__proto__":{}}'), 'entree');
    verifierInvariants(calcule(Object.assign(Object.create(null), ENTREE)));
  });
  it.each(['400m', '3000m', '1km', 'unknown', '', 10_000, null, undefined, {}, 'constructor'])(
    'distance hors catalogue : %s',
    (distanceId) => refuse({ ...ENTREE, distanceId }, 'distance'),
  );
  it.each([
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    -Infinity,
    259201,
    Number.MAX_SAFE_INTEGER,
    Number.MAX_VALUE,
    '2400',
    null,
    undefined,
  ])('objectif hors bornes ou unité : %s', (objectifS) => refuse({ ...ENTREE, objectifS }, 'duree'));
  it.each([0, -100, 99, 100.5, 5001, NaN, Infinity, Number.MAX_VALUE, '1000', null])(
    'pas hors bornes ou unité : %s',
    (pasM) => refuse({ ...ENTREE, pasM }, 'pas'),
  );
  it.each(['autre', '', 1, null, {}, 'REGULIER'])('profil invalide : %s', (profil) =>
    refuse({ ...ENTREE, profil }, 'profil'),
  );
  it.each([undefined, null, '10', 1.5, 21, -21, NaN, Infinity, -Infinity, Number.MAX_VALUE])(
    'variation progressive absente/hors bornes : %s',
    (decalagePct) => refuse({ ...ENTREE, profil: 'progressif', decalagePct }, 'decalage'),
  );
  it.each([-1, 1, '0', null, NaN])('décalage non nul/non typé en régulier : %s', (decalagePct) =>
    refuse({ ...ENTREE, profil: 'regulier', decalagePct }, 'decalage'),
  );
});
