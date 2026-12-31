/**
 * Arrêt ordonné du serveur. Au signal d’arrêt, la disponibilité est retirée tout de suite :
 * `/api/sante` répond alors indisponible, pour que la surveillance cesse d’envoyer du trafic.
 * Les nouvelles requêtes HTTP sont refusées ; celles déjà commencées peuvent se terminer
 * dans un délai borné. Les tâches planifiées s’arrêtent ensuite : aucun nouveau tour, et
 * le tour déjà commencé est attendu, pour qu’un envoi de courriel ne reste pas « en-cours »
 * sans bilan. Aucun secret n’est journalisé.
 */
import {
  attendreDrainage,
  cesserDAccepterNouvellesRequetes,
  DELAI_REQUETES_MS,
  installerDrainageHttp,
  reinitialiserDrainagePourTests,
} from './drainage';

export { DELAI_REQUETES_MS };

export const DELAI_ARRET_MS = 1_000;
/** Attente maximale du tour en cours. Avec le drainage HTTP, le total reste sous 15 s. */
export const DELAI_TACHES_MS = 10_000;

let disponible = true;
let installe = false;

export function serveurDisponible(): boolean {
  return disponible;
}

/** Retire la disponibilité. Idempotent. */
export function retirerDisponibilite(): void {
  disponible = false;
}

/** Réservé aux tests. */
export function reinitialiserDisponibilitePourTests(): void {
  disponible = true;
  installe = false;
  reinitialiserDrainagePourTests();
}

export interface OptionsArret {
  arreterTaches?: () => void | Promise<void>;
  sortir?: (code: number) => void;
  delaiMs?: number;
  delaiTachesMs?: number;
  delaiRequetesMs?: number;
  journal?: Pick<Console, 'info'> & Partial<Pick<Console, 'warn'>>;
}

/**
 * Écoute SIGTERM et SIGINT. Le premier signal retire la disponibilité, refuse les nouvelles
 * requêtes, attend le drainage HTTP puis le tour de tâches, et quitte après un court délai
 * pour laisser la surveillance voir l’indisponibilité.
 */
export function installerArretOrdonne(options: OptionsArret = {}): void {
  if (installe) return;
  installe = true;
  installerDrainageHttp();
  const journal = options.journal ?? console;
  const sortir = options.sortir ?? ((code: number) => process.exit(code));
  const delaiMs = options.delaiMs ?? DELAI_ARRET_MS;
  const delaiTachesMs = options.delaiTachesMs ?? DELAI_TACHES_MS;
  const delaiRequetesMs = options.delaiRequetesMs ?? DELAI_REQUETES_MS;

  const surSignal = (signal: string) =>
    traiterSignalArret(signal, { ...options, journal, sortir, delaiMs, delaiTachesMs, delaiRequetesMs });

  process.on('SIGTERM', () => surSignal('SIGTERM'));
  process.on('SIGINT', () => surSignal('SIGINT'));
}

/** Traite un signal d’arrêt. Utilisé par l’installateur et par les tests. */
export function traiterSignalArret(signal: string, options: OptionsArret = {}): void {
  if (!disponible) return;
  retirerDisponibilite();
  cesserDAccepterNouvellesRequetes();
  (options.journal ?? console).info(`[arrêt] ${signal} : disponibilité retirée.`);
  void terminerArret(options);
}

async function terminerArret(options: OptionsArret): Promise<void> {
  const journal = options.journal ?? console;
  const delaiRequetesMs = options.delaiRequetesMs ?? DELAI_REQUETES_MS;
  const drainFini = await attendreDrainage(delaiRequetesMs);
  if (!drainFini) journal.warn?.('[arrêt] requêtes encore en cours : suite de l’arrêt.');
  const delaiTachesMs = options.delaiTachesMs ?? DELAI_TACHES_MS;
  const termine = await attendreAuPlus(Promise.resolve(options.arreterTaches?.()), delaiTachesMs);
  if (!termine) journal.warn?.('[arrêt] tâches encore en cours : sortie sans attendre davantage.');
  const sortir = options.sortir ?? ((code: number) => process.exit(code));
  const minuterie = setTimeout(() => sortir(0), options.delaiMs ?? DELAI_ARRET_MS);
  minuterie.unref?.();
}

/** Vrai si le travail s’est achevé avant le délai. Un échec des tâches n’empêche pas la sortie. */
function attendreAuPlus(travail: Promise<unknown>, delaiMs: number): Promise<boolean> {
  return new Promise((resoudre) => {
    const minuterie = setTimeout(() => resoudre(false), delaiMs);
    minuterie.unref?.();
    void travail.then(
      () => {
        clearTimeout(minuterie);
        resoudre(true);
      },
      () => {
        clearTimeout(minuterie);
        resoudre(true);
      },
    );
  });
}
