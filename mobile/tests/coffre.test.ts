import { describe, expect, it } from 'vitest';
import { coffreMemoire, coffreSecret, jetonExpire, type MagasinSecret } from '../src/auth/coffre';

const jetons = {
  jetonAcces: 'acces-fictif',
  jetonRafraichissement: 'rafraichir-fictif',
  expireLe: '2027-01-02T12:00:00.000Z',
};

function magasinMemoire(): MagasinSecret {
  const data = new Map<string, string>();
  return {
    async getItemAsync(cle) {
      return data.get(cle) ?? null;
    },
    async setItemAsync(cle, valeur) {
      data.set(cle, valeur);
    },
    async deleteItemAsync(cle) {
      data.delete(cle);
    },
  };
}

describe('coffre de jetons', () => {
  it('écrit, lit et efface sans laisser de copie', async () => {
    const coffre = coffreMemoire();
    await coffre.ecrire(jetons);
    expect(await coffre.lire()).toEqual(jetons);
    await coffre.effacer();
    expect(await coffre.lire()).toBeNull();
  });

  it('passe par le magasin secret, jamais par un stockage en clair exposé', async () => {
    const magasin = magasinMemoire();
    const coffre = coffreSecret(magasin);
    await coffre.ecrire(jetons);
    expect(await magasin.getItemAsync('runax.mobile.jetons')).toContain('acces-fictif');
    expect(await coffre.lire()).toEqual(jetons);
    await magasin.setItemAsync('runax.mobile.jetons', '{pas-du-json');
    expect(await coffre.lire()).toBeNull();
  });

  it('considère un jeton expiré ou mal daté comme inutilisable', () => {
    expect(jetonExpire(jetons, new Date('2027-01-02T11:59:00.000Z'))).toBe(false);
    expect(jetonExpire(jetons, new Date('2027-01-02T12:00:00.000Z'))).toBe(true);
    expect(jetonExpire({ ...jetons, expireLe: 'pas-une-date' }, new Date())).toBe(true);
  });
});
