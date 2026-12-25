/**
 * Récap d'un mois ou d'une année (docs/recap.md), calculé à chaque lecture depuis le journal : une sortie corrigée ou
 * supprimée le change aussitôt, et rien n'en est gardé. Il ne dit que ce que le journal montre. Ni allure moyenne, qui
 * mélangerait des séances sans rapport, ni note, ni comparaison quand elle n'a pas de sens.
 */

import { courses, metresCourus, uneFois } from './comptage';
import { lundiDe } from './performance';
import { DISTANCES_RECORD, recordsParDistance, type DistanceRecord, type SortieRecord } from './records';
import { ajouterJoursIso } from './validation';

/** Une sortie du journal, avec ce que le récap en lit. */
export interface SortieRecap extends SortieRecord {
  id: string;
  deniveleM: number | null;
}

export interface Periode {
  /** Son adresse : « 2026-12 » ou « 2026 ». */
  cle: string;
  genre: 'mois' | 'annee';
  /** Premier et dernier jour, compris. */
  debut: string;
  fin: string;
}

/** Courses à pied seulement, chacune une fois. */
export interface Totaux {
  sorties: number;
  metres: number;
  dureeS: number;
  jours: number;
  /** Somme des dénivelés mesurés, et le nombre de sorties qui en ont un ; null si aucune n'en a. */
  denivele: { metres: number; sorties: number } | null;
}

export interface Barre {
  debut: string;
  fin: string;
  metres: number;
  sorties: number;
  /** « avant » : finie avant le premier jour du journal, donc jamais mesurée. */
  etat: 'compte' | 'avant' | 'a-venir';
}

export interface Regularite {
  /** Semaines finies, plus celle en cours si une sortie y est déjà. */
  semaines: number;
  /** Celles qui ont au moins une course. */
  actives: number;
  /** Plus longue suite de semaines actives. */
  serie: number;
  /** Premier jour du journal, s'il commence pendant la période : les semaines d'avant ne comptent pas. */
  depuis: string | null;
}

export type Repere =
  | { code: 'toutes-semaines' | 'serie' | 'repos'; semaines: number }
  | { code: 'premiere-distance'; distance: DistanceRecord; date: string }
  | { code: 'meilleur-temps'; distance: DistanceRecord; date: string; dureeS: number; avantS: number };

export type Comparaison =
  | {
      possible: true;
      avec: Periode;
      jusquAu: string;
      avant: Totaux;
      /** Premier jour du journal, s'il vient quelques jours après le début de cette période. */
      depuis: string | null;
    }
  /** Le journal ne couvre pas la période d'avant : il commence ce jour-là. */
  | { possible: false; avec: Periode; depuis: string | null };

export interface Recap {
  periode: Periode;
  /** Dernier jour compté : la fin de la période, ou aujourd'hui tant qu'elle n'est pas finie. */
  jusquAu: string;
  enCours: boolean;
  totaux: Totaux;
  /** Marche et autres activités du journal : ni dans les kilomètres, ni dans les repères. */
  autres: { seances: number; dureeS: number };
  /** Jours où la personne a couru, dans l'ordre. */
  joursCourus: string[];
  /** Un mois par semaines, coupées à ses bords ; une année par mois. Leur somme est le total. */
  barres: Barre[];
  regularite: Regularite;
  /** Rien d'autre de la sortie : ni ses notes, ni son effort. */
  plusLongue: { id: string; date: string; distanceM: number } | null;
  reperes: Repere[];
  comparaison: Comparaison;
}

/** Semaines de suite à partir desquelles une régularité se remarque. */
const SEMAINES_REMARQUEES = 3;
/** Jours de course dans une semaine à partir desquels garder un jour de repos se remarque. */
const JOURS_D_UNE_GROSSE_SEMAINE = 4;
/** Sorties qu'il faut au journal pour dire d'une distance qu'elle est une première. */
const SORTIES_AVANT_UNE_PREMIERE = 5;
/** Retard toléré du journal sur le début de la période d'avant, pour la comparer. */
const JOURS_DE_BATTEMENT = 6;

const CLE = /^([2-9]\d{3})(?:-(0[1-9]|1[0-2]))?$/;

