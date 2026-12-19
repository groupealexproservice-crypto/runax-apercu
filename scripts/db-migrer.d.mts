/** Types de scripts/db-migrer.mjs, pour les tests écrits en TypeScript. */
import type { ClientBase } from 'pg';

export interface Migration {
  version: string;
  nom: string;
  sql: string;
  somme: string;
}

export const DOSSIER_MIGRATIONS: string;

export function lireMigrations(dossier?: string): Promise<Migration[]>;

export function appliquerMigrations(
  client: ClientBase,
  options?: { dossier?: string; delaiVerrouMs?: number },
): Promise<{ schema: string; appliquees: string[]; dejaEnPlace: number }>;

export function verifierMigrations(client: ClientBase, options?: { dossier?: string }): Promise<string[]>;

export function exigenceSauvegarde(
  env: Record<string, string | undefined>,
  options?: { sansSauvegarde?: boolean },
): { mode: 'obligatoire' | 'aucune' | 'refus'; message?: string };
