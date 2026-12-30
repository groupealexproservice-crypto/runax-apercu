import { ajouterJoursIso } from '@/lib/domain/validation';
import { describe, expect, it } from 'vitest';
import { alluresDepuisReference, performancesDuJournal } from '@/lib/domain/allures';
import { alertesFatigue } from '@/lib/domain/charge';
import { courses, metresCourus, uneFois } from '@/lib/domain/comptage';
import { doublonsParmi, sontLaMemeSortie, type SortieDeSource } from '@/lib/domain/doublons';
import {
  acwrDe,
  chargeRecente,
  ecartVolume,
  monotonieDe,
  repartitionIntensite,
  semainesDe,
  volumeMetres,
} from '@/lib/domain/fenetres';
import { syntheseCharge } from '@/lib/domain/performance';
import { signauxDeSuivi, syntheseHebdo } from '@/lib/domain/pilotage';
import { comparerSeance } from '@/lib/domain/prevu-realise';
import { recordsDuJournal, recordsParDistance } from '@/lib/domain/records';
import { classementDistance } from '@/lib/domain/social';
import type { SportSortie } from '@/lib/domain/sorties';

/**
 * Une même sortie venue de deux sources compte une fois ; les kilomètres, les allures et les records viennent de la
 * course à pied ; la durée et la charge gardent toutes les activités.
 */
const JOUR = '2026-12-24';

let rang = 0;
function sortie(distanceM: number, champs: Partial<ReturnType<typeof base>> = {}) {
  return { ...base(distanceM), ...champs };
}
function base(distanceM: number) {
  rang += 1;
  return {
    id: `s${rang}`,
    titre: `Sortie ${rang}`,
    date: JOUR,
    distanceM,
    dureeS: 1800,
    allure: '6:00 /km',
    rpe: 5 as number | null,
    ressenti: '',
    notes: '',
    sport: 'course' as SportSortie,
    doublonDe: null as string | null,
  };
}

const COURSE = sortie(5000);
const REPETEE = sortie(5010, { doublonDe: COURSE.id });
const VELO = sortie(40_000, { sport: 'autre', dureeS: 3600 });
const MARCHE = sortie(6000, { sport: 'marche', dureeS: 4200, rpe: null });
const JOURNAL = [COURSE, REPETEE, VELO, MARCHE];

