import { describe, expect, it } from 'vitest';
import {
  ErreurCleSecondFacteur,
  estChiffre,
  lireCleSecondFacteur,
  secretAGarder,
  secretLisible,
} from '@/lib/serveur/chiffrement-secret';
import { verifierDemarrage } from '@/lib/serveur/demarrage';

const CLE = Buffer.alloc(32, 1).toString('base64');
const AUTRE = Buffer.alloc(32, 2).toString('base64');
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('chiffrement du secret', () => {
  it('lit une clé de 32 octets, refuse le reste, et accepte une variable vide', () => {
    expect(lireCleSecondFacteur({})).toBeNull();
    expect(lireCleSecondFacteur({ RUNAX_CLE_SECOND_FACTEUR: CLE })?.length).toBe(32);
    expect(() => lireCleSecondFacteur({ RUNAX_CLE_SECOND_FACTEUR: 'trop-court' })).toThrow(ErreurCleSecondFacteur);
  });

  it('chiffre avec une clé et refuse une autre clé', () => {
    const garde = secretAGarder(SECRET, { RUNAX_CLE_SECOND_FACTEUR: CLE });
    expect(estChiffre(garde)).toBe(true);
    expect(garde).not.toContain(SECRET);
    expect(secretLisible(garde, { RUNAX_CLE_SECOND_FACTEUR: CLE })).toBe(SECRET);
    expect(secretLisible(garde, { RUNAX_CLE_SECOND_FACTEUR: AUTRE })).toBeNull();
    expect(secretLisible(SECRET, {})).toBe(SECRET);
  });

  it('arrête la production sans clé, et laisse le développement sans clé', () => {
    const arreter = { code: 0 };
    verifierDemarrage(
      { RUNAX_ENVIRONNEMENT: 'production' },
      (code) => {
        arreter.code = code;
      },
      { error() {}, warn() {} },
    );
    expect(arreter.code).toBe(1);
    const local = { code: 0 };
    verifierDemarrage(
      {},
      (code) => {
        local.code = code;
      },
      { error() {}, warn() {} },
    );
    expect(local.code).toBe(0);
  });
});
