/** Types de scripts/moteur-migrations.mjs, pour le serveur et les tests écrits en TypeScript. */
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
