import { describe, expect, it } from 'vitest';
import { predireRiegel } from '@/lib/domain/riegel';
import { predireCourseIntelligence, type EffortSource } from '@/lib/intelligence/prediction-course';
import { predireCourse } from '@/lib/performance-lab/prediction';

// SCI-02 : propriétés mathématiques et fixtures synthétiques, non une validation physiologique.
// Référence : registre #46, commentaire 8111712647. Les constantes décimales ci-dessous
// sont évaluées indépendamment avec Decimal, précision 50 (1800 ou 3600 * (D/10)^1.06).
// Les valeurs à sept décimales du registre servent de repères, pas d'oracles à 1e-12.
const TOLERANCE_RELATIVE = 1e-12;

function presqueEgal(obtenu: number, attendu: number): void {
  expect(Number.isFinite(obtenu)).toBe(true);
  expect(attendu).toBeGreaterThan(0);
  expect(Math.abs(obtenu - attendu) / attendu).toBeLessThanOrEqual(TOLERANCE_RELATIVE);
}

const JOUR = '2026-12-25';
const EFFORT: EffortSource = { distanceM: 10_000, dureeS: 1800, date: '2026-12-20', sport: 'course' };

function restitutions(effort: EffortSource, cibleM: number) {
  return [predireCourseIntelligence(effort, cibleM, JOUR), predireCourse(effort, cibleM, JOUR)] as const;
}

function verifierAbstention(effort: EffortSource, cibleM: number): void {
  for (const prediction of restitutions(effort, cibleM)) {
    expect(prediction).toMatchObject({
      estimeS: null,
      basS: null,
      hautS: null,
      source: null,
      confiance: 'insuffisante',
      nature: 'estimation',
      diagnostic: false,
    });
  }
}

describe('SCI-02 : invariants de Riegel avant arrondi', () => {
  it.each([
    [1800, 10, 1800],
    [1800, 21.0975, 3971.5255459233419725],
    [1800, 42.195, 8280.358799861853365],
    [3600, 21.0975, 7943.051091846683945],
  ])('référence indépendante : %s s sur 10 km vers %s km', (duree, cible, attendu) => {
    presqueEgal(predireRiegel(duree, 10, cible), attendu);
  });

  it('l’identité conserve le temps source sur plusieurs distances et durées positives', () => {
    for (const temps of [0.125, 45.5, 1800, 43_200]) {
      for (const distance of [0.4, 1.5, 10, 21.0975, 42.195]) {
        expect(predireRiegel(temps, distance, distance)).toBe(temps);
      }
    }
  });

  it('l’homogénéité temporelle conserve le facteur d’échelle avant tout arrondi', () => {
    for (const facteur of [0.25, 0.5, 2, 7.75]) {
      for (const [source, cible] of [
        [0.4, 1.5],
        [10, 21.0975],
        [42.195, 5],
      ] as const) {
        presqueEgal(predireRiegel(1800 * facteur, source, cible), facteur * predireRiegel(1800, source, cible));
      }
    }
  });

  it('la composition se conserve à exposant constant sur valeurs non arrondies', () => {
    for (const [a, b, c] of [
      [0.4, 1.5, 10],
      [10, 21.0975, 42.195],
      [42.195, 10, 5],
      [5, 21.0975, 10],
    ] as const) {
      const intermediaire = predireRiegel(1800, a, b);
      presqueEgal(predireRiegel(intermediaire, b, c), predireRiegel(1800, a, c));
    }
  });

  it('la distance cible est strictement monotone à effort source fixe', () => {
    const cibles = [0.4, 1, 5, 9.999999, 10, 10.000001, 21.0975, 42.195];
    for (const temps of [45.5, 1800, 43_200]) {
      for (const source of [0.4, 10, 42.195]) {
        const valeurs = cibles.map((cible) => predireRiegel(temps, source, cible));
        let precedente = 0;
        for (const valeur of valeurs) {
          expect(valeur).toBeGreaterThan(precedente);
          precedente = valeur;
        }
      }
    }
  });
});

