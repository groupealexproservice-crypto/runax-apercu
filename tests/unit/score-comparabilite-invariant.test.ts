import { describe, expect, it } from 'vitest';
import { chargeFenetre, lireChargeFenetre } from '@/lib/intelligence/charge-interne';
import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { scorePerformance } from '@/lib/intelligence/performance-score';
import { couvertureScore, envelopperScore, scoreComparable, valeurComparable } from '@/lib/science';

const JOUR = '2026-12-26';

function seance(
  date: string,
  distanceM: number,
  extra: Partial<{ rpe: number | null; dureeS: number; origine: 'saisie' | 'strava'; sport: string }> = {},
) {
  return {
    date,
    distanceM,
    dureeS: extra.dureeS ?? 1800,
    rpe: extra.rpe === undefined ? 5 : extra.rpe,
    doublonDe: null,
    sport: extra.sport ?? 'course',
    origine: extra.origine ?? ('saisie' as const),
  };
}

/** Journal de hausse documenté : score complet 72, tolérance 0,3. */
const HAUSSE = [
  seance('2026-12-01', 5000, { rpe: 4, dureeS: 1800 }),
  seance('2026-12-04', 5000, { rpe: 4, dureeS: 1800 }),
  seance('2026-12-08', 5000, { rpe: 4, dureeS: 1800 }),
  seance('2026-12-16', 12_000, { rpe: 8, dureeS: 3600 }),
  seance('2026-12-20', 12_000, { rpe: 8, dureeS: 3600 }),
  seance('2026-12-24', 12_000, { rpe: 8, dureeS: 3600 }),
];

function instantane(sorties: ReturnType<typeof seance>[]) {
  return assemblerIntelligence({
    aujourdhui: JOUR,
    sorties,
    accordRecuperation: false,
    bilans: [],
    distanceCibleM: null,
    discipline: null,
    objectif: null,
    versionProfil: null,
    tests: [],
    seancesManquees: null,
  });
}