describe('ce que le journal additionne', () => {
  it('une sortie répétée compte une fois ; les kilomètres viennent de la course', () => {
    expect(uneFois(JOURNAL)).toEqual([COURSE, VELO, MARCHE]);
    expect(courses(JOURNAL)).toEqual([COURSE]);
    expect(metresCourus(JOURNAL)).toBe(5000);
    expect(metresCourus([])).toBe(0);
  });

  it('fenêtres de 7 jours : kilomètres et minutes de course à part, durée et charge de toutes les activités', () => {
    const semaine = semainesDe(JOURNAL, JOUR, 1)[0];
    expect(semaine).toMatchObject({
      distanceM: 5000,
      courses: 1,
      dureeCourseS: 1800,
      seances: 3,
      dureeS: 1800 + 3600 + 4200,
      charge: 150 + 300,
      chargeEtat: 'partielle',
      sansRpe: 1,
    });
    expect(chargeRecente(JOURNAL, JOUR)).toBeNull();
    expect(volumeMetres(JOURNAL, JOUR, 7)).toBe(5000);
    // Le volume déclaré dans le profil est un temps de course.
    expect(ecartVolume(60, JOURNAL, JOUR)).toEqual({ viseMin: 60, faitMin: 30, ecartMin: -30 });
  });

  it('répartition de l’effort : trois séances, cinq kilomètres courus', () => {
    const bandes = repartitionIntensite(JOURNAL, JOUR);
    expect(bandes.reduce((n, bande) => n + bande.seances, 0)).toBe(3);
    expect(bandes.reduce((n, bande) => n + bande.distanceM, 0)).toBe(5000);
  });

  it('monotonie, rapport de charge et alertes : une sortie répétée ne double pas l’effort', () => {
    // Toutes les 28 journées sont renseignées : l’égalité ne peut être obtenue par deux résultats nuls.
    const jours = Array.from({ length: 28 }, (_, n) =>
      sortie(5000, { id: `jour-${n}`, date: ajouterJoursIso(JOUR, n - 27), dureeS: 1800 + n * 60 }),
    );
    const avecDoublons = [...jours, ...jours.map((s) => ({ ...s, id: `${s.id}-bis`, doublonDe: s.id }))];
    expect(monotonieDe(jours, JOUR).monotonie).not.toBeNull();
    expect(monotonieDe(avecDoublons, JOUR)).toEqual(monotonieDe(jours, JOUR));
    expect(acwrDe(jours, JOUR).valeur).not.toBeNull();
    expect(acwrDe(avecDoublons, JOUR)).toEqual(acwrDe(jours, JOUR));
    const dures = [sortie(8000, { rpe: 9 })];
    const dureEtDoublon = [...dures, { ...dures[0]!, id: 'bis', doublonDe: dures[0]!.id }];
    // Deux efforts à 8 ou plus alertent ; la même séance lue deux fois n'en fait pas deux.
    expect(alertesFatigue(dureEtDoublon, JOUR)).toEqual([]);
    expect(syntheseHebdo(dureEtDoublon, JOUR)).toMatchObject({ seancesRpe: 1, suffisant: false });
    expect(signauxDeSuivi(dureEtDoublon, JOUR, false)).toEqual(signauxDeSuivi(dures, JOUR, false));
  });

  it('records : jamais à vélo, jamais deux fois', () => {
    const lente = sortie(5000, { dureeS: 1700, sport: 'autre' });
    expect(recordsDuJournal([...JOURNAL, lente])).toEqual({ distance: COURSE, duree: COURSE, allure: COURSE });
    const cinq = recordsParDistance([...JOURNAL, lente]).find((record) => record.id === '5km');
    expect(cinq?.sortie).toEqual(COURSE);
    expect(recordsDuJournal([VELO, MARCHE])).toEqual({ distance: null, duree: null, allure: null });
  });

  it('allures d’entraînement : la référence est une course', () => {
    const recente = sortie(10_000, { date: '2026-12-25', dureeS: 1200, sport: 'autre' });
    expect(performancesDuJournal([...JOURNAL, recente])).toEqual([COURSE]);
    expect(performancesDuJournal([VELO, MARCHE])).toEqual([]);
    expect(alluresDepuisReference(COURSE, '5km')?.reference).toEqual(COURSE);
  });

  it('semaines civiles : sorties comptées une fois, kilomètres courus', () => {
    expect(syntheseCharge(JOURNAL, JOUR)).toMatchObject({
      sorties: 3,
      distanceM: 5000,
      semaineM: 5000,
      dureeS: 1800 + 3600 + 4200,
    });
  });

  it('séance prévue : seule une course la réalise ; un jour de repos, toute activité se voit', () => {
    const seance = { date: JOUR, type: 'footing', dureeMin: 30 };
    expect(comparerSeance(seance, JOURNAL, JOUR)).toEqual({
      etat: 'realisee',
      dureeRealiseeS: 1800,
      distanceRealiseeM: 5000,
      titres: [COURSE.titre],
    });
    expect(comparerSeance(seance, [VELO], '2026-12-25').etat).toBe('non-realisee');
    const repos = comparerSeance({ ...seance, type: 'repos' }, [VELO], JOUR);
    expect(repos).toMatchObject({ etat: 'sortie-jour-repos', dureeRealiseeS: 3600, titres: [VELO.titre] });
    expect(repos.distanceRealiseeM).toBeNull();
  });

  it('classement entre membres : le vélo ne gagne pas une course, un doublon n’ajoute rien', () => {
    const partagee = (auteurId: string, champs: Partial<SortieDeSource & { sport: SportSortie }>) => ({
      id: 'x',
      auteurId,
      date: JOUR,
      distanceM: 5000,
      dureeS: 1800,
      partage: 'membres' as const,
      masquee: false,
      sport: 'course' as SportSortie,
      origine: 'fichier',
      creeLe: `${JOUR}T12:00:00.000Z`,
      distincte: false,
      ...champs,
    });
    const rangs = classementDistance(
      ['ana', 'bo'],
      [
        partagee('ana', { id: 'a1', distanceM: 90_000, sport: 'autre' }),
        partagee('ana', { id: 'a2', distanceM: 4000 }),
        partagee('bo', { id: 'b1' }),
        partagee('bo', { id: 'b2', distanceM: 5020, origine: 'saisie' }),
        // Même longueur, même jour, mais d'une autre personne : ce n'est pas un doublon.
        partagee('ana', { id: 'a3', distanceM: 5020 }),
      ],
      JOUR,
      JOUR,
    );
    expect(rangs).toEqual([
      { usagerId: 'ana', distanceM: 9020, sorties: 2 },
      { usagerId: 'bo', distanceM: 5000, sorties: 1 },
    ]);
  });
});