function annee(numero: number): Periode {
  return { cle: `${numero}`, genre: 'annee', debut: `${numero}-01-01`, fin: `${numero}-12-31` };
}

function mois(numeroAnnee: number, numero: number): Periode {
  const cle = `${numeroAnnee}-${String(numero).padStart(2, '0')}`;
  // Jour zéro du mois suivant : le dernier de celui-ci.
  const fin = new Date(Date.UTC(numeroAnnee, numero, 0)).toISOString().slice(0, 10);
  return { cle, genre: 'mois', debut: `${cle}-01`, fin };
}

/** Période d'une adresse, ou null si elle n'en est pas une. */
export function periodeDe(cle: string): Periode | null {
  const lue = CLE.exec(cle);
  if (!lue) return null;
  return lue[2] === undefined ? annee(Number(lue[1])) : mois(Number(lue[1]), Number(lue[2]));
}

function periodePrecedente({ genre, debut }: Periode): Periode {
  const numeroAnnee = Number(debut.slice(0, 4));
  if (genre === 'annee') return annee(numeroAnnee - 1);
  const numero = Number(debut.slice(5, 7));
  return numero === 1 ? mois(numeroAnnee - 1, 12) : mois(numeroAnnee, numero - 1);
}

const entre = <T extends { date: string }>(sorties: readonly T[], debut: string, fin: string): T[] =>
  sorties.filter(({ date }) => date >= debut && date <= fin);

function totauxDe(courues: readonly SortieRecap[]): Totaux {
  const mesures = courues.flatMap(({ deniveleM }) => (deniveleM === null ? [] : [deniveleM]));
  return {
    sorties: courues.length,
    metres: metresCourus(courues),
    dureeS: courues.reduce((somme, { dureeS }) => somme + dureeS, 0),
    jours: new Set(courues.map(({ date }) => date)).size,
    denivele:
      mesures.length === 0
        ? null
        : { metres: mesures.reduce((somme, metres) => somme + metres, 0), sorties: mesures.length },
  };
}

function plusLongueDe(courues: readonly SortieRecap[]): Recap['plusLongue'] {
  const [premiere, ...autres] = courues;
  if (!premiere) return null;
  const { id, date, distanceM } = autres.reduce(
    (longue, sortie) => (sortie.distanceM > longue.distanceM ? sortie : longue),
    premiere,
  );
  return { id, date, distanceM };
}

function barresDe(courues: readonly SortieRecap[], periode: Periode, jusquAu: string, depuis: string | null): Barre[] {
  const barres: Barre[] = [];
  for (let debut = periode.debut; debut <= periode.fin;) {
    const bout =
      periode.genre === 'annee'
        ? mois(Number(debut.slice(0, 4)), Number(debut.slice(5, 7))).fin
        : ajouterJoursIso(lundiDe(debut) ?? debut, 6);
    const fin = bout < periode.fin ? bout : periode.fin;
    const dedans = entre(courues, debut, fin);
    const etat = debut > jusquAu ? 'a-venir' : depuis !== null && fin < depuis ? 'avant' : 'compte';
    barres.push({ debut, fin, metres: metresCourus(dedans), sorties: dedans.length, etat });
    debut = ajouterJoursIso(fin, 1);
  }
  return barres;
}

interface Semaine {
  jours: number;
  finie: boolean;
}

/**
 * Semaines du lundi au dimanche. Chacune appartient à la période où tombe son jeudi, comme dans la norme ISO 8601 : elle
 * n'est jamais à deux mois, et toutes ses sorties la valident. La semaine en cours, comme celle où le journal commence, ne
 * compte que si une course y est : personne ne la perd.
 */
function semainesDe(
  joursCourus: ReadonlySet<string>,
  { debut, fin }: Periode,
  depuis: string | null,
  aujourdhui: string,
): Semaine[] {
  const semaines: Semaine[] = [];
  let lundi = lundiDe(debut) ?? debut;
  if (ajouterJoursIso(lundi, 3) < debut) lundi = ajouterJoursIso(lundi, 7);
  for (; ajouterJoursIso(lundi, 3) <= fin && lundi <= aujourdhui; lundi = ajouterJoursIso(lundi, 7)) {
    const premier = lundi;
    const jours = [0, 1, 2, 3, 4, 5, 6].filter((n) => joursCourus.has(ajouterJoursIso(premier, n))).length;
    const finie = ajouterJoursIso(lundi, 6) < aujourdhui;
    if (jours > 0 || (finie && (depuis === null || lundi >= depuis))) semaines.push({ jours, finie });
  }
  return semaines;
}

