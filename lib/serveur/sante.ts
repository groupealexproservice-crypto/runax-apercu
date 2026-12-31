/**
 * Santé du serveur, pour la surveillance de l'hébergeur (route `/api/sante`).
 *
 * - Une lecture minimale du stockage (un compte cherché par un identifiant vide, qui n'existe jamais) prouve que le
 *   fichier JSON se lit ou que la base PostgreSQL répond. La base et son schéma sont déjà vérifiés au démarrage
 *   (`lib/serveur/demarrage.ts`) ; cette vérification couvre ce qui arrive ensuite.
 * - La réponse ne contient aucune donnée : « ok » ou « indisponible ». La cause va dans le journal du serveur, réduite
 *   au nom et au code de l'erreur : un message du pilote PostgreSQL peut citer l'hôte de la base.
 * - Au-delà de 3 s sans réponse, le stockage est déclaré indisponible : une base bloquée ne bloque pas la surveillance.
 * - Un résultat est réutilisé pendant 5 s : des appels répétés ne font qu'une lecture par période.
 */
import { serveurDisponible } from './arret';
import { stockageDe, type OptionsStockage, type Stockage } from './depots';
import { codeDe } from './erreurs';

export type EtatSante = 'ok' | 'indisponible';

export interface OptionsSante extends OptionsStockage {
  /** Délai au-delà duquel le stockage est déclaré indisponible (3 s par défaut). */
  delaiMs?: number;
  /** Durée pendant laquelle un résultat est réutilisé (5 s par défaut). */
  memoireMs?: number;
  /** Instant courant en millisecondes, fourni par les tests. */
  maintenantMs?: number;
  journal?: Pick<Console, 'error'>;
}

const DELAI_MS = 3_000;
const MEMOIRE_MS = 5_000;

class DelaiDepasse extends Error {
  override name = 'DelaiDepasse';
}

const derniersResultats = new WeakMap<Stockage, { instant: number; etat: Promise<EtatSante> }>();

/** État du stockage, réutilisé pendant quelques secondes. Ne lève jamais d'erreur. */
export function etatDuStockage(options?: OptionsSante): Promise<EtatSante> {
  if (!serveurDisponible()) return Promise.resolve('indisponible');
  const stockage = stockageDe(options);
  const maintenant = options?.maintenantMs ?? Date.now();
  const dernier = derniersResultats.get(stockage);
  if (dernier && maintenant - dernier.instant < (options?.memoireMs ?? MEMOIRE_MS)) return dernier.etat;
  const etat = verifier(stockage, options?.delaiMs ?? DELAI_MS, options?.journal ?? console);
  derniersResultats.set(stockage, { instant: maintenant, etat });
  return etat;
}

async function verifier(stockage: Stockage, delaiMs: number, journal: Pick<Console, 'error'>): Promise<EtatSante> {
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  const delai = new Promise<never>((_, rejeter) => {
    minuterie = setTimeout(() => rejeter(new DelaiDepasse()), delaiMs);
    minuterie.unref?.();
  });
  try {
    await Promise.race([stockage.lire((d) => d.usagers.parId('')), delai]);
    return 'ok';
  } catch (erreur) {
    journal.error(`runax:sante stockage=${stockage.type} indisponible : ${resumer(erreur)}`);
    return 'indisponible';
  } finally {
    clearTimeout(minuterie);
  }
}

/** Nom et code de l'erreur seulement : ni message ni pile. */
function resumer(erreur: unknown): string {
  if (!(erreur instanceof Error)) return 'erreur inconnue';
  const code = codeDe(erreur);
  return code === null ? erreur.name : `${erreur.name} (${code})`;
}