describe('doublons d’un long journal', () => {
  /** La règle écrite sans index : chaque sortie est comparée à toutes celles qui sont gardées. */
  function naif(sorties: readonly SortieDeSource[]): Map<string, string> {
    const gardees: SortieDeSource[] = [];
    const doublons = new Map<string, string>();
    const ordre = [...sorties].sort(
      (a, b) =>
        Number(a.origine === 'saisie') - Number(b.origine === 'saisie') ||
        a.creeLe.localeCompare(b.creeLe) ||
        a.id.localeCompare(b.id),
    );
    for (const s of ordre) {
      const originale = s.distincte ? undefined : gardees.find((gardee) => sontLaMemeSortie(gardee, s));
      if (originale === undefined) gardees.push(s);
      else doublons.set(s.id, originale.id);
    }
    return doublons;
  }

  /** Suite reproductible (Park et Miller) : un échec se rejoue à l'identique. */
  function hasard(graine: number) {
    let etat = graine;
    return () => (etat = (etat * 48271) % 2147483647) / 2147483647;
  }

  function journal(nombre: number, jours: number, graine: number): SortieDeSource[] {
    const tirage = hasard(graine);
    const entier = (max: number) => Math.floor(tirage() * max);
    return Array.from({ length: nombre }, (_, i) => {
      const debut = Date.UTC(2026, 0, 1) + entier(jours) * 86_400_000 + entier(24) * 3_600_000;
      const avecHeure = tirage() < 0.6;
      // Le jour écrit est celui de l'appareil : il peut différer du jour UTC.
      const date = new Date(debut + (entier(3) - 1) * 6 * 3_600_000).toISOString().slice(0, 10);
      return {
        id: `s${String(i).padStart(5, '0')}`,
        date,
        distanceM: 4960 + entier(5) * 20,
        // Une sortie sur dix dure plus d'un jour : elle recouvre des sorties d'un autre jour.
        dureeS: tirage() < 0.1 ? 90_000 : 1800 + entier(4) * 30,
        debutLe: avecHeure ? new Date(debut).toISOString() : null,
        empreinteFichier: tirage() < 0.1 ? String(entier(5)).repeat(64) : null,
        origine: tirage() < 0.5 ? 'saisie' : 'fichier',
        creeLe: new Date(debut + entier(1000)).toISOString(),
        distincte: tirage() < 0.1,
      };
    });
  }

  it('l’index rend exactement ce que rend la comparaison de toutes les paires', () => {
    let trouves = 0;
    for (let graine = 1; graine <= 60; graine += 1) {
      const sorties = journal(60, 12, graine);
      const attendu = naif(sorties);
      trouves += attendu.size;
      expect(Object.fromEntries(doublonsParmi(sorties)), `graine ${graine}`).toEqual(Object.fromEntries(attendu));
    }
    expect(trouves).toBeGreaterThan(500);
  });

  it('dix ans de journal se lisent sans attendre', () => {
    const sorties = journal(4000, 3650, 7);
    const depart = performance.now();
    doublonsParmi(sorties);
    expect(performance.now() - depart).toBeLessThan(400);
  });
});