function plusLongueSuite(semaines: readonly Semaine[]): number {
  let suite = 0;
  let record = 0;
  for (const { jours } of semaines) {
    suite = jours > 0 ? suite + 1 : 0;
    record = Math.max(record, suite);
  }
  return record;
}

function reperesDeRegularite(semaines: readonly Semaine[], { actives, serie }: Regularite): Repere[] {
  const reperes: Repere[] = [];
  if (actives >= SEMAINES_REMARQUEES && actives === semaines.length) {
    reperes.push({ code: 'toutes-semaines', semaines: actives });
  } else if (serie >= SEMAINES_REMARQUEES) {
    reperes.push({ code: 'serie', semaines: serie });
  }
  const grosses = semaines.filter(({ jours, finie }) => finie && jours >= JOURS_D_UNE_GROSSE_SEMAINE);
  if (grosses.length > 0 && semaines.every(({ jours }) => jours < 7)) {
    reperes.push({ code: 'repos', semaines: grosses.length });
  }
  return reperes;
}

/** Distances atteintes pour la première fois : une par sortie, la plus grande. */
function premieresDistances(courues: readonly SortieRecap[], periode: Periode): Repere[] {
  const parSortie = new Map<string, Repere>();
  for (const { id, metres } of DISTANCES_RECORD) {
    if (id === '1km') continue;
    const premiere = courues.find(({ distanceM }) => distanceM >= metres);
    if (!premiere || premiere.date < periode.debut) continue;
    if (courues.filter(({ date }) => date < premiere.date).length < SORTIES_AVANT_UNE_PREMIERE) continue;
    parSortie.set(premiere.id, { code: 'premiere-distance', distance: id, date: premiere.date });
  }
  return [...parSortie.values()];
}

/** Meilleurs temps qui en battent un d'avant la période. Un premier temps n'est pas un record. */
function meilleursTemps(courues: readonly SortieRecap[], periode: Periode): Repere[] {
  const avant = recordsParDistance(courues.filter(({ date }) => date < periode.debut));
  return recordsParDistance(courues).flatMap(({ id, sortie }): Repere[] => {
    const battu = avant.find((record) => record.id === id)?.sortie;
    if (!sortie || !battu || sortie.dureeS >= battu.dureeS) return [];
    return [{ code: 'meilleur-temps', distance: id, date: sortie.date, dureeS: sortie.dureeS, avantS: battu.dureeS }];
  });
}

/** Le même jour de la période d'avant, ou son dernier jour si elle est plus courte. */
function memeJour(jusquAu: string, { genre, debut, fin }: Periode): string {
  if (genre === 'mois') {
    const jour = `${debut.slice(0, 8)}${jusquAu.slice(8)}`;
    return jour < fin ? jour : fin;
  }
  const jour = `${debut.slice(0, 4)}${jusquAu.slice(4)}`;
  return jour.endsWith('02-29') ? mois(Number(debut.slice(0, 4)), 2).fin : jour;
}

function comparer(
  courues: readonly SortieRecap[],
  recap: Pick<Recap, 'periode' | 'enCours' | 'jusquAu'>,
  premierJour: string | null,
): Comparaison {
  const avec = periodePrecedente(recap.periode);
  if (premierJour === null || premierJour > ajouterJoursIso(avec.debut, JOURS_DE_BATTEMENT)) {
    return { possible: false, avec, depuis: premierJour };
  }
  const jusquAu = recap.enCours ? memeJour(recap.jusquAu, avec) : avec.fin;
  const depuis = premierJour > avec.debut ? premierJour : null;
  return { possible: true, avec, jusquAu, avant: totauxDe(entre(courues, avec.debut, jusquAu)), depuis };
}

