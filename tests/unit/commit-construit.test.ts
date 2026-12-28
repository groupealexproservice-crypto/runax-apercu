import { afterEach, describe, expect, it, vi } from 'vitest';
import nextConfig from '@/next.config';

afterEach(() => vi.unstubAllEnvs());

/** Identifiant de construction choisi pour une valeur de RUNAX_COMMIT (next.config.ts). */
function identifiant(commit: string | undefined) {
  vi.stubEnv('RUNAX_COMMIT', commit);
  return nextConfig.generateBuildId?.();
}

describe('commit construit', () => {
  const COMMIT = '0123456789abcdef0123456789abcdef01234567';

  it('sert d’identifiant à la construction', () => {
    expect(identifiant(COMMIT)).toBe(COMMIT);
    expect(identifiant(` ${COMMIT}\n`)).toBe(COMMIT);
  });

  it('sans commit, Next.js choisit l’identifiant', () => {
    expect(identifiant(undefined)).toBeNull();
    expect(identifiant('')).toBeNull();
  });

  it('un commit abrégé, une branche ou une valeur mal formée arrête la construction', () => {
    for (const valeur of [COMMIT.slice(0, 8), 'main', COMMIT.toUpperCase(), `${COMMIT}0`, `${COMMIT} main`]) {
      expect(() => identifiant(valeur), valeur).toThrow('RUNAX_COMMIT');
    }
  });
});
