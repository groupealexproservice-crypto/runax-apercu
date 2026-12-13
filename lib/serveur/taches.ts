/**
 * Tâches planifiées du serveur : envoi de la file des courriels et purge des données arrivées au terme de leur
 * conservation. Elles tournent dans le processus Node de l'application (instrumentation.ts), à intervalle régulier,
 * sans service externe. Plusieurs instances peuvent tourner ensemble : la file verrouille chaque message
 * (FOR UPDATE SKIP LOCKED) et les purges sont sans effet quand il n'y a rien à retirer.
 *
 * RUNAX_TACHES_INTERVALLE_S : secondes entre deux tours (défaut 60) ; 0 arrête les tâches (par exemple sur une
 * instance réservée aux pages, si une autre instance s'en charge).
 */
import { stockageDe, type OptionsStockage } from './depots';
import { traiterFileCourriels, type OptionsFile } from './file-courriels';

const JOUR = 24 * 60 * 60 * 1000;

/**
 * Durées de conservation appliquées par la purge. Elles sont reprises dans le registre des traitements
 * (docs/juridique) ; toute modification doit y être reportée.
 */
export const CONSERVATION_MS = {
  /** Messages traités (envoyés, en échec, annulés) : métadonnées seulement, ni adresse ni texte. */
  courrielsTraites: 30 * JOUR,
} as const;

export const INTERVALLE_PAR_DEFAUT_S = 60;
const INTERVALLE_MAX_S = 3600;

/** Intervalle en millisecondes, ou null si les tâches sont arrêtées. Une valeur invalide garde le défaut. */
export function intervalleTaches(env: Record<string, string | undefined> = process.env): number | null {
  const brut = env.RUNAX_TACHES_INTERVALLE_S?.trim();
  if (brut === undefined || brut === '') return INTERVALLE_PAR_DEFAUT_S * 1000;
  if (!/^\d+$/.test(brut)) return INTERVALLE_PAR_DEFAUT_S * 1000;
  const secondes = Number(brut);
  if (secondes === 0) return null;
  return Math.min(secondes, INTERVALLE_MAX_S) * 1000;
}

export interface BilanPurge {
  sessions: 'faite';
  jetons: number;
  courriels: number;
}

/** Retire les sessions et les jetons expirés, et les messages traités depuis plus de 30 jours. */
export async function purgerDonneesExpirees(options?: OptionsStockage): Promise<BilanPurge> {
  const maintenant = options?.maintenant ?? new Date();
  return stockageDe(options).transaction(async (d) => {
    await d.sessions.supprimerExpirees(maintenant);
    const jetons = await d.jetons.purgerExpires(maintenant);
    const courriels = await d.courriels.purgerTraites(
      new Date(maintenant.getTime() - CONSERVATION_MS.courrielsTraites),
    );
    return { sessions: 'faite', jetons, courriels };
  });
}

export interface OptionsTaches extends OptionsFile {
  journal?: Pick<Console, 'info' | 'warn' | 'error'>;
}

/** Un tour complet : file des courriels, puis purge. Une erreur est journalisée par son nom, sans son contenu. */
export async function tourDeTaches(options: OptionsTaches = {}): Promise<void> {
  const journal = options.journal ?? console;
  try {
    await traiterFileCourriels(options);
    await purgerDonneesExpirees({ stockage: options.stockage });
  } catch (erreur) {
    // Le message d'une erreur de base peut citer des valeurs : seuls son nom et son code sont journalisés.
    const { name, code } = (erreur ?? {}) as { name?: unknown; code?: unknown };
    journal.error(
      `[tâches] tour interrompu (${typeof name === 'string' ? name : 'erreur'}${typeof code === 'string' ? ` ${code}` : ''}) ; nouvel essai au prochain tour.`,
    );
  }
}

/** Démarre les tours à intervalle régulier. Renvoie la fonction qui les arrête. Un tour ne chevauche jamais le suivant. */
export function demarrerTaches(intervalleMs: number, options: OptionsTaches = {}): () => void {
  let enCours = false;
  const tour = async () => {
    if (enCours) return;
    enCours = true;
    try {
      await tourDeTaches(options);
    } finally {
      enCours = false;
    }
  };
  const minuterie = setInterval(() => void tour(), intervalleMs);
  // Les tâches ne retiennent pas le processus : il peut s'arrêter normalement.
  minuterie.unref();
  const premier = setTimeout(() => void tour(), Math.min(intervalleMs, 1000));
  premier.unref();
  return () => {
    clearInterval(minuterie);
    clearTimeout(premier);
  };
}