/** Récap d'une période, d'après tout le journal ; null si elle n'a pas commencé. */
export function recapDe(journal: readonly SortieRecap[], periode: Periode, aujourdhui: string): Recap | null {
  if (periode.debut > aujourdhui) return null;
  const enCours = periode.fin >= aujourdhui;
  const jusquAu = enCours ? aujourdhui : periode.fin;
  const comptees = uneFois(journal)
    .filter(({ date }) => date <= aujourdhui)
    .sort((a, b) => a.date.localeCompare(b.date));
  const courues = courses(comptees);
  const connues = courues.filter(({ date }) => date <= jusquAu);
  const dansLaPeriode = entre(courues, periode.debut, jusquAu);
  const autres = entre(comptees, periode.debut, jusquAu).filter(({ sport }) => sport !== 'course');
  const premierJour = comptees[0]?.date ?? null;
  const depuis = premierJour !== null && premierJour > periode.debut ? premierJour : null;

  const joursCourus = new Set(courues.map(({ date }) => date));
  const semaines = semainesDe(joursCourus, periode, depuis, aujourdhui);
  const regularite = {
    semaines: semaines.length,
    actives: semaines.filter(({ jours }) => jours > 0).length,
    serie: plusLongueSuite(semaines),
    depuis,
  };
  return {
    periode,
    jusquAu,
    enCours,
    totaux: totauxDe(dansLaPeriode),
    autres: { seances: autres.length, dureeS: autres.reduce((somme, { dureeS }) => somme + dureeS, 0) },
    joursCourus: [...new Set(dansLaPeriode.map(({ date }) => date))],
    barres: barresDe(dansLaPeriode, periode, jusquAu, depuis),
    regularite,
    plusLongue: plusLongueDe(dansLaPeriode),
    reperes: [
      ...reperesDeRegularite(semaines, regularite),
      ...premieresDistances(connues, periode),
      ...meilleursTemps(connues, periode),
    ],
    comparaison: comparer(courues, { periode, enCours, jusquAu }, premierJour),
  };
}

export interface PeriodeCourue {
  periode: Periode;
  sorties: number;
  metres: number;
}

/** Années et mois du journal qui ont au moins une course, les plus récents d'abord. */
export function periodesDuJournal(
  journal: readonly SortieRecap[],
  aujourdhui: string,
): (PeriodeCourue & { mois: PeriodeCourue[] })[] {
  const courues = courses(journal).filter(({ date }) => date <= aujourdhui);
  const parPeriode = (longueur: 4 | 7, dedans: readonly SortieRecap[]): PeriodeCourue[] =>
    [...new Set(dedans.map(({ date }) => date.slice(0, longueur)))]
      .sort()
      .reverse()
      .flatMap((cle) => {
        const periode = periodeDe(cle);
        const siennes = dedans.filter(({ date }) => date.startsWith(cle));
        return periode ? [{ periode, sorties: siennes.length, metres: metresCourus(siennes) }] : [];
      });
  return parPeriode(4, courues).map((ligne) => ({
    ...ligne,
    mois: parPeriode(
      7,
      courues.filter(({ date }) => date.startsWith(ligne.periode.cle)),
    ),
  }));
}

/**
 * Récap à proposer sur le tableau de bord : l'année passée pendant la première quinzaine de janvier, le mois passé pendant
 * la première semaine du mois, sinon le mois en cours. Null s'il n'aurait aucune course.
 */
export function recapAProposer(journal: readonly SortieRecap[], aujourdhui: string): Periode | null {
  const courues = courses(journal).filter(({ date }) => date <= aujourdhui);
  const actuel = mois(Number(aujourdhui.slice(0, 4)), Number(aujourdhui.slice(5, 7)));
  const jour = Number(aujourdhui.slice(8));
  const candidates = [
    ...(actuel.cle.endsWith('-01') && jour <= 14 ? [periodePrecedente(annee(Number(actuel.cle.slice(0, 4))))] : []),
    ...(jour <= 7 ? [periodePrecedente(actuel)] : []),
    actuel,
  ];
  return candidates.find(({ debut, fin }) => entre(courues, debut, fin).length > 0) ?? null;
}
