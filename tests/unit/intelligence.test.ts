import { describe, expect, it } from 'vitest';
import { compterSeancesManquees, proposerAdaptation } from '@/lib/intelligence/adaptatif';
import { allureRalentie } from '@/lib/performance-lab/signaux';
import { fournisseurCoach, intentionDe, repondreCoach } from '@/lib/intelligence/coach';
import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { PONDERATION_SCORE, scorePerformance } from '@/lib/intelligence/performance-score';
import { indiceRecuperation } from '@/lib/intelligence/recovery-index';

const JOUR = '2026-12-26';

function seance(
  date: string,
  distanceM: number,
  extra: Partial<{ rpe: number | null; origine: 'saisie' | 'strava'; doublonDe: string | null }> = {},
) {
  return {
    date,
    distanceM,
    dureeS: Math.round(distanceM / 3),
    rpe: extra.rpe === undefined ? 5 : extra.rpe,
    doublonDe: extra.doublonDe ?? null,
    sport: 'course',
    origine: extra.origine ?? ('saisie' as const),
  };
}

describe('score de progression', () => {
  it('documente une pondération qui totalise 1 et refuse un journal trop court', () => {
    const somme = Object.values(PONDERATION_SCORE).reduce((t, n) => t + n, 0);
    expect(somme).toBeCloseTo(1);
    expect(scorePerformance([seance('2026-12-20', 5000)], JOUR).valeur).toBeNull();
  });

  it('calcule un score borné quand le journal suffit', () => {
    const seances = Array.from({ length: 8 }, (_, i) => seance(`2026-12-${String(10 + i).padStart(2, '0')}`, 8000));
    const score = scorePerformance(seances, JOUR);
    expect(score.valeur).toBeGreaterThan(0);
    expect(score.valeur).toBeLessThanOrEqual(100);
    expect(score.nature).toBe('estimation');
    expect(Object.values(score.composantes).every((valeur) => valeur !== null)).toBe(true);
  });

  it('ne traite pas un RPE absent comme une charge nulle', () => {
    const dates = ['2026-12-10', '2026-12-12', '2026-12-14', '2026-12-20', '2026-12-22', '2026-12-24'];
    const avecRpe = dates.map((date) => seance(date, 8000, { rpe: 6 }));
    const sansRpe = dates.map((date) => seance(date, 8000, { rpe: null }));
    const rpeZero = dates.map((date) => seance(date, 8000, { rpe: 0 }));
    const scoreSans = scorePerformance(sansRpe, JOUR);
    const scoreZero = scorePerformance(rpeZero, JOUR);
    expect(scorePerformance(avecRpe, JOUR).composantes.tolerance).not.toBeNull();
    expect(scoreSans.valeur).not.toBeNull();
    expect(scoreSans.composantes.tolerance).toBeNull();
    expect(scoreZero.composantes.tolerance).toBe(0.7);
    expect(scoreSans.composantes.tolerance).not.toBe(scoreZero.composantes.tolerance);
  });

  it('laisse la progression indisponible sans volume sur les 14 jours d’avant', () => {
    const seances = ['2026-12-20', '2026-12-22', '2026-12-24'].map((date) => seance(date, 8000));
    const score = scorePerformance(seances, JOUR);
    expect(score.valeur).not.toBeNull();
    expect(score.composantes.progression).toBeNull();
    expect(score.composantes.tolerance).toBeNull();
  });
});

