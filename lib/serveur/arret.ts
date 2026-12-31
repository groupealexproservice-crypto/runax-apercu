/**
 * Arrêt ordonné du serveur. Au signal d’arrêt, la disponibilité est retirée tout de suite :
 * `/api/sante` répond alors indisponible, pour que la surveillance cesse d’envoyer du trafic.
 * Les tâches planifiées s’arrêtent ensuite. Aucun secret n’est journalisé.
 */

export const DELAI_ARRET_MS = 1_000;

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
}

export interface OptionsArret {
  arreterTaches?: () => void;
  sortir?: (code: number) => void;
  delaiMs?: number;
  journal?: Pick<Console, 'info'>;
}

/**
 * Écoute SIGTERM et SIGINT. Le premier signal retire la disponibilité, arrête les tâches,
 * puis quitte après un court délai pour laisser la surveillance voir l’indisponibilité.
 */
export function installerArretOrdonne(options: OptionsArret = {}): void {
  if (installe) return;
  installe = true;
  const journal = options.journal ?? console;
  const sortir = options.sortir ?? ((code: number) => process.exit(code));
  const delaiMs = options.delaiMs ?? DELAI_ARRET_MS;

  const surSignal = (signal: string) => traiterSignalArret(signal, { ...options, journal, sortir, delaiMs });

  process.on('SIGTERM', () => surSignal('SIGTERM'));
  process.on('SIGINT', () => surSignal('SIGINT'));
}

/** Traite un signal d’arrêt. Utilisé par l’installateur et par les tests. */
export function traiterSignalArret(signal: string, options: OptionsArret = {}): void {
  if (!disponible) return;
  retirerDisponibilite();
  options.arreterTaches?.();
  (options.journal ?? console).info(`[arrêt] ${signal} : disponibilité retirée.`);
  const sortir = options.sortir ?? ((code: number) => process.exit(code));
  const minuterie = setTimeout(() => sortir(0), options.delaiMs ?? DELAI_ARRET_MS);
  minuterie.unref?.();
}
