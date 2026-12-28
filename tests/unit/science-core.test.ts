import { describe, expect, it } from 'vitest';
import { semainesDe } from '@/lib/domain/fenetres';
import { assemblerIntelligence, assemblerIntelligenceEtContrat } from '@/lib/intelligence/moteur';
import { assemblerMoteurs } from '@/lib/performance-lab/moteurs';
import {
  adapterDepuisDomaine,
  adapterDepuisIntelligence,
  adapterDepuisLab,
  adapterPerformanceLab,
  couvertureScore,
  envelopperChargeIntelligence,
  envelopperScore,
  envelopperSemaineDomaine,
  fenetreGlissante,
  lireChargeFoster,
  lireChargeQuotidienne,
  lireVolumeCourse,
  optionsCanoniques,
  scoreComparable,
  valeurComparable,
} from '@/lib/science';
import { scorePerformance } from '@/lib/intelligence/performance-score';
import type { SeanceScientifique } from '@/lib/science';

const JOUR = '2026-12-26';
const FENETRE = fenetreGlissante(JOUR, 7);

/** Même athlète fictif que l’inventaire CORE. */
const ATHLETE: SeanceScientifique[] = [
  { date: '2026-12-24', distanceM: 10_000, dureeS: 2400, rpe: 7, doublonDe: null, sport: 'course', origine: 'saisie' },
  { date: '2026-12-22', distanceM: 10_000, dureeS: 3600, rpe: 4, doublonDe: null, sport: 'course', origine: 'saisie' },
  { date: '2026-12-20', distanceM: 8000, dureeS: 2400, rpe: null, doublonDe: null, sport: 'course', origine: 'saisie' },
  { date: '2026-12-18', distanceM: 4000, dureeS: 3600, rpe: 3, doublonDe: null, sport: 'marche', origine: 'saisie' },
  { date: '2026-12-25', distanceM: 21_000, dureeS: 7000, rpe: 5, doublonDe: null, sport: 'course', origine: 'strava' },
];

const COMPLET: SeanceScientifique[] = [
  { date: '2026-12-24', distanceM: 10_000, dureeS: 2400, rpe: 7, doublonDe: null, sport: 'course', origine: 'saisie' },
  { date: '2026-12-22', distanceM: 10_000, dureeS: 3600, rpe: 4, doublonDe: null, sport: 'course', origine: 'fichier' },
];

