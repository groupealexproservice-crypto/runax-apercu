import { describe, expect, it } from 'vitest';
import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { assemblerMoteurs } from '@/lib/performance-lab/moteurs';
import { chargeFenetre } from '@/lib/intelligence/charge-interne';
import { choisirEffortPrediction } from '@/lib/intelligence/prediction-course';
import { adapterDepuisIntelligence, adapterDepuisLab, adapterPerformanceLab, valeurComparable } from '@/lib/science';
import type { SeanceScientifique } from '@/lib/science';

const JOUR = '2026-12-26';

const COMPLET: SeanceScientifique[] = [
  { date: '2026-12-24', distanceM: 10_000, dureeS: 2400, rpe: 7, doublonDe: null, sport: 'course', origine: 'saisie' },
  { date: '2026-12-22', distanceM: 10_000, dureeS: 3600, rpe: 4, doublonDe: null, sport: 'course', origine: 'saisie' },
];

const RPE_ABSENT: SeanceScientifique[] = [
  ...COMPLET,
  { date: '2026-12-20', distanceM: 8000, dureeS: 2400, rpe: null, doublonDe: null, sport: 'course', origine: 'saisie' },
];

const DUREE_ABSENTE: SeanceScientifique[] = [
  ...COMPLET,
  { date: '2026-12-20', distanceM: 8000, rpe: 5, doublonDe: null, sport: 'course', origine: 'saisie' },
];

const MIXTE: SeanceScientifique[] = [
  ...RPE_ABSENT,
  { date: '2026-12-18', distanceM: 4000, dureeS: 3600, rpe: 3, doublonDe: null, sport: 'marche', origine: 'saisie' },
];

const STRAVA: SeanceScientifique[] = [
  ...MIXTE,
  { date: '2026-12-25', distanceM: 21_000, dureeS: 7000, rpe: 5, doublonDe: null, sport: 'course', origine: 'strava' },
];

function versIntelligence(seances: readonly SeanceScientifique[]) {
  return seances.map((s) => ({
    date: s.date,
    distanceM: s.distanceM,
    dureeS: s.dureeS ?? 0,
    rpe: s.rpe,
    doublonDe: s.doublonDe,
    sport: s.sport ?? '',
    origine: (s.origine === 'strava' ? 'strava' : 'saisie') as 'saisie' | 'strava',
  }));
}

function labDepuisJeu(seances: readonly SeanceScientifique[]) {
  const autorisees = seances.filter((s) => s.origine !== 'strava' && s.date <= JOUR);
  const retenues = autorisees.filter((s) => s.doublonDe === null && s.sport === 'course');
  const recentes = retenues.filter((s) => s.date > '2026-12-19' && s.date <= JOUR);
  const precedentes = retenues.filter((s) => s.date > '2026-12-12' && s.date <= '2026-12-19');
  const choix = choisirEffortPrediction(
    retenues.map((s) => ({
      distanceM: s.distanceM,
      dureeS: s.dureeS ?? 0,
      date: s.date,
      origine: s.origine,
      doublonDe: s.doublonDe,
      sport: s.sport,
    })),
    [],
    JOUR,
  );
  return assemblerMoteurs({
    aujourdhui: JOUR,
    effort: choix ? { distanceM: choix.effort.distanceM, dureeS: choix.effort.dureeS, date: choix.effort.date } : null,
    distanceCibleM: 10_000,
    chargeRecente: chargeFenetre(recentes),
    chargePrecedente: chargeFenetre(precedentes),
    seancesRpeEleve: recentes.filter((s) => s.rpe !== null && s.rpe >= 8).length,
    fatigueDeclaree: null,
    joursJournal: 8,
    discipline: null,
    objectif: null,
    versionProfil: null,
    sorties: autorisees.map((s) => ({
      distanceM: s.distanceM,
      origine: s.origine ?? 'saisie',
      doublonDe: s.doublonDe,
      sport: s.sport,
    })),
    tests: [],
  });
}

function instantane(seances: readonly SeanceScientifique[]) {
  return assemblerIntelligence({
    aujourdhui: JOUR,
    sorties: versIntelligence(seances),
    accordRecuperation: false,
    bilans: [],
    distanceCibleM: 10_000,
    discipline: null,
    objectif: null,
    versionProfil: null,
    tests: [],
    seancesManquees: null,
  });
}

describe('convergence Intelligence ↔ Performance Lab', () => {
  const cas = [
    { nom: 'complet', jeu: COMPLET, etat: 'complete', charge: 520, volume: 20_000 },
    { nom: 'RPE absent', jeu: RPE_ABSENT, etat: 'partielle', charge: 520, volume: 28_000 },
    { nom: 'durée absente', jeu: DUREE_ABSENTE, etat: 'partielle', charge: 520, volume: 28_000 },
    { nom: 'mixte/partiel', jeu: MIXTE, etat: 'partielle', charge: 520, volume: 28_000 },
    { nom: 'vide', jeu: [], etat: 'vide', charge: null, volume: null },
    { nom: 'Strava', jeu: STRAVA, etat: 'partielle', charge: 520, volume: 28_000 },
  ] as const;

  for (const casCourant of cas) {
    it(`aligne charge, volume et état pour le jeu ${casCourant.nom}`, () => {
      const intel = adapterDepuisIntelligence(casCourant.jeu, JOUR);
      const lab = adapterDepuisLab(casCourant.jeu, JOUR);
      expect(intel.charge7.valeur).toBe(lab.charge7.valeur);
      expect(intel.charge7.etat).toBe(lab.charge7.etat);
      expect(intel.volume7.valeur).toBe(lab.volume7.valeur);
      expect(intel.volume7.etat).toBe(lab.volume7.etat);
      expect(intel.charge7).toMatchObject({ valeur: casCourant.charge, etat: casCourant.etat });
      expect(intel.volume7.valeur).toBe(casCourant.volume);
      if (casCourant.etat !== 'complete') {
        expect(valeurComparable(intel.charge7)).toBeNull();
        expect(valeurComparable(lab.charge7)).toBeNull();
      }

      const moteursIntel = instantane(casCourant.jeu);
      const moteursLab = labDepuisJeu(casCourant.jeu);
      const adapte = adapterPerformanceLab(moteursLab, casCourant.jeu, JOUR);
      expect(adapte.charge7.valeur).toBe(intel.charge7.valeur);
      expect(adapte.charge7.etat).toBe(intel.charge7.etat);
      expect(moteursIntel.metres7).toBe(casCourant.volume ?? 0);
      expect(moteursLab.athlete.metresConnus).toBe(
        casCourant.jeu
          .filter((s) => s.origine !== 'strava' && s.sport === 'course' && s.doublonDe === null)
          .reduce((total, s) => total + s.distanceM, 0),
      );
      if (casCourant.nom === 'Strava') {
        expect(moteursIntel.stravaExclues).toBe(1);
        expect(moteursIntel.hub.stravaExclues).toBe(1);
        expect(moteursLab.athlete.seancesJournal).toBe(3);
        expect(moteursLab.prediction.estimeS).toBe(moteursIntel.prediction.estimeS);
      }
      if (casCourant.nom === 'vide') {
        expect(moteursIntel.score.etat).toBe('vide');
        expect(moteursIntel.score.valeur).toBeNull();
        expect(moteursLab.prediction.estimeS).toBeNull();
      }
      if (casCourant.nom === 'RPE absent' || casCourant.nom === 'durée absente') {
        expect(moteursIntel.score.valeur).toBeNull();
        expect(moteursIntel.charge7Etat).toBe('partielle');
      }
    });
  }
});