describe('SCI-02 : frontière numérique de la restitution canonique', () => {
  it('l’arrondi par les deux lectures reste non décroissant, avec entiers sûrs positifs', () => {
    let precedent = 0;
    for (const cible of [1500, 5000, 9999, 10_000, 10_001, 21_097.5, 42_195]) {
      const [intel, lab] = restitutions(EFFORT, cible);
      expect(lab).toEqual(intel);
      expect(intel).toMatchObject({
        estimeS: Math.round(predireRiegel(EFFORT.dureeS, EFFORT.distanceM / 1000, cible / 1000)),
        nature: 'estimation',
        diagnostic: false,
      });
      for (const valeur of [intel.basS, intel.estimeS, intel.hautS]) {
        expect(typeof valeur).toBe('number');
        expect(Number.isSafeInteger(valeur)).toBe(true);
        expect(valeur).toBeGreaterThan(0);
      }
      if (intel.estimeS === null) throw new Error('Une cible usuelle doit donner une estimation.');
      expect(intel.estimeS).toBeGreaterThanOrEqual(precedent);
      precedent = intel.estimeS;
    }
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'un paramètre non fini (%s) est refusé à la fois dans le domaine et aux frontières de lecture',
    (invalide) => {
      // Les tests ENG-01 vérifient déjà RangeError. Ici les mêmes entrées
      // sont confrontées au garde de restitution, qui doit s'abstenir sans exception.
      expect(() => predireRiegel(invalide, 10, 21.0975)).toThrow(RangeError);
      verifierAbstention({ ...EFFORT, dureeS: invalide }, 21_097.5);
      expect(() => predireRiegel(1800, invalide, 21.0975)).toThrow(RangeError);
      verifierAbstention({ ...EFFORT, distanceM: invalide }, 21_097.5);
      expect(() => predireRiegel(1800, 10, invalide)).toThrow(RangeError);
      verifierAbstention(EFFORT, invalide);
    },
  );

  it('une valeur finie mais non représentable comme entier sûr ne devient pas un chrono publié', () => {
    // Contrairement à Number.MAX_VALUE, cette cible finie produit un résultat fini,
    // mais déjà hors de la plage des entiers sûrs après arrondi.
    const cibleM = 9.6e15;
    const brut = predireRiegel(1800, 10, cibleM / 1000);
    expect(Number.isFinite(brut)).toBe(true);
    expect(Math.round(brut)).toBeGreaterThan(Number.MAX_SAFE_INTEGER);
    verifierAbstention(EFFORT, cibleM);
  });

  it('même un centre sûr est refusé lorsque la borne haute de restitution devient non sûre', () => {
    const cibleM = 9.2e15;
    const centre = Math.round(predireRiegel(1800, 10, cibleM / 1000));
    expect(Number.isSafeInteger(centre)).toBe(true);
    // Effort récent et distances éloignées : fourchette illustrative à 6 %.
    expect(Number.isSafeInteger(Math.round(centre * 1.06))).toBe(false);
    verifierAbstention(EFFORT, cibleM);
  });

  it('un débordement calculé à partir d’entrées finies reste distinct du rejet des paramètres', () => {
    const cibleM = 1e300;
    expect(Number.isFinite(cibleM)).toBe(true);
    expect(predireRiegel(1800, 10, cibleM / 1000)).toBe(Number.POSITIVE_INFINITY);
    verifierAbstention(EFFORT, cibleM);
  });

  it('une sortie brute positive arrondie à zéro ne devient pas une estimation valide', () => {
    const cibleM = 1e-6;
    const brut = predireRiegel(1800, 10, cibleM / 1000);
    expect(brut).toBeGreaterThan(0);
    expect(Math.round(brut)).toBe(0);
    verifierAbstention(EFFORT, cibleM);
  });
});
