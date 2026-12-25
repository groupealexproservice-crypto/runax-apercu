/**
 * Rapport du Performance Lab : l'état du journal et des mesures sur une période, figé le jour où la personne le crée.
 * Fonctions pures. Le contenu n'a que des nombres, des dates et des codes : ses phrases se composent à la lecture, dans
 * la langue de la page. Il ne change plus ensuite ; supprimer un rapport l'efface.
 */
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { comparerBlocs, lireBloc, SEMAINES_BLOC_MAX, type Bloc, type ReserveBlocs, type SeanceDeBloc } from './blocs';
import { courses } from './comptage';
import { estimerTemps, referencePourEstimer, type SortieDeReference, type TempsEstime } from './estimations';
import { etatDesMesures, type Indicateur, type Mesure, type NatureMesure, type SourceMesure } from './mesures';
import { lundiDe } from './performance';
import { allureImpossible, examinerJournal, type SortieExaminee } from './qualite-donnees';
import { DISTANCES_RECORD, recordsParDistance, type DistanceRecord } from './records';
import { indicateurs } from './sorties';
import {
  ajouterJoursIso,
  echec,
  estDateIso,
  nettoyerTexte,
  reussi,
  type ErreurChamp,
  type Resultat,
} from './validation';

export const TITRE_RAPPORT_MAX = 80;
export const NOTE_RAPPORT_MAX = 1000;

export type SortieDeRapport = SeanceDeBloc &
  SortieDeReference &
  SortieExaminee & { titre: string; natureChiffres: NatureMesure };

export interface DemandeRapport {
  titre: string;
  note: string;
  /** Un lundi. */
  debut: string;
  semaines: number;
}

export interface TempsParDistance {
  distance: DistanceRecord;
  temps: TempsEstime;
}

export interface EstimationsDuJournal {
  performance: { distanceM: number; dureeS: number; date: string };
  temps: TempsParDistance[];
}

export interface MesureDeRapport {
  indicateur: Indicateur;
  nature: NatureMesure;
  source: SourceMesure;
  valeur: number;
  mesureLe: string;
}

export interface ContenuRapport {
  v: 1;
  titre: string;
  note: string;
  blocs: { avant: Bloc; apres: Bloc; reserves: ReserveBlocs[] };
  /** `charge` : null si trop de séances de la semaine n'ont pas d'effort noté. */
  semaines: { debut: string; distanceM: number; courses: number; charge: number | null }[];
  /** Meilleurs temps de la période sur les distances usuelles. */
  temps: { distance: DistanceRecord; dureeS: number; date: string; nature: NatureMesure }[];
  estimation: EstimationsDuJournal | null;
  mesures: MesureDeRapport[];
  donnees: { sorties: number; sansEffort: number; sansTerrain: number; aVerifier: number };
}

export function validerRapport(
  saisie: { titre: string; note: string; debut: string; semaines: string },
  aujourdhui: string,
  langue: Locale,
): Resultat<DemandeRapport> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const titre = nettoyerTexte(saisie.titre);
  const note = nettoyerTexte(saisie.note, true);
  const date = saisie.debut.trim();
  if (!estDateIso(date) || date > aujourdhui) erreurs.push({ champ: 'debut', message: t('lab.errors.blockDate') });
  const semaines = /^\d{1,2}$/.test(saisie.semaines.trim()) ? Number(saisie.semaines) : 0;
  if (semaines < 1 || semaines > SEMAINES_BLOC_MAX) {
    erreurs.push({ champ: 'semaines', message: t('lab.errors.blockWeeks', { max: SEMAINES_BLOC_MAX }) });
  }
  for (const [champ, texte, max] of [
    ['titre', titre, TITRE_RAPPORT_MAX],
    ['note', note, NOTE_RAPPORT_MAX],
  ] as const) {
    if ([...texte].length > max) erreurs.push({ champ, message: t('lab.errors.tooLong', { max }) });
  }
  if (erreurs.length > 0) return echec(erreurs);
  return reussi({ titre, note, debut: lundiDe(date) ?? date, semaines });
}

