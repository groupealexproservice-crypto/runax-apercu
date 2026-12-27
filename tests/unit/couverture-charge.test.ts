import { describe, expect, it } from 'vitest';
import { acwrDe, monotonieDe, semainesDe, type SeanceSuivie } from '@/lib/domain/fenetres';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { assemblerIntelligence, type SortieIntelligence } from '@/lib/intelligence/moteur';
import { lireChargeQuotidienne, valeurComparable } from '@/lib/science';

const JOUR = '2026-12-26';
type Seance = SortieIntelligence & SeanceSuivie;

function seance(date: string, extra: Partial<Seance> = {}): Seance {
  return {
    date,
    sport: 'course',
    origine: 'saisie',
    distanceM: 10000,
    dureeS: 3600,
    rpe: 5,
    doublonDe: null,
    ...extra,
  };
}

function intelligence(sorties: Seance[]) {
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

const options = {
  coursesSeulement: true,
  exclureStrava: true,
  provenance: { pile: 'core', fonction: 'lireChargeQuotidienne' },
} as const;

const sixJours = Array.from({ length: 6 }, (_, i) => seance(ajouterJoursIso(JOUR, i - 6)));

describe('couverture journalière de charge : absence distincte du repos', () => {
  it('refuse zéro pour une date sans saisie ou seulement exclue, préserve un vrai zéro calculé', () => {
    const ignorees = [
      seance(JOUR, { origine: 'strava' }),
      seance(JOUR, { sport: 'marche' }),
      seance(JOUR, { doublonDe: 'autre' }),
    ];
    for (const jeu of [[], ...ignorees.map((s) => [s]), ignorees]) {
      const lecture = lireChargeQuotidienne(jeu, JOUR, options);
      expect(lecture).toMatchObject({ valeur: null, etat: 'vide' });
      expect(valeurComparable(lecture)).toBeNull();
    }
    const mesure = lireChargeQuotidienne([seance(JOUR, { dureeS: 20, rpe: 1 })], JOUR, options);
    expect(mesure).toMatchObject({ valeur: 0, etat: 'complete', connues: 1, inconnues: 0 });
    expect(valeurComparable(mesure)).toBe(0);
    expect(lireChargeQuotidienne([seance(JOUR, { rpe: null })], JOUR, options)).toMatchObject({
      valeur: null,
      etat: 'indisponible',
      inconnues: 1,
    });
    expect(lireChargeQuotidienne([seance(JOUR), seance(JOUR, { dureeS: 0 })], JOUR, options)).toMatchObject({
      valeur: 300,
      etat: 'partielle',
      connues: 1,
      inconnues: 1,
    });
  });

  it('six journées à 300 et une journée absente ne produisent ni monotonie ni signal, mais la somme enregistrée reste 1800', () => {
    const journal = intelligence(sixJours);
    expect(journal.charge7).toBe(1800);
    expect(journal.charge7Etat).toBe('complete'); // Six séances connues, pas une certification de couverture journalière.
    expect(journal.signaux.map((signal) => signal.code)).not.toContain('monotonie-elevee');
    expect(monotonieDe(sixJours, JOUR)).toMatchObject({
      code: 'donnees-incompletes',
      monotonie: null,
      contrainte: null,
    });
    expect(semainesDe(sixJours, JOUR, 1)[0]?.charge).toBe(1800);
    for (const exclue of [
      seance(JOUR, { origine: 'strava' }),
      seance(JOUR, { sport: 'marche' }),
      seance(JOUR, { doublonDe: 'autre' }),
    ]) {
      const intel = intelligence([...sixJours, exclue]);
      expect(intel.charge7).toBe(1800);
      expect(intel.signaux.map((signal) => signal.code)).not.toContain('monotonie-elevee');
    }
  });

  it('le même journal avec un zéro mesuré valide rétablit le calcul de monotonie', () => {
    const complet = [...sixJours, seance(JOUR, { dureeS: 20, rpe: 1 })];
    const lecture = monotonieDe(complet, JOUR);
    expect(lecture.ok).toBe(true);
    expect(lecture.monotonie).toBeCloseTo(Math.sqrt(6), 10);
    expect(lecture.contrainte).toBeCloseTo(1800 * Math.sqrt(6), 8);
    expect(intelligence(complet).signaux.map((signal) => signal.code)).toContain('monotonie-elevee');
    const chargesEgales = [...sixJours, seance(JOUR)];
    expect(monotonieDe(chargesEgales, JOUR)).toMatchObject({ code: 'sans-variation', monotonie: null });
    expect(intelligence(chargesEgales).signaux.map((signal) => signal.code)).not.toContain('monotonie-elevee');
  });

  it('28 jours calendaires écoulés ne suffisent pas ; 28 journées de charge connues donnent le même ACWR entre les piles', () => {
    const complet = Array.from(
      { length: 28 },
      (_, i) => seance(ajouterJoursIso(JOUR, i - 27), { dureeS: i < 21 ? 1200 : 2400 }), // 100 et 200 points Foster
    );
    expect(acwrDe(complet, JOUR).valeur).toBeCloseTo(1.6, 10);
    const calcule = intelligence(complet);
    expect(calcule.acwr).toBeCloseTo(1.6, 10);
    expect(calcule.signaux.map((signal) => signal.code)).toContain('acwr-eleve');

    const lacune = complet.filter((_, i) => i !== 7);
    expect(acwrDe(lacune, JOUR)).toMatchObject({ code: 'donnees-incompletes', valeur: null });
    const nonCalcule = intelligence(lacune);
    expect(nonCalcule.acwr).toBeNull();
    expect(nonCalcule.charge7).toBe(1400);
    expect(nonCalcule.charge28).toBe(3400);
    expect(nonCalcule.signaux.map((signal) => signal.code)).not.toContain('acwr-eleve');
  });
});
