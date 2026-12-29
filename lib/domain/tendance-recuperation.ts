/**
 * Bilans de récupération dans le temps : ce que la personne a déclaré, un jour après l'autre. Rien n'est ajouté. Un jour
 * sans bilan reste vide, une question sans réponse aussi, et une moyenne ne divise que par le nombre de réponses. Ni
 * score, ni tendance annoncée, ni conseil : la page montre, la personne lit.
 */
import type { BilanRecuperation } from './recuperation';
import { ajouterJoursIso } from './validation';

/** Périodes proposées, en jours. La première s'affiche quand rien n'est choisi. */
export const PERIODES_RECUPERATION = [7, 28] as const;
export type PeriodeRecuperation = (typeof PERIODES_RECUPERATION)[number];

/** Réponses nécessaires sur sept jours pour une moyenne : la règle déjà suivie par le résumé du sommeil (libelleSommeil). */
export const REPONSES_POUR_MOYENNE = 3;

export type MesureRecuperation = 'fatigue' | 'sommeilMin' | 'qualiteSommeil';

export interface MoyenneDeclaree {
  /** Jours, sur les sept, où la personne a répondu à cette question. */
  reponses: number;
  /** Nulle tant que les réponses sont trop peu nombreuses. */
  valeur: number | null;
}

export interface JourDeclare {
  date: string;
  /** Nul : aucun bilan ce jour-là. */
  bilan: BilanRecuperation | null;
}

export interface SemaineDeclaree {
  debut: string;
  fin: string;
  moyennes: Record<MesureRecuperation, MoyenneDeclaree>;
}

export interface TendanceRecuperation {
  periode: PeriodeRecuperation;
  /** Tous les jours de la période, du plus récent au plus ancien. */
  jours: readonly JourDeclare[];
  /** Une moyenne par tranche de sept jours, la plus récente d'abord. */
  semaines: readonly SemaineDeclaree[];
  /** Jours de la période qui ont un bilan. */
  remplis: number;
}

/** Période demandée dans l'adresse (« ?jours=28 »). Une valeur inconnue ou répétée ouvre la première période. */
export function lirePeriode(brut: string | readonly string[] | undefined): PeriodeRecuperation {
  return PERIODES_RECUPERATION.find((jours) => String(jours) === brut) ?? PERIODES_RECUPERATION[0];
}

function moyenne(jours: readonly JourDeclare[], mesure: MesureRecuperation): MoyenneDeclaree {
  const valeurs = jours.map(({ bilan }) => bilan?.[mesure] ?? null).filter((valeur) => valeur !== null);
  const somme = valeurs.reduce((total, valeur) => total + valeur, 0);
  return {
    reponses: valeurs.length,
    valeur: valeurs.length < REPONSES_POUR_MOYENNE ? null : somme / valeurs.length,
  };
}

/** Les bilans d'une période qui finit aujourd'hui. Un bilan d'avant, ou daté d'après, n'y entre pas. */
export function tendanceRecuperation(
  bilans: readonly BilanRecuperation[],
  aujourdhui: string,
  periode: PeriodeRecuperation,
): TendanceRecuperation {
  const parDate = new Map(bilans.map((bilan) => [bilan.date, bilan]));
  const jours = Array.from({ length: periode }, (_, recul): JourDeclare => {
    const date = ajouterJoursIso(aujourdhui, -recul);
    return { date, bilan: parDate.get(date) ?? null };
  });
  const semaines = Array.from({ length: periode / 7 }, (_, rang): SemaineDeclaree => {
    const sept = jours.slice(rang * 7, rang * 7 + 7);
    return {
      debut: ajouterJoursIso(aujourdhui, -(rang * 7 + 6)),
      fin: ajouterJoursIso(aujourdhui, -(rang * 7)),
      moyennes: {
        fatigue: moyenne(sept, 'fatigue'),
        sommeilMin: moyenne(sept, 'sommeilMin'),
        qualiteSommeil: moyenne(sept, 'qualiteSommeil'),
      },
    };
  });
  return { periode, jours, semaines, remplis: jours.filter(({ bilan }) => bilan !== null).length };
}
