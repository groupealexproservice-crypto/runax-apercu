import { describe, expect, it } from 'vitest';
import { chargeFenetre, monotonieFoster, rapportChargeAigueChronique } from '@/lib/intelligence/charge-interne';
import { borner, dansFenetre, estDateIso, joursAvant, joursEntre } from '@/lib/intelligence/dates';
import { AVERTISSEMENT_NON_MEDICAL, expliquerFacteur, expliquerFacteurs } from '@/lib/intelligence/facteurs';
import {
  assemblerIntelligence as assemblerDepuisIndex,
  VERSIONS_MOTEURS as versionsDepuisIndex,
} from '@/lib/intelligence';
import {
  compterStrava,
  seanceAutorisee,
  seancesAutorisees,
  trierParDatePuisDistance,
} from '@/lib/intelligence/filtres';
import { assemblerAthleteNumerique } from '@/lib/intelligence/athlete-numerique';
import { proposerAdaptation } from '@/lib/intelligence/adaptatif';
import { fournisseurCoach, intentionDe, repondreCoach } from '@/lib/intelligence/coach';
import { lireHub } from '@/lib/intelligence/hub';
import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { niveauPratique, PONDERATION_SCORE, scorePerformance } from '@/lib/intelligence/performance-score';
import {
  allureSKm,
  choisirEffortPrediction,
  effortPredictionValide,
  margePrediction,
  predireCourseIntelligence,
} from '@/lib/intelligence/prediction-course';
import { indiceRecuperation } from '@/lib/intelligence/recovery-index';
import { signauxPrudents } from '@/lib/intelligence/risque';
import { VERSIONS_MOTEURS } from '@/lib/intelligence/version';
import { predireRiegel } from '@/lib/domain/riegel';

const JOUR = '2026-12-26';

function seance(
  date: string,
  distanceM: number,
  extra: Partial<{
    rpe: number | null;
    origine: 'saisie' | 'strava' | 'fichier';
    doublonDe: string | null;
    sport: string;
    dureeS: number;
  }> = {},
) {
  return {
    date,
    distanceM,
    dureeS: extra.dureeS ?? Math.round(distanceM / 3),
    rpe: extra.rpe === undefined ? 5 : extra.rpe,
    doublonDe: extra.doublonDe ?? null,
    sport: extra.sport ?? 'course',
    origine: extra.origine ?? ('saisie' as const),
  };
}

function instantaneDe(
  sorties: ReturnType<typeof seance>[],
  extra: Partial<Parameters<typeof assemblerIntelligence>[0]> = {},
) {
  return assemblerIntelligence({
    aujourdhui: JOUR,
    sorties,
    accordRecuperation: false,
    bilans: [],
    distanceCibleM: 10_000,
    discipline: 'route',
    objectif: '10 km',
    versionProfil: 1,
    tests: [],
    seancesManquees: 0,
    ...extra,
  });
}

