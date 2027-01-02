import { describe, expect, it } from 'vitest';
import { codeSecondFacteurValide, estReponseConnexion, ROUTES_MOBILE } from '../src/api/contrat';

describe('contrat mobile demandé', () => {
  it('place les lectures sous /api/mobile/v1, distinctes de l’API cookie actuelle', () => {
    expect(ROUTES_MOBILE.connexion).toBe('/api/mobile/v1/connexion');
    expect(ROUTES_MOBILE.journal).toBe('/api/mobile/v1/journal');
    expect(ROUTES_MOBILE.santePublique).toBe('/api/sante');
  });

  it('accepte une session ou un défi TOTP, et refuse une forme incomplète', () => {
    expect(
      estReponseConnexion({
        etape: 'session',
        jetonAcces: 'a',
        jetonRafraichissement: 'b',
        expireLe: '2027-01-03T00:00:00.000Z',
      }),
    ).toBe(true);
    expect(
      estReponseConnexion({ etape: 'second-facteur', defi: 'defi-fictif', expireLe: '2027-01-02T00:05:00.000Z' }),
    ).toBe(true);
    expect(estReponseConnexion({ etape: 'session', jetonAcces: 'a' })).toBe(false);
  });

  it('accepte un code TOTP à 6 chiffres ou un code de secours, rien d’autre', () => {
    expect(codeSecondFacteurValide('123456')).toBe(true);
    expect(codeSecondFacteurValide('abcd-efgh-ijkl-mnop')).toBe(true);
    expect(codeSecondFacteurValide('12 34')).toBe(false);
  });
});
