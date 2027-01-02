/**
 * SHA du commit servi, pour la route de santé. Aucune autre donnée.
 * RUNAX_COMMIT d’abord (40 caractères), sinon l’identifiant de construction Next s’il a la même forme.
 */
import { readFileSync } from 'node:fs';

const FORME = /^[0-9a-f]{40}$/;

export function commitDeploye(
  env: Record<string, string | undefined> = process.env,
  lireBuildId = lireBuildIdDisque,
): string | null {
  const depuisEnv = env.RUNAX_COMMIT?.trim() ?? '';
  if (FORME.test(depuisEnv)) return depuisEnv;
  const buildId = lireBuildId()?.trim() ?? '';
  return FORME.test(buildId) ? buildId : null;
}

function lireBuildIdDisque(): string | null {
  try {
    return readFileSync('.next/BUILD_ID', 'utf8');
  } catch {
    return null;
  }
}
