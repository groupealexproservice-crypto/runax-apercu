/**
 * Arrêt ordonné du serveur. Au signal d’arrêt, la disponibilité est retirée tout de suite :
 * `/api/sante` répond alors indisponible, pour que la surveillance cesse d’envoyer du trafic.
 * Les tâches planifiées s’arrêtent ensuite : aucun nouveau tour, et le tour déjà commencé
 * est attendu, pour qu’un envoi de courriel ne reste pas « en-cours » sans bilan.
 * Aucun secret n’est journalisé.
 */

export const DELAI_ARRET_MS = 1_000;
/** Attente maximale du tour en cours. Reste sous le `stop_grace_period` compose (15 s). */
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
}

export interface OptionsArret {
  arreterTaches?: () => void | Promise<void>;
  sortir?: (code: number) => void;
  delaiMs?: number;
  delaiTachesMs?: number;
  journal?: Pick<Console, 'info'> & Partial<Pick<Console, 'warn'>>;
}

/**
 * Écoute SIGTERM et SIGINT. Le premier signal retire la disponibilité, arrête les tâches,
 * attend le tour en cours, puis quitte après un court délai pour laisser la surveillance
 * voir l’indisponibilité.
 */
export function installerArretOrdonne(options: OptionsArret = {}): void {
  if (installe) return;
  installe = true;
  const journal = options.journal ?? console;
  const sortir = options.sortir ?? ((code: number) => process.exit(code));
  const delaiMs = options.delaiMs ?? DELAI_ARRET_MS;
  const delaiTachesMs = options.delaiTachesMs ?? DELAI_TACHES_MS;

  const surSignal = (signal: string) =>
    traiterSignalArret(signal, { ...options, journal, sortir, delaiMs, delaiTachesMs });

  process.on('SIGTERM', () => surSignal('SIGTERM'));
  process.on('SIGINT', () => surSignal('SIGINT'));
}

/** Traite un signal d’arrêt. Utilisé par l’installateur et par les tests. */
export function traiterSignalArret(signal: string, options: OptionsArret = {}): void {
  if (!disponible) return;
  retirerDisponibilite();
  (options.journal ?? console).info(`[arrêt] ${signal} : disponibilité retirée.`);
  void terminerArret(options);
}

async function terminerArret(options: OptionsArret): Promise<void> {
  const journal = options.journal ?? console;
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
