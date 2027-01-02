import { describe, expect, it } from 'vitest';
import { commitDeploye } from '@/lib/commit-deploye';

const COMMIT = '0123456789abcdef0123456789abcdef01234567';

describe('commit déployé', () => {
  it('lit RUNAX_COMMIT quand il a 40 caractères', () => {
    expect(commitDeploye({ RUNAX_COMMIT: COMMIT }, () => null)).toBe(COMMIT);
    expect(commitDeploye({ RUNAX_COMMIT: ` ${COMMIT}\n` }, () => 'ffffffffffffffffffffffffffffffffffffffff')).toBe(
      COMMIT,
    );
  });

  it('à défaut, lit l’identifiant de construction s’il a la même forme', () => {
    expect(commitDeploye({}, () => COMMIT)).toBe(COMMIT);
    expect(commitDeploye({ RUNAX_COMMIT: '' }, () => ` ${COMMIT} `)).toBe(COMMIT);
  });

  it('refuse une valeur abrégée, une branche ou un identifiant au hasard', () => {
    expect(commitDeploye({ RUNAX_COMMIT: COMMIT.slice(0, 8) }, () => null)).toBeNull();
    expect(commitDeploye({ RUNAX_COMMIT: 'main' }, () => 'pas-un-sha')).toBeNull();
    expect(commitDeploye({}, () => null)).toBeNull();
  });
});
