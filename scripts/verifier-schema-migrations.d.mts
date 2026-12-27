/** Types de scripts/verifier-schema-migrations.mjs, pour les tests écrits en TypeScript. */

export function versionsDepuisNoms(noms: readonly string[]): string[];

export function versionsAttendues(dossier?: string): Promise<string[]>;

export function controlerSchemaMigrations(
  attendues: readonly string[],
  appliquees: readonly string[],
): { ok: boolean; erreurs: string[]; attendues: readonly string[]; appliquees: readonly string[] };

export function executerControle(
  appliqueesBrutes: string,
  dossier?: string,
): Promise<{ ok: boolean; erreurs: string[]; attendues: string[]; appliquees: string[] }>;