describe('contrat RUNAX SCIENTIFIC CORE', () => {
  it('distingue journal vide, donnée absente et zéro mesuré', () => {
    const vide = lireChargeFoster([], optionsCanoniques(FENETRE));
    expect(vide).toMatchObject({ valeur: null, etat: 'vide', methode: 'foster-rpe-minutes' });

    const absente = lireChargeFoster(
      [
        {
          date: '2026-12-24',
          distanceM: 10_000,
          dureeS: 2400,
          rpe: null,
          doublonDe: null,
          sport: 'course',
          origine: 'saisie',
        },
      ],
      optionsCanoniques(FENETRE),
    );
    expect(absente).toMatchObject({ valeur: null, etat: 'indisponible', connues: 0, inconnues: 1 });

    const zero = lireChargeFoster(
      [
        {
          date: '2026-12-24',
          distanceM: 1000,
          dureeS: 20,
          rpe: 1,
          doublonDe: null,
          sport: 'course',
          origine: 'saisie',
        },
      ],
      optionsCanoniques(FENETRE),
    );
    expect(zero).toMatchObject({ valeur: 0, etat: 'complete', connues: 1, inconnues: 0 });

    // Une date sans activité enregistrée ne prouve pas une journée de repos.
    const sansSaisie = lireChargeQuotidienne([], '2026-12-23', {
      coursesSeulement: true,
      exclureStrava: true,
      provenance: { pile: 'core', fonction: 'lireChargeQuotidienne' },
    });
    expect(sansSaisie).toMatchObject({ valeur: null, etat: 'vide', connues: 0, inconnues: 0 });
  });

  it('garde une charge partielle sans transformer l’inconnue en zéro', () => {
    const lecture = lireChargeFoster(ATHLETE, optionsCanoniques(FENETRE));
    expect(lecture.etat).toBe('partielle');
    expect(lecture.valeur).toBe(520);
    expect(lecture.connues).toBe(2);
    expect(lecture.inconnues).toBe(1);
    expect(lecture.sources.stravaExclues).toBe(1);
    expect(valeurComparable(lecture)).toBeNull();
  });

  it('donne le même résultat via les adaptateurs Intelligence, Lab et domaine', () => {
    const intel = adapterDepuisIntelligence(ATHLETE, JOUR);
    const lab = adapterDepuisLab(ATHLETE, JOUR);
    const domaine = adapterDepuisDomaine(ATHLETE, JOUR);
    expect(intel.charge7.valeur).toBe(lab.charge7.valeur);
    expect(intel.charge7.etat).toBe(lab.charge7.etat);
    expect(intel.charge7.methode).toBe(domaine.charge7.methode);
    expect(intel.volume7.valeur).toBe(28_000);
    expect(lab.volume7.valeur).toBe(intel.volume7.valeur);
    expect(domaine.volume7.etat).toBe('complete');
    expect(intel.charge7.provenance.pile).toBe('intelligence');
    expect(lab.charge7.provenance.pile).toBe('performance-lab');
  });

  it('aligne un jeu complet sur la somme Foster, quelle que soit la pile', () => {
    const intel = adapterDepuisIntelligence(COMPLET, JOUR);
    const lab = adapterDepuisLab(COMPLET, JOUR);
    expect(intel.charge7).toMatchObject({ valeur: 520, etat: 'complete', connues: 2, inconnues: 0 });
    expect(lab.charge7.valeur).toBe(intel.charge7.valeur);
    expect(lab.volume7.valeur).toBe(20_000);
    expect(intel.charge7.sources.importees).toBe(1);
    expect(intel.charge7.sources.manuelles).toBe(1);
    expect(valeurComparable(intel.charge7)).toBe(520);
  });

  it('ignore le doublon, refuse un sport absent et n’inclut pas la marche dans la charge de course', () => {
    const avecDoublon: SeanceScientifique[] = [
      ...COMPLET,
      {
        date: '2026-12-24',
        distanceM: 10_000,
        dureeS: 2400,
        rpe: 7,
        doublonDe: 'abc',
        sport: 'course',
        origine: 'saisie',
      },
      { date: '2026-12-23', distanceM: 5000, dureeS: 1500, rpe: 5, doublonDe: null, origine: 'saisie' },
    ];
    const lecture = adapterDepuisIntelligence(avecDoublon, JOUR);
    expect(lecture.charge7.valeur).toBe(520);
    expect(lecture.charge7.sources.doublonsIgnores).toBe(1);
    expect(lecture.volume7.valeur).toBe(20_000);
  });

  it('laisse la pile Lab intacte derrière l’adaptateur compatible', () => {
    const moteurs = assemblerMoteurs({
      aujourdhui: JOUR,
      effort: { distanceM: 21_000, dureeS: 7000, date: '2026-12-25' },
      distanceCibleM: null,
      chargeRecente: 1103,
      chargePrecedente: null,
      seancesRpeEleve: 0,
      fatigueDeclaree: null,
      joursJournal: 8,
      discipline: null,
      objectif: null,
      versionProfil: null,
      sorties: ATHLETE.map((s) => ({ distanceM: s.distanceM, origine: s.origine ?? 'saisie', doublonDe: s.doublonDe })),
      tests: [],
    });
    const adapte = adapterPerformanceLab(moteurs, ATHLETE, JOUR);
    expect(adapte.moteurs).toBe(moteurs);
    expect(adapte.moteurs.athlete.seancesJournal).toBe(4);
    expect(adapte.moteurs.athlete.metresConnus).toBe(32_000);
    expect(adapte.charge7).toMatchObject({ valeur: 520, etat: 'partielle' });
    expect(adapte.volume7.valeur).toBe(28_000);
  });

  it('montre que les enveloppes natives restent divergentes tant que les moteurs ne partagent pas la méthode', () => {
    const instantane = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: ATHLETE.map((s) => ({
        date: s.date,
        distanceM: s.distanceM,
        dureeS: s.dureeS ?? 0,
        rpe: s.rpe,
        doublonDe: s.doublonDe,
        sport: s.sport ?? '',
        origine: s.origine === 'strava' ? 'strava' : 'saisie',
      })),
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: null,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: null,
    });
    const semaine = semainesDe(
      ATHLETE.map((s) => ({
        date: s.date,
        distanceM: s.distanceM,
        dureeS: s.dureeS ?? 0,
        rpe: s.rpe,
        doublonDe: s.doublonDe,
        sport: s.sport === 'marche' ? 'marche' : 'course',
      })),
      JOUR,
      1,
    )[0];
    const nativeIntel = envelopperChargeIntelligence(instantane, FENETRE);
    const nativeDomaine = envelopperSemaineDomaine(semaine!, ATHLETE);
    const canonique = adapterDepuisIntelligence(ATHLETE, JOUR).charge7;
    expect(instantane.charge7).toBe(520);
    expect(semaine?.charge).toBe(1103);
    expect(semaine?.chargeEtat).toBe('partielle');
    expect(semaine?.distanceM).toBe(49_000);
    expect(nativeIntel.valeur).toBe(520);
    expect(nativeIntel.etat).toBe('partielle');
    expect(nativeDomaine.valeur).toBe(1103);
    expect(nativeDomaine.etat).toBe('partielle');
    expect(canonique.valeur).toBe(520);
    expect(canonique.etat).toBe('partielle');
    expect(nativeIntel.methode).not.toBe(canonique.methode);
    expect(instantane.charge7Etat).toBe('partielle');

    const avecContrat = assemblerIntelligenceEtContrat({
      aujourdhui: JOUR,
      sorties: ATHLETE.map((s) => ({
        date: s.date,
        distanceM: s.distanceM,
        dureeS: s.dureeS ?? 0,
        rpe: s.rpe,
        doublonDe: s.doublonDe,
        sport: s.sport ?? '',
        origine: s.origine === 'strava' ? 'strava' : 'saisie',
      })),
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: null,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: null,
    });
    expect(avecContrat.instantane.charge7).toBe(520);
    expect(avecContrat.instantane.charge7Etat).toBe('partielle');
    expect(avecContrat.instantane.score.valeur).toBeNull();
    expect(avecContrat.contrat.charge7).toMatchObject({ valeur: 520, etat: 'partielle' });
    expect(avecContrat.contrat.score.etat).toBe('indisponible');
    expect(avecContrat.contrat.volume7.valeur).toBe(28_000);
  });

  it('ne convertit pas un volume vide en zéro', () => {
    const volume = lireVolumeCourse([], optionsCanoniques(FENETRE));
    expect(volume).toMatchObject({ valeur: null, etat: 'vide', unite: 'm' });
  });
});