/** Temps estimés à partir de la meilleure performance récente ; null si le journal n'en a aucune. */
export function estimationsDuJournal(
  sorties: readonly SortieDeReference[],
  aujourdhui: string,
): EstimationsDuJournal | null {
  const reference = referencePourEstimer(sorties, aujourdhui);
  if (reference === null) return null;
  const { distanceM, dureeS, date } = reference;
  const temps = DISTANCES_RECORD.flatMap(({ id, metres }) => {
    // La distance courue n'est pas à estimer : son temps est connu.
    if (Math.abs(metres - distanceM) <= metres * 0.02) return [];
    const estime = estimerTemps(reference, metres);
    return estime === null ? [] : [{ distance: id, temps: estime }];
  });
  return { performance: { distanceM, dureeS, date }, temps };
}

export function composerRapport(
  { titre, note, debut, semaines }: DemandeRapport,
  sorties: readonly SortieDeRapport[],
  mesures: readonly Mesure[],
  aujourdhui: string,
): ContenuRapport {
  const fin = ajouterJoursIso(debut, 7 * semaines - 1);
  const jusquaLaFin = sorties.filter((sortie) => sortie.date <= fin);
  const periode = jusquaLaFin.filter((sortie) => sortie.date >= debut);
  const connues = etatDesMesures(mesures.filter((mesure) => mesure.mesureLe <= fin));
  const fcMax = connues.find((etat) => etat.indicateur === 'fc-max');
  const examen = examinerJournal(periode, fcMax?.mesuree?.valeur ?? fcMax?.declaree?.valeur ?? null, fin);
  const courues = courses(periode);
  return {
    v: 1,
    titre,
    note,
    blocs: comparerBlocs(
      sorties,
      { debutA: ajouterJoursIso(debut, -7 * semaines), debutB: debut, semaines },
      aujourdhui,
    ),
    semaines: Array.from({ length: semaines }, (_, rang) => {
      const semaine = lireBloc(periode, ajouterJoursIso(debut, 7 * rang), 1);
      return {
        debut: semaine.debut,
        distanceM: semaine.distanceM,
        courses: semaine.courses,
        charge: semaine.charge,
      };
    }),
    temps: recordsParDistance(
      courues
        .filter(({ distanceM, dureeS }) => !allureImpossible(distanceM, dureeS))
        .map((sortie) => ({ ...sortie, allure: indicateurs(sortie.distanceM, sortie.dureeS).allure })),
    ).flatMap(({ id, sortie }) =>
      sortie === null
        ? []
        : [{ distance: id, dureeS: sortie.dureeS, date: sortie.date, nature: sortie.natureChiffres }],
    ),
    estimation: estimationsDuJournal(jusquaLaFin, fin <= aujourdhui ? fin : aujourdhui),
    mesures: connues.flatMap(({ mesuree, declaree, estimee }) =>
      [mesuree, declaree, estimee].flatMap((mesure) => {
        if (mesure === null) return [];
        const { indicateur, nature, source, valeur, mesureLe } = mesure;
        return [{ indicateur, nature, source, valeur, mesureLe }];
      }),
    ),
    donnees: {
      sorties: courues.length,
      sansEffort: courues.filter(({ rpe }) => rpe === null).length,
      sansTerrain: courues.filter(({ terrain }) => terrain === null).length,
      aVerifier: new Set(examen.aVerifier.map(({ sortieId }) => sortieId)).size,
    },
  };
}

/** Relit un rapport gardé. Un contenu d'une autre version ne se devine pas : il est refusé. */
export function lireRapport(texte: string): ContenuRapport {
  const contenu = JSON.parse(texte) as Partial<ContenuRapport> | null;
  if (contenu?.v !== 1) throw new Error('Rapport illisible : version inconnue.');
  return contenu as ContenuRapport;
}
