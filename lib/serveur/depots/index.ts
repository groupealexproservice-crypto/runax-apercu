/**
 * Stockage de l'instance et petits outils communs aux règles métier.
 *
 * Le fichier JSON reste le stockage par défaut. PostgreSQL se choisit par RUNAX_STOCKAGE (voir .env.example et
 * configuration.ts) ; le contrôle de démarrage refuse une configuration incomplète avant la première requête.
 */

import { magasin } from '../magasin';
import { lireConfigurationStockage } from './configuration';
import { creerStockageJson } from './json';
import { creerPoolPostgres, creerStockagePostgres } from './postgres';
import { lireConfigurationRevocations } from '../revocations/configuration';
import { deriverCles } from '../revocations/journal';
import { creerStockageJournalise } from '../revocations/stockage';
import { creerTemoinDossier } from '../revocations/temoin';
import type { Depots, OptionsStockage, Stockage } from './types';

export type { Depots, OptionsLecture, OptionsStockage, Stockage } from './types';
export type { DepotTable, Filtre } from './decrites';
export { ErreurConflit } from './types';

let instance: Stockage | undefined;

/** Stockage de l'instance, créé à la première utilisation selon RUNAX_STOCKAGE. */
export function stockageDeInstance(): Stockage {
  if (instance === undefined) {
    const configuration = lireConfigurationStockage();
    const base =
      configuration.type === 'postgres'
        ? creerStockagePostgres(creerPoolPostgres(configuration.url))
        : creerStockageJson(magasin);
    const revocations = lireConfigurationRevocations();
    if (revocations === null) instance = base;
    else {
      const cles = deriverCles(revocations.cle, revocations.precedentes);
      instance = creerStockageJournalise(base, {
        cles,
        temoin: creerTemoinDossier(revocations.dossier, cles),
        premiereActivation: revocations.premiereActivation,
        ancre: revocations.ancre,
        ancreExigee: true,
        ageMaxAncreMs: revocations.ageMaxAncreMs,
      });
    }
  }
  return instance;
}

/** Le stockage fourni par l'appelant (tests), sinon celui de l'instance. */
export function stockageDe(options?: OptionsStockage): Stockage {
  return options?.stockage ?? stockageDeInstance();
}

/** La date fournie par l'appelant (tests), sinon l'instant présent. */
export function maintenantDe(options?: OptionsStockage): Date {
  return options?.maintenant ?? new Date();
}

/** Pseudos de plusieurs comptes en une lecture. Un compte absent prend le libellé `absent`. */
export async function pseudosDe(d: Depots, ids: Iterable<string>, absent: string): Promise<(id: string) => string> {
  const usagers = await d.usagers.parIds([...new Set(ids)]);
  const pseudos = new Map(usagers.map((u) => [u.id, u.pseudo]));
  return (id) => pseudos.get(id) ?? absent;
}