describe('comparabilité du score', () => {
  const avant = [
    {
      date: '2026-12-01',
      distanceM: 5000,
      dureeS: 1800,
      rpe: 4,
      doublonDe: null,
      sport: 'course',
      origine: 'saisie',
    },
    {
      date: '2026-12-04',
      distanceM: 5000,
      dureeS: 1800,
      rpe: 4,
      doublonDe: null,
      sport: 'course',
      origine: 'saisie',
    },
    {
      date: '2026-12-08',
      distanceM: 5000,
      dureeS: 1800,
      rpe: 4,
      doublonDe: null,
      sport: 'course',
      origine: 'saisie',
    },
  ];
  const hausse = [
    ...avant,
    {
      date: '2026-12-16',
      distanceM: 12_000,
      dureeS: 3600,
      rpe: 8,
      doublonDe: null,
      sport: 'course',
      origine: 'saisie',
    },
    {
      date: '2026-12-20',
      distanceM: 12_000,
      dureeS: 3600,
      rpe: 8,
      doublonDe: null,
      sport: 'course',
      origine: 'saisie',
    },
    {
      date: '2026-12-24',
      distanceM: 12_000,
      dureeS: 3600,
      rpe: 8,
      doublonDe: null,
      sport: 'course',
      origine: 'saisie',
    },
  ];

  it('refuse de comparer un score dont une composante manque, sans renormaliser', () => {
    const connu = scorePerformance(hausse, JOUR);
    expect(connu.composantes.tolerance).toBe(0.3);
    expect(connu.valeur).toBe(72);
    expect(scoreComparable(connu)).toBe(true);
    expect(envelopperScore(connu, JOUR)).toMatchObject({ valeur: 72, etat: 'complete', unite: 'score' });

    const poidsConnus =
      connu.composantes.regularite! * 0.25 +
      connu.composantes.progression! * 0.2 +
      connu.composantes.performance! * 0.2 +
      connu.composantes.endurance! * 0.15 +
      connu.composantes.qualite! * 0.1;
    const renormalise = Math.round((100 * poidsConnus) / 0.9);
    expect(renormalise).toBe(76);
    expect(renormalise).toBeGreaterThan(connu.valeur!);

    const sansRpe = scorePerformance(
      hausse.map((s, i) => (i === hausse.length - 1 ? { ...s, rpe: null } : s)),
      JOUR,
    );
    expect(sansRpe.valeur).toBeNull();
    expect(couvertureScore(sansRpe.composantes).manquantes).toContain('qualite');
    expect(scoreComparable(sansRpe)).toBe(false);
    expect(envelopperScore(sansRpe, JOUR)).toMatchObject({ valeur: null, etat: 'indisponible' });
    expect(valeurComparable(envelopperScore(sansRpe, JOUR))).toBeNull();
  });
});