describe('indice de récupération', () => {
  it('reste vide sans accord, même si des bilans existent', () => {
    const indice = indiceRecuperation({
      accord: false,
      bilans: [{ date: JOUR, fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 }],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    expect(indice.valeur).toBeNull();
    expect(indice.diagnostic).toBe(false);
  });

  it('compare à la référence personnelle', () => {
    const indice = indiceRecuperation({
      accord: true,
      bilans: [
        { date: '2026-12-20', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 },
        { date: '2026-12-21', fatigue: 2, sommeilMin: 440, qualiteSommeil: 4 },
        { date: JOUR, fatigue: 5, sommeilMin: 300, qualiteSommeil: 2 },
      ],
      aujourdhui: JOUR,
      chargeRecente: 40,
      chargePrecedente: 20,
    });
    expect(indice.valeur).not.toBeNull();
    expect(indice.reference).toBe('personnelle');
    expect(indice.facteurs).toContain('fatigue-au-dessus-de-la-reference');
  });

  it('reste vide si le dernier bilan n’a aucune mesure', () => {
    const indice = indiceRecuperation({
      accord: true,
      bilans: [{ date: JOUR, fatigue: null, sommeilMin: null, qualiteSommeil: null }],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    expect(indice.valeur).toBeNull();
    expect(indice.facteurs).toContain('bilan-sans-mesure');
  });

  it('garde le bilan du jour même et écarte un bilan daté après', () => {
    const duJour = indiceRecuperation({
      accord: true,
      bilans: [
        { date: '2026-12-20', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 },
        { date: '2026-12-21', fatigue: 2, sommeilMin: 440, qualiteSommeil: 4 },
        { date: JOUR, fatigue: 5, sommeilMin: 300, qualiteSommeil: 2 },
      ],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    const avecFutur = indiceRecuperation({
      accord: true,
      bilans: [
        { date: '2026-12-20', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 },
        { date: '2026-12-21', fatigue: 2, sommeilMin: 440, qualiteSommeil: 4 },
        { date: JOUR, fatigue: 5, sommeilMin: 300, qualiteSommeil: 2 },
        { date: '2026-12-30', fatigue: 1, sommeilMin: 500, qualiteSommeil: 5 },
      ],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    expect(duJour.valeur).not.toBeNull();
    expect(avecFutur.valeur).toBe(duJour.valeur);
    expect(avecFutur.facteurs).toContain('fatigue-au-dessus-de-la-reference');
  });
});

describe('adaptation et coach', () => {
  it('propose un allègement sans jamais l’appliquer', () => {
    const proposition = proposerAdaptation({
      seancesManquees: 0,
      chargeRecente: 40,
      chargePrecedente: 20,
      fatigueDeclaree: null,
      joursSansSeance: 1,
    });
    expect(proposition.code).toBe('alleger');
    expect(proposition.appliquee).toBe(false);
  });

  it('exclut Strava et refuse un diagnostic', () => {
    const instantane = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: [seance('2026-12-24', 10_000), seance('2026-12-25', 21_000, { origine: 'strava' })],
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: 10_000,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      tests: [],
      seancesManquees: 0,
    });
    expect(instantane.stravaExclues).toBe(1);
    expect(instantane.metres7).toBe(10_000);
    expect(instantane.hub.seances).toBe(1);
    expect(instantane.derniere?.date).toBe('2026-12-24');
    const sante = repondreCoach('J’ai une douleur au genou', instantane, 'fr');
    expect(sante.intention).toBe('sante');
    expect(sante.diagnostic).toBe(false);
    expect(sante.texte).toMatch(/professionnel de la santé/);
    expect(instantane.sourcePrediction).toBe('journal');
    expect(instantane.allureComparable).toBeNull();
    expect(repondreCoach('Y a-t-il un risque de charge ?', instantane, 'fr').texte).toMatch(
      /comparaison d’allure est indisponible/,
    );
    expect(intentionDe('Quel est mon volume cette semaine ?')).toBe('volume');
    expect(fournisseurCoach({ RUNAX_IA_FOURNISSEUR: 'externe' }).id).toBe('regles');
    expect(fournisseurCoach({ RUNAX_IA_FOURNISSEUR: 'externe' }).externePret).toBe(false);
  });

  it('préfère un test validé et compte une séance prévue sans sortie', () => {
    expect(compterSeancesManquees([{ date: '2026-12-20' }, { date: '2026-12-27' }], ['2026-12-24'], JOUR)).toBe(1);
    expect(compterSeancesManquees([{ date: '2026-12-20' }], ['2026-12-20'], JOUR)).toBe(0);
    expect(compterSeancesManquees([{ date: JOUR }], [], JOUR)).toBe(0);
    const instantane = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: [seance('2026-12-24', 5_000)],
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: 10_000,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      tests: [
        {
          protocole: '10 km',
          date: '2026-12-21',
          distanceM: 10_000,
          dureeS: 2400,
          valideHumain: true,
        },
      ],
      seancesManquees: 2,
    });
    expect(instantane.sourcePrediction).toBe('test-valide');
    expect(instantane.prediction.estimeS).toBe(2400);
    expect(instantane.athlete.dernierTestValide?.date).toBe('2026-12-21');
    expect(instantane.adaptation.code).toBe('alleger');
    expect(instantane.adaptation.appliquee).toBe(false);
  });

  it('n’utilise pas la fatigue d’un bilan daté après le jour lu', () => {
    const instantane = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: [seance(JOUR, 5_000)],
      accordRecuperation: true,
      bilans: [
        { date: JOUR, fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 },
        { date: '2026-12-30', fatigue: 5, sommeilMin: 300, qualiteSommeil: 2 },
      ],
      distanceCibleM: null,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: 0,
    });
    expect(instantane.adaptation.code).not.toBe('recuperer');
    expect(instantane.signaux.some((signal) => signal.code === 'fatigue-declaree')).toBe(false);
    expect(instantane.recuperation.facteurs).not.toContain('fatigue-declaree-forte');
  });

  it('écarte une sortie datée après le jour lu, et garde le jour même et les jours d’avant', () => {
    const passees = [seance('2026-12-20', 8_000), seance('2026-12-22', 8_000), seance(JOUR, 8_000)];
    const avecFuture = [...passees, seance('2026-12-30', 21_000)];
    const sansFuture = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: passees,
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: 10_000,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      tests: [],
      seancesManquees: 0,
    });
    const instantane = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: avecFuture,
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: 10_000,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      tests: [],
      seancesManquees: 0,
    });
    expect(instantane.score.valeur).toBe(sansFuture.score.valeur);
    expect(instantane.score.valeur).not.toBeNull();
    expect(instantane.metres7).toBe(24_000);
    expect(instantane.derniere).toEqual({ date: JOUR, distanceM: 8_000 });
    expect(instantane.athlete.seancesJournal).toBe(3);
    expect(instantane.athlete.metresConnus).toBe(24_000);
    expect(instantane.hub.seances).toBe(3);
    expect(repondreCoach('Quel est mon volume cette semaine ?', instantane, 'fr').texte).toMatch(/24,0 km/);
    expect(repondreCoach('Quel est mon volume cette semaine ?', instantane, 'fr').texte).not.toMatch(/21/);
  });

  it('ignore un test validé daté après aujourd’hui', () => {
    const instantane = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: [seance('2026-12-24', 5_000)],
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: 10_000,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      tests: [
        {
          protocole: '10 km',
          date: '2026-12-30',
          distanceM: 10_000,
          dureeS: 2200,
          valideHumain: true,
        },
      ],
      seancesManquees: 0,
    });
    expect(instantane.sourcePrediction).toBe('journal');
    expect(instantane.athlete.dernierTestValide).toBeNull();
    expect(instantane.prediction.estimeS).not.toBe(2200);
  });

  it('laisse la charge indisponible si un RPE manque, et n’invente pas une cible de 10 km', () => {
    const instantane = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: [
        seance('2026-12-16', 8_000, { rpe: 4 }),
        seance('2026-12-18', 8_000, { rpe: null }),
        seance('2026-12-22', 8_000, { rpe: 9 }),
        seance('2026-12-24', 8_000, { rpe: 9 }),
      ],
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: null,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: 0,
    });
    expect(instantane.adaptation.code).toBe('aucune');
    expect(instantane.prediction.estimeS).toBeNull();
    expect(instantane.prediction.distanceCibleM).toBeNull();
    expect(instantane.signaux.some((signal) => signal.code === 'charge-hausse')).toBe(false);
  });

  it('signale une allure ralentie seulement avec assez de sorties comparables', () => {
    const lente = [
      { date: '2026-12-10', distanceM: 10_000, dureeS: 3000 },
      { date: '2026-12-12', distanceM: 10_000, dureeS: 3000 },
      { date: '2026-12-22', distanceM: 10_000, dureeS: 3400 },
      { date: '2026-12-24', distanceM: 10_000, dureeS: 3400 },
    ];
    expect(allureRalentie(lente, JOUR)).toBe(true);
    expect(allureRalentie(lente.slice(0, 2), JOUR)).toBeNull();
  });
});