describe('dates, filtres et charge interne', () => {
  it('valide les dates ISO et les fenêtres glissantes', () => {
    expect(estDateIso('2026-12-26')).toBe(true);
    expect(estDateIso('2026-13-01')).toBe(false);
    expect(estDateIso('26-12-2026')).toBe(false);
    expect(joursAvant(JOUR, 7)).toBe('2026-12-19');
    expect(joursEntre('2026-12-19', JOUR)).toBe(7);
    expect(joursEntre('invalide', JOUR)).toBeNull();
    expect(dansFenetre('2026-12-20', '2026-12-19', JOUR)).toBe(true);
    expect(dansFenetre('2026-12-19', '2026-12-19', JOUR)).toBe(false);
    expect(borner(1.4)).toBe(1);
    expect(borner(-2)).toBe(0);
    expect(borner(Number.NaN)).toBe(0);
  });

  it('exclut Strava, les doublons, les autres sports et les dates futures', () => {
    expect(seanceAutorisee(seance(JOUR, 5000), JOUR)).toBe(true);
    expect(seanceAutorisee(seance(JOUR, 5000, { origine: 'strava' }), JOUR)).toBe(false);
    expect(seanceAutorisee(seance(JOUR, 5000, { doublonDe: 'a' }), JOUR)).toBe(false);
    expect(seanceAutorisee(seance(JOUR, 5000, { sport: 'marche' }), JOUR)).toBe(false);
    expect(seanceAutorisee(seance('2026-12-27', 5000), JOUR)).toBe(false);
    expect(seanceAutorisee(seance(JOUR, 0), JOUR)).toBe(false);
    expect(compterStrava([seance(JOUR, 1000, { origine: 'strava' }), seance(JOUR, 1000)])).toBe(1);
    expect(seancesAutorisees([seance(JOUR, 5000), seance(JOUR, 8000, { origine: 'strava' })], JOUR)).toHaveLength(1);
  });

  it('calcule la charge de Foster, refuse le zéro implicite et borne l’ACWR', () => {
    expect(chargeFenetre([{ rpe: null, dureeS: 1800 }])).toBeNull();
    expect(chargeFenetre([{ rpe: 5, dureeS: 1800 }])).toBe(150);
    expect(chargeFenetre([{ rpe: 4 }, { rpe: 6 }])).toBe(10);
    expect(chargeFenetre([{ rpe: 11, dureeS: 600 }])).toBeNull();
    expect(rapportChargeAigueChronique(40, 80, 20)).toBeNull();
    expect(rapportChargeAigueChronique(40, 80, 28)).toBe(2);
    expect(rapportChargeAigueChronique(null, 80, 40)).toBeNull();
    expect(monotonieFoster([10, 10, 10])).toBeNull();
    expect(monotonieFoster([0, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(monotonieFoster([10, 12, 11, 10, 12, 11, 10])).toBeGreaterThan(2);
    expect(monotonieFoster([0, 0, 0, 10, 20, 0, 40])).not.toBeNull();
  });

  it('explique chaque facteur en français et en anglais', () => {
    const facteur = expliquerFacteur('strava-exclu');
    expect(facteur.fr).toMatch(/Strava/);
    expect(facteur.en).toMatch(/Strava/);
    expect(expliquerFacteur('inconnu').fr).toBe('inconnu');
    expect(expliquerFacteurs(['hub-unites'])).toHaveLength(1);
    expect(AVERTISSEMENT_NON_MEDICAL.fr).toMatch(/diagnostic/);
    expect(AVERTISSEMENT_NON_MEDICAL.en).toMatch(/diagnosis/);
  });
});

describe('score de progression version 2', () => {
  it('garde une pondération unitaire et un score vide sous trois séances', () => {
    expect(Object.values(PONDERATION_SCORE).reduce((t, n) => t + n, 0)).toBeCloseTo(1);
    const vide = scorePerformance([seance('2026-12-20', 5000)], JOUR);
    expect(vide.valeur).toBeNull();
    expect(vide.version).toBe(4);
    expect(vide.diagnostic).toBe(false);
    expect(vide.facteurs).toContain('journal-insuffisant');
  });

  it('ignore Strava, un doublon et une marche dans le score', () => {
    const base = Array.from({ length: 8 }, (_, i) => seance(`2026-12-${String(10 + i).padStart(2, '0')}`, 8000));
    const avecIntrus = [
      ...base,
      seance('2026-12-21', 21_000, { origine: 'strava' }),
      seance('2026-12-22', 10_000, { doublonDe: 'x' }),
      seance('2026-12-23', 5000, { sport: 'marche' }),
    ];
    expect(scorePerformance(avecIntrus, JOUR).valeur).toBe(scorePerformance(base, JOUR).valeur);
  });

  it('décrit débutant, régulier et avancé sans classer médicalement', () => {
    expect(niveauPratique(10_000, 2, 400)).toBe('indetermine');
    expect(niveauPratique(12_000, 4, 420)).toBe('debutant');
    expect(niveauPratique(40_000, 8, 320)).toBe('regulier');
    expect(niveauPratique(70_000, 10, 250)).toBe('avance');
    const debutant = scorePerformance(
      [
        seance('2026-12-20', 3000, { dureeS: 1500 }),
        seance('2026-12-22', 3000, { dureeS: 1500 }),
        seance('2026-12-24', 3000, { dureeS: 1500 }),
      ],
      JOUR,
    );
    expect(debutant.niveau).toBe('debutant');
    expect(debutant.explications.every((f) => f.fr.length > 0 && f.en.length > 0)).toBe(true);
  });

  it('baisse la tolérance si la charge de quinzaine saute de plus de 30 %', () => {
    const avant = [
      seance('2026-12-01', 5000, { rpe: 4, dureeS: 1800 }),
      seance('2026-12-04', 5000, { rpe: 4, dureeS: 1800 }),
      seance('2026-12-08', 5000, { rpe: 4, dureeS: 1800 }),
    ];
    const hausse = [
      ...avant,
      seance('2026-12-16', 12_000, { rpe: 8, dureeS: 3600 }),
      seance('2026-12-20', 12_000, { rpe: 8, dureeS: 3600 }),
      seance('2026-12-24', 12_000, { rpe: 8, dureeS: 3600 }),
    ];
    const score = scorePerformance(hausse, JOUR);
    expect(score.composantes.tolerance).toBe(0.3);
    expect(score.facteurs).toContain('tolerance-hausse');
    expect(score.valeur).toBeGreaterThanOrEqual(0);
    expect(score.valeur).toBeLessThanOrEqual(100);
  });

  it('reste déterministe et reconnaît une sortie longue', () => {
    const seances = [
      seance('2026-12-10', 16_000),
      seance('2026-12-14', 8000),
      seance('2026-12-18', 8000),
      seance('2026-12-22', 10_000),
    ];
    const a = scorePerformance(seances, JOUR);
    const b = scorePerformance(seances, JOUR);
    expect(a).toEqual(b);
    expect(a.composantes.endurance).toBe(1);
    expect(a.confiance).toBe('moyenne');
  });
});

describe('indice de récupération version 3', () => {
  it('reste vide sans accord ou sans bilan, et ignore un bilan futur', () => {
    expect(
      indiceRecuperation({
        accord: false,
        bilans: [{ date: JOUR, fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 }],
        aujourdhui: JOUR,
        chargeRecente: null,
        chargePrecedente: null,
      }).valeur,
    ).toBeNull();
    expect(
      indiceRecuperation({
        accord: true,
        bilans: [],
        aujourdhui: JOUR,
        chargeRecente: null,
        chargePrecedente: null,
      }).facteurs,
    ).toContain('aucun-bilan');
    expect(
      indiceRecuperation({
        accord: true,
        bilans: [{ date: '2026-12-27', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 }],
        aujourdhui: JOUR,
        chargeRecente: null,
        chargePrecedente: null,
      }).valeur,
    ).toBeNull();
  });

  it('compare à la référence personnelle et borne l’indice', () => {
    const indice = indiceRecuperation({
      accord: true,
      bilans: [
        { date: '2026-12-18', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 },
        { date: '2026-12-20', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 },
        { date: '2026-12-21', fatigue: 2, sommeilMin: 440, qualiteSommeil: 4 },
        { date: JOUR, fatigue: 5, sommeilMin: 300, qualiteSommeil: 2 },
      ],
      aujourdhui: JOUR,
      chargeRecente: 40,
      chargePrecedente: 20,
    });
    expect(indice.valeur).not.toBeNull();
    expect(indice.valeur).toBeGreaterThanOrEqual(0);
    expect(indice.valeur).toBeLessThanOrEqual(100);
    expect(indice.reference).toBe('personnelle');
    expect(indice.confiance).toBe('moyenne');
    expect(indice.facteurs).toEqual(
      expect.arrayContaining([
        'fatigue-au-dessus-de-la-reference',
        'sommeil-sous-la-reference',
        'qualite-sommeil-faible',
        'charge-en-hausse',
      ]),
    );
    expect(indice.explications.every((f) => f.en.length > 0)).toBe(true);
  });

  it('traite un bilan incomplet sans inventer de zéro et accepte une récupération favorable', () => {
    const partiel = indiceRecuperation({
      accord: true,
      bilans: [{ date: JOUR, fatigue: null, sommeilMin: null, qualiteSommeil: null }],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    expect(partiel.valeur).toBeNull();
    expect(partiel.facteurs).toContain('donnees-recuperation-partielles');
    expect(partiel.confiance).toBe('insuffisante');

    const favorable = indiceRecuperation({
      accord: true,
      bilans: [
        { date: '2026-12-10', fatigue: 3, sommeilMin: 400, qualiteSommeil: 3 },
        { date: '2026-12-12', fatigue: 3, sommeilMin: 410, qualiteSommeil: 3 },
        { date: '2026-12-14', fatigue: 3, sommeilMin: 400, qualiteSommeil: 3 },
        { date: '2026-12-16', fatigue: 3, sommeilMin: 420, qualiteSommeil: 3 },
        { date: '2026-12-18', fatigue: 3, sommeilMin: 400, qualiteSommeil: 3 },
        { date: JOUR, fatigue: 2, sommeilMin: 450, qualiteSommeil: 5 },
      ],
      aujourdhui: JOUR,
      chargeRecente: 20,
      chargePrecedente: 20,
    });
    expect(favorable.confiance).toBe('elevee');
    expect(favorable.facteurs).toContain('fatigue-dans-la-reference');
    expect(favorable.facteurs).toContain('sommeil-suffisant');
    expect(favorable.facteurs).toContain('qualite-sommeil-bonne');
    expect(favorable.valeur).toBeGreaterThan(50);
  });

  it('signale une fatigue forte sans historique personnel', () => {
    const indice = indiceRecuperation({
      accord: true,
      bilans: [{ date: JOUR, fatigue: 5, sommeilMin: 360, qualiteSommeil: 3 }],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    expect(indice.facteurs).toContain('fatigue-declaree-forte');
    expect(indice.reference).toBe('aucune');
  });
});

describe('adaptation, prédiction, risque, athlète et hub', () => {
  it('propose reprise, récupération, allègement ou rien, sans jamais appliquer', () => {
    expect(
      proposerAdaptation({
        seancesManquees: 0,
        chargeRecente: 10,
        chargePrecedente: 10,
        fatigueDeclaree: null,
        joursSansSeance: 12,
      }).code,
    ).toBe('reprendre');
    expect(
      proposerAdaptation({
        seancesManquees: 0,
        chargeRecente: 10,
        chargePrecedente: 10,
        fatigueDeclaree: 4,
        joursSansSeance: 1,
      }).texte,
    ).toMatch(/pas un avis médical/);
    expect(
      proposerAdaptation({
        seancesManquees: 0,
        chargeRecente: 40,
        chargePrecedente: 20,
        fatigueDeclaree: null,
        joursSansSeance: 1,
        niveau: 'debutant',
      }).texte,
    ).toMatch(/début de pratique/);
    expect(
      proposerAdaptation({
        seancesManquees: 2,
        chargeRecente: 10,
        chargePrecedente: 10,
        fatigueDeclaree: null,
        joursSansSeance: 1,
      }).code,
    ).toBe('alleger');
    const aucune = proposerAdaptation({
      seancesManquees: -3,
      chargeRecente: null,
      chargePrecedente: null,
      fatigueDeclaree: null,
      joursSansSeance: Number.NaN,
    });
    expect(aucune.code).toBe('indisponible');
    expect(aucune.appliquee).toBe(false);
    expect(aucune.texteEn.length).toBeGreaterThan(10);
  });

  it('prédit avec Riegel, refuse un sprint trop court et préfère un test validé', () => {
    const effort = { distanceM: 10_000, dureeS: 2400, date: '2026-12-21' };
    const prediction = predireCourseIntelligence(effort, 10_000, JOUR);
    expect(prediction.estimeS).toBe(Math.round(predireRiegel(2400, 10, 10)));
    expect(prediction.basS).toBeLessThanOrEqual(prediction.estimeS ?? 0);
    expect(prediction.hautS).toBeGreaterThanOrEqual(prediction.estimeS ?? 0);
    expect(prediction.nature).toBe('estimation');
    expect(predireCourseIntelligence({ distanceM: 800, dureeS: 150, date: JOUR }, 5000, JOUR).estimeS).toBeNull();
    expect(predireCourseIntelligence({ distanceM: 5000, dureeS: 600, date: JOUR }, 5000, JOUR).facteurs).toContain(
      'allure-invraisemblable',
    );
    expect(predireCourseIntelligence({ ...effort, origine: 'strava' }, 10_000, JOUR).facteurs).toContain(
      'strava-exclu',
    );
    expect(predireCourseIntelligence(effort, 0, JOUR).confiance).toBe('insuffisante');
    expect(predireCourseIntelligence(null, 10_000, JOUR).estimeS).toBeNull();
    expect(margePrediction(5_000, 42_195, 10)).toBe(0.06);
    expect(margePrediction(10_000, 10_000, 120)).toBe(0.08);
    const ancien = predireCourseIntelligence({ ...effort, date: '2026-08-01' }, 10_000, JOUR);
    expect(ancien.facteurs).toContain('effort-ancien');
    const reprise = predireCourseIntelligence(effort, 10_000, JOUR, { joursSansSeance: 14 });
    expect(reprise.confiance).toBe('moyenne');
    expect(reprise.facteurs).toContain('reprise-confiance-baisse');

    const choix = choisirEffortPrediction(
      [seance('2026-12-24', 10_000, { dureeS: 3600 })],
      [{ protocole: '10km', date: '2026-12-20', distanceM: 10_000, dureeS: 2400, valideHumain: true }],
      JOUR,
    );
    expect(choix?.source).toBe('test-valide');
    expect(choix?.effort.dureeS).toBe(2400);
    expect(
      choisirEffortPrediction(
        [seance('2026-12-24', 10_000, { dureeS: 3000 }), seance('2026-12-20', 10_000, { dureeS: 2500 })],
        [{ protocole: '10km', date: '2026-12-20', distanceM: 10_000, dureeS: 2400, valideHumain: false }],
        JOUR,
      )?.effort.dureeS,
    ).toBe(2500);
  });

  it('signale charge, ACWR, reprise et monotonie sans diagnostic', () => {
    const signaux = signauxPrudents({
      chargeRecente: 400,
      chargePrecedente: 200,
      seancesRpeEleve: 2,
      fatigueDeclaree: 4,
      joursJournal: 10,
      acwr: 1.8,
      joursSansSeance: 12,
      monotonie: 2.4,
    });
    expect(signaux.map((s) => s.code)).toEqual([
      'historique-court',
      'charge-hausse',
      'rpe-eleve',
      'fatigue-declaree',
      'acwr-eleve',
      'reprise-apres-interruption',
      'monotonie-elevee',
    ]);
    expect(signaux.every((s) => s.diagnostic === false)).toBe(true);
    expect(signaux.every((s) => s.texteEn.length > 0)).toBe(true);
    expect(
      signaux.some((s) => /blessure|maladie|diagnostic/i.test(s.texte) && !/pas|n’est pas|prédicteur/.test(s.texte)),
    ).toBe(false);
    expect(
      signauxPrudents({
        chargeRecente: null,
        chargePrecedente: null,
        seancesRpeEleve: 0,
        fatigueDeclaree: null,
        joursJournal: 40,
        acwr: null,
        joursSansSeance: 1,
        monotonie: null,
      }),
    ).toEqual([]);
  });

  it('assemble l’athlète numérique sans Strava ni test non validé', () => {
    const athlete = assemblerAthleteNumerique({
      aujourdhui: JOUR,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      seances: [
        seance('2026-12-20', 10_000),
        seance('2026-12-21', 10_000, { doublonDe: 'a' }),
        seance('2026-12-22', 21_000, { origine: 'strava' }),
      ],
      tests: [
        { protocole: '10km', date: '2026-12-14', distanceM: 10_000, dureeS: 2520, valideHumain: false },
        { protocole: '10km', date: '2026-12-10', distanceM: 10_000, dureeS: 2500, valideHumain: true },
      ],
    });
    expect(athlete.nature).toBe('statistique');
    expect(athlete.seancesJournal).toBe(1);
    expect(athlete.metresConnus).toBe(10_000);
    expect(athlete.stravaExclues).toBe(1);
    expect(athlete.dernierTestValide?.dureeS).toBe(2500);
    expect(athlete.diagnostic).toBe(false);
    const pair = assemblerAthleteNumerique({
      aujourdhui: JOUR,
      discipline: null,
      objectif: null,
      versionProfil: null,
      seances: [seance('2026-12-20', 5000, { dureeS: 1500 }), seance('2026-12-22', 5000, { dureeS: 1800 })],
      tests: [],
    });
    expect(pair.allureMedianeSKm).toBe(330);
  });

  it('lit le hub sans compter Strava et trace les doublons', () => {
    const hub = lireHub([
      { origine: 'fichier', doublonDe: null, distanceM: 5000, dureeS: 1500 },
      { origine: 'saisie', doublonDe: 'x', distanceM: 5000, dureeS: 1500 },
      { origine: 'strava', doublonDe: null, distanceM: 21_000, dureeS: 7000 },
      { origine: 'direct', doublonDe: null, distanceM: 3000, dureeS: 900 },
    ]);
    expect(hub.seances).toBe(3);
    expect(hub.seancesRetenues).toBe(2);
    expect(hub.doublons).toBe(1);
    expect(hub.stravaExclues).toBe(1);
    expect(hub.metres).toBe(8000);
    expect(hub.sources).toEqual({ saisie: 1, fichier: 1, autre: 1 });
    expect(hub.fuseau).toBe('America/Montreal');
    expect(hub.explications.length).toBeGreaterThan(0);
  });
});

describe('moteur d’intelligence et coach', () => {
  it('assemble les huit moteurs, exclut Strava et reste déterministe', () => {
    const sorties = [
      seance('2026-12-10', 8000),
      seance('2026-12-14', 8000),
      seance('2026-12-18', 10_000),
      seance('2026-12-22', 12_000),
      seance('2026-12-24', 10_000),
      seance('2026-12-25', 21_000, { origine: 'strava' }),
    ];
    const a = instantaneDe(sorties, {
      accordRecuperation: true,
      bilans: [{ date: JOUR, fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 }],
    });
    const b = instantaneDe(sorties, {
      accordRecuperation: true,
      bilans: [{ date: JOUR, fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 }],
    });
    expect(a).toEqual(b);
    expect(a.stravaExclues).toBe(1);
    expect(a.metres7).toBe(22_000);
    expect(a.hub.seances).toBe(5);
    expect(a.hub.stravaExclues).toBe(0);
    expect(a.versions).toEqual(VERSIONS_MOTEURS);
    expect(a.prediction.estimeS).not.toBeNull();
    expect(a.avertissement.fr).toMatch(/diagnostic/);
    expect(a.score.valeur).not.toBeNull();
    expect(a.recuperation.valeur).not.toBeNull();
    expect(a.charge7).not.toBeNull();
  });

  it('n’utilise pas un journal vide pour inventer un chrono ou un score', () => {
    const vide = instantaneDe([]);
    expect(vide.score.valeur).toBeNull();
    expect(vide.prediction.estimeS).toBeNull();
    expect(vide.derniere).toBeNull();
    expect(vide.recuperation.valeur).toBeNull();
    expect(vide.adaptation.code).toBe('indisponible');
  });

  it('répond en français et en anglais, refuse un diagnostic et ignore un fournisseur externe', () => {
    const instantane = instantaneDe([seance('2026-12-24', 10_000)]);
    expect(intentionDe('Quel est mon volume cette semaine ?')).toBe('volume');
    expect(intentionDe('What was my last run?')).toBe('derniere');
    expect(intentionDe('Predict my 10 km race')).toBe('prediction');
    expect(intentionDe('How is my recovery and sleep?')).toBe('recuperation');
    expect(intentionDe('Quel est mon score ?')).toBe('score');
    expect(intentionDe('Y a-t-il un risque de charge ?')).toBe('risque');
    expect(intentionDe('Dois-je adapter le plan ?')).toBe('plan');
    expect(intentionDe('bonjour')).toBe('inconnue');
    expect(repondreCoach('J’ai une douleur au genou', instantane, 'fr').texte).toMatch(/professionnel de la santé/);
    expect(repondreCoach('I have knee pain', instantane, 'en').texte).toMatch(/health professional/);
    expect(repondreCoach('volume', instantane, 'en').texte).toMatch(/Strava/);
    expect(repondreCoach('dernière sortie', instantaneDe([]), 'fr').texte).toMatch(/Aucune sortie/);
    expect(repondreCoach('last run', instantane, 'en').texte).toMatch(/Last authorized/);
    expect(repondreCoach('prediction', instantaneDe([]), 'en').texte).toMatch(/unavailable/);
    expect(repondreCoach('chrono 10 km', instantane, 'fr').texte).toMatch(/Estimation/);
    expect(repondreCoach('récupération', instantane, 'fr').texte).toMatch(/n’est pas calculé/);
    const avecRecup = instantaneDe([seance('2026-12-24', 10_000)], {
      accordRecuperation: true,
      bilans: [{ date: JOUR, fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 }],
    });
    expect(repondreCoach('recovery', avecRecup, 'en').texte).toMatch(/recovery index/i);
    expect(repondreCoach('score', instantaneDe([]), 'fr').texte).toMatch(/indisponible/);
    expect(
      repondreCoach(
        'score',
        instantaneDe([seance('2026-12-20', 8000), seance('2026-12-22', 8000), seance('2026-12-24', 8000)]),
        'en',
      ).texte,
    ).toMatch(/unavailable|progress score/i);
    expect(repondreCoach('risque', instantaneDe([]), 'fr').texte.length).toBeGreaterThan(10);
    const calme = instantaneDe(
      Array.from({ length: 8 }, (_, i) => seance(`2026-11-${String(20 + (i % 8)).padStart(2, '0')}`, 8000)),
    );
    expect(repondreCoach('risk', { ...calme, signaux: [] }, 'en').texte).toMatch(/No unusual signal/);
    expect(repondreCoach('plan', instantane, 'en').texte).toBe(instantane.adaptation.texteEn);
    expect(repondreCoach('hello', instantane, 'en').intention).toBe('inconnue');
    expect(fournisseurCoach({ RUNAX_IA_FOURNISSEUR: 'externe' }).externePret).toBe(false);
    expect(fournisseurCoach({}).externeDemande).toBe(false);
    expect(repondreCoach('volume', instantaneDe([seance('2026-12-24', 5000)]), 'en').texte).toMatch(/1 session/);
    expect(repondreCoach('last run', instantaneDe([]), 'en').texte).toMatch(/No authorized run/);
    expect(repondreCoach('score', instantane, 'fr').texte).toMatch(/indisponible|Score de progression/);
    expect(repondreCoach('risque', { ...instantane, signaux: [] }, 'fr').texte).toMatch(/Aucun signal/);
    expect(repondreCoach('plan', instantane, 'fr').texte).toBe(instantane.adaptation.texte);
    expect(repondreCoach('bonjour', instantane, 'fr').texte).toMatch(/Je peux parler/);
    const avecSignaux = instantaneDe([seance('2026-12-22', 8000, { rpe: 9 }), seance('2026-12-24', 8000, { rpe: 9 })]);
    expect(repondreCoach('risk', avecSignaux, 'en').texte.length).toBeGreaterThan(10);
  });
});

describe('branches restantes des moteurs', () => {
  it('couvre les filtres, le tri, le hub incomplet et le baril public', () => {
    expect(estDateIso('2026-02-31')).toBe(false);
    expect(joursEntre(JOUR, 'pas-une-date')).toBeNull();
    expect(borner(0.4, 0.2, 0.8)).toBe(0.4);
    expect(seanceAutorisee({ ...seance(JOUR, 5000), date: '2026-02-31' }, JOUR)).toBe(false);
    expect(seanceAutorisee(seance(JOUR, 5000), 'pas-une-date')).toBe(false);
    expect(seanceAutorisee({ ...seance(JOUR, 5000), dureeS: 0 }, JOUR)).toBe(false);
    expect(seanceAutorisee({ ...seance(JOUR, 5000), distanceM: Number.NaN }, JOUR)).toBe(false);
    expect(
      trierParDatePuisDistance([
        { date: '2026-12-22', distanceM: 8000 },
        { date: '2026-12-20', distanceM: 9000 },
        { date: '2026-12-20', distanceM: 5000 },
      ]).map((s) => s.distanceM),
    ).toEqual([5000, 9000, 8000]);
    const hub = lireHub([{ origine: 'saisie', doublonDe: null }]);
    expect(hub.metres).toBeNull();
    expect(hub.dureeS).toBeNull();
    expect(versionsDepuisIndex.intelligence).toBe(5);
    expect(assemblerDepuisIndex).toBe(assemblerIntelligence);
  });

  it('couvre les charges, scores, récupération et prédiction encore ouverts', () => {
    expect(
      chargeFenetre([
        { rpe: 6, dureeS: 1200 },
        { rpe: 4, dureeS: 600 },
      ]),
    ).toBe(160);
    expect(chargeFenetre([{ rpe: 5, dureeS: Number.NaN }])).toBe(5);
    expect(rapportChargeAigueChronique(10, 0, 40)).toBeNull();
    expect(monotonieFoster([8, 8, 8, 8, 8, 8, 8])).toBeNull();
    expect(niveauPratique(40_000, 6, null)).toBe('regulier');
    expect(niveauPratique(70_000, 10, null)).toBe('regulier');

    const courtes = [
      seance('2026-12-20', 2000, { rpe: null, dureeS: 700 }),
      seance('2026-12-22', 2000, { rpe: null, dureeS: 720 }),
      seance('2026-12-24', 2000, { rpe: 5, dureeS: 710 }),
    ];
    const scoreCourt = scorePerformance(courtes, JOUR);
    expect(scoreCourt.composantes.performance).toBe(0.3);
    expect(scoreCourt.composantes.qualite).toBeNull();
    expect(scoreCourt.composantes.progression).toBeNull();
    expect(scoreCourt.valeur).toBeNull();

    const sansDuree = [
      { date: '2026-12-20', distanceM: 5000, rpe: 5, doublonDe: null, sport: 'course' },
      { date: '2026-12-22', distanceM: 5000, rpe: 5, doublonDe: null, sport: 'course' },
      { date: '2026-12-24', distanceM: 5000, rpe: 5, doublonDe: null, sport: 'course' },
    ];
    expect(scorePerformance(sansDuree, JOUR).niveau).toBe('debutant');

    const stables = [
      seance('2026-12-02', 6000, { rpe: 5, dureeS: 1800 }),
      seance('2026-12-06', 6000, { rpe: 5, dureeS: 1800 }),
      seance('2026-12-10', 6000, { rpe: 5, dureeS: 1800 }),
      seance('2026-12-16', 6000, { rpe: 5, dureeS: 1800 }),
      seance('2026-12-20', 6000, { rpe: 5, dureeS: 1800 }),
      seance('2026-12-24', 6000, { rpe: 5, dureeS: 1800 }),
    ];
    expect(scorePerformance(stables, JOUR).composantes.tolerance).toBe(1);

    expect(
      indiceRecuperation({
        accord: true,
        bilans: [{ date: JOUR, fatigue: 2, sommeilMin: 400, qualiteSommeil: 3 }],
        aujourdhui: 'pas-une-date',
        chargeRecente: null,
        chargePrecedente: null,
      }).valeur,
    ).toBeNull();
    const mixte = indiceRecuperation({
      accord: true,
      bilans: [{ date: JOUR, fatigue: 2, sommeilMin: null, qualiteSommeil: 3 }],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    expect(mixte.valeur).toBeNull();
    expect(mixte.facteurs).toContain('donnees-recuperation-partielles');

    expect(allureSKm(0, 100)).toBeNull();
    expect(effortPredictionValide({ distanceM: 5000, dureeS: 1500, date: JOUR, sport: 'marche' }, JOUR)).toBe(false);
    expect(effortPredictionValide({ distanceM: 5000, dureeS: 1500, date: JOUR, doublonDe: 'x' }, JOUR)).toBe(false);
    expect(effortPredictionValide({ distanceM: 5000, dureeS: 1500, date: '2026-12-27' }, JOUR)).toBe(false);
    expect(effortPredictionValide({ distanceM: 5000, dureeS: 4000, date: JOUR }, JOUR)).toBe(false);
    expect(predireCourseIntelligence({ distanceM: 5000, dureeS: 0, date: JOUR }, 5000, JOUR).estimeS).toBeNull();
    expect(choisirEffortPrediction([], [], JOUR)).toBeNull();
    expect(
      choisirEffortPrediction(
        [],
        [
          { protocole: 'b', date: '2026-12-20', distanceM: 10_000, dureeS: 2500, valideHumain: true },
          { protocole: 'a', date: '2026-12-20', distanceM: 10_000, dureeS: 2400, valideHumain: true },
        ],
        JOUR,
      )?.effort.dureeS,
    ).toBe(2400);
    const loin = predireCourseIntelligence({ distanceM: 5000, dureeS: 1500, date: '2026-12-20' }, 42_195, JOUR);
    expect(loin.hautS).toBe(Math.round((loin.estimeS ?? 0) * 1.06));

    const athleteSansAllure = assemblerAthleteNumerique({
      aujourdhui: JOUR,
      discipline: null,
      objectif: null,
      versionProfil: null,
      seances: [{ date: JOUR, distanceM: 5000, doublonDe: null, sport: 'course' }],
      tests: [
        { protocole: '5km', date: JOUR, distanceM: 0, dureeS: 1200, valideHumain: true },
        { protocole: 'b', date: '2026-12-20', distanceM: 5000, dureeS: 1500, valideHumain: true },
        { protocole: 'a', date: '2026-12-20', distanceM: 5000, dureeS: 1480, valideHumain: true },
      ],
    });
    expect(athleteSansAllure.allureMedianeSKm).toBeNull();
    expect(athleteSansAllure.dernierTestValide?.protocole).toBe('a');

    const impair = assemblerAthleteNumerique({
      aujourdhui: JOUR,
      discipline: 'route',
      objectif: null,
      versionProfil: null,
      seances: [
        seance('2026-12-20', 5000, { dureeS: 1500 }),
        seance('2026-12-22', 5000, { dureeS: 1600 }),
        seance('2026-12-24', 5000, { dureeS: 1700 }),
      ],
      tests: [],
    });
    expect(impair.allureMedianeSKm).toBe(320);

    expect(
      proposerAdaptation({
        seancesManquees: 0,
        chargeRecente: 40,
        chargePrecedente: 20,
        fatigueDeclaree: Number.NaN,
        joursSansSeance: 1,
        niveau: 'regulier',
      }).texte,
    ).toMatch(/allègement/);

    const reprise = instantaneDe([seance('2026-12-01', 8000)], {
      accordRecuperation: true,
      bilans: [],
    });
    expect(reprise.adaptation.code).toBe('reprendre');
    expect(reprise.recuperation.valeur).toBeNull();
    expect(reprise.signaux.some((s) => s.code === 'reprise-apres-interruption')).toBe(true);

    const memeJour = instantaneDe([seance(JOUR, 5000), seance(JOUR, 12_000)]);
    expect(memeJour.derniere?.distanceM).toBe(12_000);
  });
});

describe('revue : données manquantes, bilans futurs et monotonie', () => {
  it('laisse l’indice vide si le dernier bilan n’a aucun champ utilisable', () => {
    const indice = indiceRecuperation({
      accord: true,
      bilans: [{ date: JOUR, fatigue: null, sommeilMin: null, qualiteSommeil: null }],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    expect(indice.valeur).toBeNull();
    expect(indice.version).toBe(4);
    expect(indice.facteurs).toEqual(['donnees-recuperation-partielles']);
  });

  it('n’utilise pas un bilan futur pour l’adaptation ni les signaux', () => {
    const instantane = instantaneDe([seance('2026-12-24', 8000)], {
      accordRecuperation: true,
      bilans: [
        { date: JOUR, fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 },
        { date: '2026-12-27', fatigue: 5, sommeilMin: 200, qualiteSommeil: 1 },
      ],
    });
    expect(instantane.recuperation.valeur).toBe(72);
    expect(instantane.adaptation.code).toBe('aucune');
    expect(instantane.signaux.map((s) => s.code)).not.toContain('fatigue-declaree');
  });

  it('refuse la monotonie si un jour d’entraînement n’a pas de charge calculable', () => {
    const avecManquant = instantaneDe([
      seance('2026-12-20', 8000, { rpe: 5, dureeS: 2400 }),
      seance('2026-12-21', 8000, { rpe: null, dureeS: 2400 }),
      seance('2026-12-22', 8000, { rpe: 5, dureeS: 2400 }),
      seance('2026-12-23', 8000, { rpe: 5, dureeS: 2400 }),
      seance('2026-12-24', 8000, { rpe: 5, dureeS: 2400 }),
    ]);
    expect(avecManquant.charge7).toBe(800);
    expect(avecManquant.signaux.map((s) => s.code)).not.toContain('monotonie-elevee');

    const tousNotes = instantaneDe([
      seance('2026-12-20', 8000, { rpe: 8, dureeS: 2400 }),
      seance('2026-12-21', 8000, { rpe: 8, dureeS: 2460 }),
      seance('2026-12-22', 8000, { rpe: 8, dureeS: 2400 }),
      seance('2026-12-23', 8000, { rpe: 8, dureeS: 2460 }),
      seance('2026-12-24', 8000, { rpe: 8, dureeS: 2400 }),
      seance('2026-12-25', 8000, { rpe: 8, dureeS: 2460 }),
      seance(JOUR, 8000, { rpe: 8, dureeS: 2400 }),
    ]);
    expect(tousNotes.signaux.map((s) => s.code)).toContain('monotonie-elevee');
  });

  it('laisse les totaux du hub inconnus si une distance ou une durée manque', () => {
    const hub = lireHub([{ origine: 'saisie', doublonDe: null, distanceM: 5000 }]);
    expect(hub.metres).toBe(5000);
    expect(hub.dureeS).toBeNull();
    expect(hub.version).toBe(3);
  });
});

describe('données absentes jamais remplacées par un nombre inventé', () => {
  it('laisse l’indice vide si le bilan est partiel', () => {
    const sommeilSeul = indiceRecuperation({
      accord: true,
      bilans: [{ date: JOUR, fatigue: null, sommeilMin: 450, qualiteSommeil: null }],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    const fatigueSeule = indiceRecuperation({
      accord: true,
      bilans: [{ date: JOUR, fatigue: 2, sommeilMin: null, qualiteSommeil: null }],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    const sommeilCourt = indiceRecuperation({
      accord: true,
      bilans: [{ date: JOUR, fatigue: null, sommeilMin: 300, qualiteSommeil: null }],
      aujourdhui: JOUR,
      chargeRecente: null,
      chargePrecedente: null,
    });
    expect(sommeilSeul.valeur).toBeNull();
    expect(fatigueSeule.valeur).toBeNull();
    expect(sommeilCourt.valeur).toBeNull();
  });

  it('laisse qualité, progression et tolérance vides si RPE ou charge d’avant manquent', () => {
    const sansRpe = scorePerformance(
      [
        seance('2026-12-20', 5000, { rpe: null }),
        seance('2026-12-22', 5000, { rpe: null }),
        seance('2026-12-24', 5000, { rpe: null }),
      ],
      JOUR,
    );
    expect(sansRpe.composantes.qualite).toBeNull();
    expect(sansRpe.composantes.tolerance).toBeNull();
    expect(sansRpe.composantes.progression).toBeNull();
    expect(sansRpe.valeur).toBeNull();
  });

  it('ne traite pas un NaN de séances manquées ou de jours sans séance comme zéro', () => {
    expect(
      proposerAdaptation({
        seancesManquees: Number.NaN,
        chargeRecente: 10,
        chargePrecedente: 10,
        fatigueDeclaree: null,
        joursSansSeance: 1,
      }).code,
    ).toBe('indisponible');
    expect(
      proposerAdaptation({
        seancesManquees: 0,
        chargeRecente: 10,
        chargePrecedente: 10,
        fatigueDeclaree: null,
        joursSansSeance: Number.NaN,
      }).code,
    ).toBe('indisponible');
    expect(
      proposerAdaptation({
        seancesManquees: null,
        chargeRecente: 10,
        chargePrecedente: 10,
        fatigueDeclaree: null,
        joursSansSeance: 1,
      }).code,
    ).toBe('indisponible');
  });

  it('refuse une confiance élevée si les jours sans séance sont inconnus', () => {
    const prediction = predireCourseIntelligence({ distanceM: 10_000, dureeS: 2400, date: '2026-12-21' }, 10_000, JOUR);
    expect(prediction.estimeS).toBe(2400);
    expect(prediction.confiance).not.toBe('elevee');
    expect(
      predireCourseIntelligence({ distanceM: 10_000, dureeS: 2400, date: '2026-12-21' }, null, JOUR).estimeS,
    ).toBeNull();
  });

  it('n’assimile pas un sport absent à une course dans l’athlète numérique', () => {
    const athlete = assemblerAthleteNumerique({
      aujourdhui: JOUR,
      discipline: null,
      objectif: null,
      versionProfil: null,
      seances: [{ date: JOUR, distanceM: 5000, dureeS: 1500, doublonDe: null }],
      tests: [],
    });
    expect(athlete.seancesJournal).toBe(0);
    expect(athlete.metresConnus).toBe(0);
  });
});

describe('charges incomplètes : garde indépendante de la PR 30', () => {
  it('conserve la charge connue mais interdit une comparaison de charges partielles', () => {
    const lecture = instantaneDe([
      seance('2026-11-20', 5000),
      seance('2026-12-15', 5000, { rpe: 4, dureeS: 1800 }),
      seance('2026-12-24', 5000, { rpe: 8, dureeS: 3600 }),
      seance('2026-12-24', 5000, { rpe: null, dureeS: 1800 }),
    ]);
    expect(lecture.charge7).toBe(480);
    expect(lecture.charge7Etat).toBe('partielle');
    expect(lecture.charge28Etat).toBe('partielle');
    expect(lecture.acwr).toBeNull();
    expect(lecture.signaux.map((s) => s.code)).not.toContain('charge-hausse');
    expect(lecture.adaptation.code).toBe('aucune');
    expect(lecture.score.composantes.tolerance).toBeNull();
    expect(lecture.facteurs.map((f) => f.code)).toContain('charges-partielles');
  });

  it('ne calcule pas la monotonie si une des deux séances d’un seul jour manque de charge', () => {
    const toutes = Array.from({ length: 7 }, (_, i) =>
      seance(`2026-12-${20 + i}`, 8000, { rpe: 8, dureeS: i % 2 === 0 ? 2400 : 2460 }),
    );
    expect(instantaneDe(toutes).signaux.map((s) => s.code)).toContain('monotonie-elevee');
    const partielle = instantaneDe([...toutes, seance(JOUR, 5000, { rpe: null })]);
    expect(partielle.signaux.map((s) => s.code)).not.toContain('monotonie-elevee');
    expect(partielle.charge7Etat).toBe('partielle');
  });
});