describe('invariant : une donnée absente n’améliore jamais le score', () => {
  it('reproduit le journal complet 72 et refuse toute renormalisation', () => {
    const complet = scorePerformance(HAUSSE, JOUR);
    expect(complet.valeur).toBe(72);
    expect(complet.etat).toBe('complete');
    expect(complet.confiance).toBe('moyenne');
    expect(complet.composantes.tolerance).toBe(0.3);
    expect(scoreComparable(complet)).toBe(true);

    const poidsHorsTolerance =
      complet.composantes.regularite! * 0.25 +
      complet.composantes.progression! * 0.2 +
      complet.composantes.performance! * 0.2 +
      complet.composantes.endurance! * 0.15 +
      complet.composantes.qualite! * 0.1;
    expect(Math.round((100 * poidsHorsTolerance) / 0.9)).toBe(76);
  });

  it('n’augmente ni le score ni la confiance si un RPE manque', () => {
    const complet = scorePerformance(HAUSSE, JOUR);
    const sansRpe = scorePerformance(
      HAUSSE.map((s, i) => (i === HAUSSE.length - 1 ? { ...s, rpe: null } : s)),
      JOUR,
    );
    expect(sansRpe.valeur).toBeNull();
    expect(sansRpe.etat).toBe('indisponible');
    expect(sansRpe.confiance).toBe('insuffisante');
    expect(sansRpe.valeur ?? Number.NEGATIVE_INFINITY).toBeLessThanOrEqual(complet.valeur!);
    expect(scoreComparable(sansRpe)).toBe(false);
    expect(envelopperScore(sansRpe, JOUR)).toMatchObject({ valeur: null, etat: 'indisponible' });
    expect(valeurComparable(envelopperScore(sansRpe, JOUR))).toBeNull();
    expect(couvertureScore(sansRpe.composantes).manquantes).toEqual(expect.arrayContaining(['qualite', 'tolerance']));
  });

  it('n’augmente ni le score ni la confiance si une durée manque', () => {
    const complet = scorePerformance(HAUSSE, JOUR);
    const sansDuree = scorePerformance(
      HAUSSE.map((s, i) => (i === HAUSSE.length - 1 ? { ...s, dureeS: undefined } : s)),
      JOUR,
    );
    expect(chargeFenetre([{ rpe: 5, dureeS: 1800 }])).toBe(150);
    expect(chargeFenetre([{ rpe: 5 }, { rpe: 4 }])).toBeNull();
    expect(lireChargeFenetre([{ rpe: 5 }, { rpe: 4 }])).toMatchObject({
      valeur: null,
      etat: 'indisponible',
      comparable: null,
    });
    expect(sansDuree.valeur).toBeNull();
    expect(sansDuree.composantes.tolerance).toBeNull();
    expect(sansDuree.confiance).toBe('insuffisante');
    expect(sansDuree.valeur ?? Number.NEGATIVE_INFINITY).toBeLessThanOrEqual(complet.valeur!);
    expect(scoreComparable(sansDuree)).toBe(false);
  });

  it('n’élève jamais un score incomplet au-dessus du score complet, séance par séance', () => {
    const complet = scorePerformance(HAUSSE, JOUR);
    for (let index = 0; index < HAUSSE.length; index += 1) {
      const sansRpe = scorePerformance(
        HAUSSE.map((s, i) => (i === index ? { ...s, rpe: null } : s)),
        JOUR,
      );
      const sansDuree = scorePerformance(
        HAUSSE.map((s, i) => (i === index ? { ...s, dureeS: undefined } : s)),
        JOUR,
      );
      expect(sansRpe.valeur).toBeNull();
      expect(sansDuree.valeur).toBeNull();
      expect(sansRpe.confiance).toBe('insuffisante');
      expect(sansDuree.confiance).toBe('insuffisante');
      expect(sansRpe.valeur ?? Number.NEGATIVE_INFINITY).toBeLessThanOrEqual(complet.valeur!);
      expect(sansDuree.valeur ?? Number.NEGATIVE_INFINITY).toBeLessThanOrEqual(complet.valeur!);
    }
  });

  it('ignore Strava sans changer le score comparable', () => {
    const complet = scorePerformance(HAUSSE, JOUR);
    const avecStrava = scorePerformance(
      [...HAUSSE, seance('2026-12-25', 21_000, { rpe: 5, dureeS: 7000, origine: 'strava' })],
      JOUR,
    );
    expect(avecStrava.valeur).toBe(complet.valeur);
    expect(avecStrava.confiance).toBe(complet.confiance);
    expect(instantane([...HAUSSE, seance('2026-12-25', 21_000, { origine: 'strava' })]).stravaExclues).toBe(1);
  });

  it('distingue les quatre états de charge et n’utilise une partielle pour aucune comparaison', () => {
    expect(lireChargeFenetre([])).toMatchObject({ etat: 'vide', valeur: null, comparable: null });
    expect(lireChargeFenetre([{ rpe: null, dureeS: 1800 }])).toMatchObject({
      etat: 'indisponible',
      valeur: null,
      comparable: null,
    });
    expect(
      lireChargeFenetre([
        { rpe: 7, dureeS: 2400 },
        { rpe: null, dureeS: 2400 },
      ]),
    ).toMatchObject({
      etat: 'partielle',
      valeur: 280,
      comparable: null,
      connues: 1,
      inconnues: 1,
    });
    expect(
      lireChargeFenetre([
        { rpe: 7, dureeS: 2400 },
        { rpe: 4, dureeS: 3600 },
      ]),
    ).toMatchObject({
      etat: 'complete',
      valeur: 520,
      comparable: 520,
    });

    const mixte = instantane([
      seance('2026-12-24', 10_000, { rpe: 7, dureeS: 2400 }),
      seance('2026-12-22', 10_000, { rpe: 4, dureeS: 3600 }),
      seance('2026-12-20', 8000, { rpe: null, dureeS: 2400 }),
    ]);
    expect(mixte.charge7).toBe(520);
    expect(mixte.charge7Etat).toBe('partielle');
    expect(mixte.acwr).toBeNull();
    expect(mixte.score.valeur).toBeNull();
    expect(mixte.avertissement.fr).toMatch(/diagnostic/);
  });
});
