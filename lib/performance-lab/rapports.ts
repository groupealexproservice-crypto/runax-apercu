/**
 * Rapport du laboratoire : l'état du journal sur une période, figé le jour où la personne le crée. Fonctions pures. Le
 * contenu n'a que des nombres, des dates et des codes : ses phrases se composent à la lecture, dans la langue de la page.
 *
 * Un rapport peut être montré au coach. Il n'a donc ni fréquence cardiaque, ni note, ni ressenti écrit, ni titre de
 * sortie, ni prévision : des faits, et la charge, dite estimée.
 */
import { courses } from '@/lib/domain/comptage';
import { recordsParDistance, type DistanceRecord, type SortieRecord } from '@/lib/domain/records';
import type { TerrainSortie } from '@/lib/domain/sorties';
import {
  ajouterJoursIso,
  echec,
  nettoyerTexte,
  reussi,
  type ErreurChamp,
  type Resultat,
} from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { sourceDe } from './assemblage';
import {
  comparerBlocs,
  debutDePeriode,
  finDePeriode,
  lireBloc,
  semainesDePeriode,
  type Bloc,
  type ComparaisonBlocs,
  type SeanceDeBloc,
} from './blocs';
import type { SourceLab } from './contrat';
import { NOTE_RAPPORT_MAX, SEMAINES_PERIODE_MAX, TITRE_RAPPORT_MAX } from './rapports-bornes';

export type SortieDeRapport = SeanceDeBloc & SortieRecord & { terrain: TerrainSortie | null };

export interface TestDeRapport {
  protocole: string;
  date: string;
  distanceM: number;
  dureeS: number;
  /** Validé par une personne, ou pas encore. */
  valideHumain: boolean;
}

export interface DemandeRapport {
  titre: string;
  note: string;
  /** Un lundi. */
  debut: string;
  semaines: number;
}

export interface SemaineDeRapport {
  debut: string;
  distanceM: number;
  courses: number;
  seances: number;
  charge: number | null;
}

export interface TempsDeRapport {
  distance: DistanceRecord;
  dureeS: number;
  date: string;
  nature: SourceLab;
}

export interface ContenuRapport {
  v: 1;
  /** La période, et celle de même longueur juste avant. */
  blocs: ComparaisonBlocs;
  semaines: SemaineDeRapport[];
  /** Meilleurs temps de la période sur les distances usuelles. */
  temps: TempsDeRapport[];
  tests: TestDeRapport[];
  donnees: { courses: number; sansEffort: number; sansTerrain: number };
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
  for (const [champ, texte, max] of [
    ['titre', titre, TITRE_RAPPORT_MAX],
    ['note', note, NOTE_RAPPORT_MAX],
  ] as const) {
    if ([...texte].length > max) erreurs.push({ champ, message: t('lab.reportTooLong', { max }) });
  }
  const debut = debutDePeriode(saisie.debut, aujourdhui);
  const semaines = semainesDePeriode(saisie.semaines);
  if (debut === null) erreurs.push({ champ: 'debut', message: t('lab.periodDate') });
  if (semaines === null) {
    erreurs.push({ champ: 'semaines', message: t('lab.periodWeeks', { max: SEMAINES_PERIODE_MAX }) });
  }
  if (debut === null || semaines === null || erreurs.length > 0) return echec(erreurs);
  return reussi({ titre, note, debut, semaines });
}

export function composerRapport(
  { debut, semaines }: Pick<DemandeRapport, 'debut' | 'semaines'>,
  sorties: readonly SortieDeRapport[],
  tests: readonly TestDeRapport[],
  aujourdhui: string,
): ContenuRapport {
  const fin = finDePeriode(debut, semaines);
  const dansPeriode = ({ date }: { date: string }) => date >= debut && date <= fin;
  const courues = courses(sorties.filter(dansPeriode));
  const lundis = Array.from({ length: semaines }, (_, rang) => ajouterJoursIso(debut, 7 * rang));
  return {
    v: 1,
    blocs: comparerBlocs(
      sorties,
      { debutA: ajouterJoursIso(debut, -7 * semaines), debutB: debut, semaines },
      aujourdhui,
    ),
    // Une semaine pas encore commencée n'a pas zéro kilomètre : elle n'est pas dans le rapport.
    semaines: lundis
      .filter((lundi) => lundi <= aujourdhui)
      .map((lundi) => {
        const { distanceM, courses, seances, charge } = lireBloc(sorties, lundi, 1, aujourdhui);
        return { debut: lundi, distanceM, courses, seances, charge };
      }),
    temps: recordsParDistance(courues).flatMap(({ id, sortie }) => {
      const courue = courues.find((candidate) => candidate === sortie);
      if (!courue) return [];
      return [{ distance: id, dureeS: courue.dureeS, date: courue.date, nature: sourceDe(courue.origine) }];
    }),
    tests: tests
      .filter(dansPeriode)
      .map(({ protocole, date, distanceM, dureeS, valideHumain }) => ({
        protocole,
        date,
        distanceM,
        dureeS,
        valideHumain,
      }))
      .sort((a, b) => a.date.localeCompare(b.date) || a.protocole.localeCompare(b.protocole)),
    donnees: {
      courses: courues.length,
      sansEffort: courues.filter(({ rpe }) => rpe === null).length,
      sansTerrain: courues.filter(({ terrain }) => terrain === null).length,
    },
  };
}

const estBloc = (bloc: Partial<Bloc> | undefined): boolean =>
  typeof bloc?.debut === 'string' && typeof bloc.fin === 'string' && typeof bloc.minutes === 'object';

/** Relit un rapport gardé. Une autre version, ou un contenu incomplet, ne se devine pas : null. */
export function lireRapport(garde: unknown): ContenuRapport | null {
  const contenu = garde as Partial<ContenuRapport> | null;
  if (typeof contenu !== 'object' || contenu?.v !== 1) return null;
  const { blocs, semaines, temps, tests, donnees } = contenu;
  const complet =
    estBloc(blocs?.avant) &&
    estBloc(blocs?.apres) &&
    [blocs?.reserves, semaines, temps, tests].every(Array.isArray) &&
    typeof donnees === 'object' &&
    donnees !== null;
  return complet ? (contenu as ContenuRapport) : null;
}
