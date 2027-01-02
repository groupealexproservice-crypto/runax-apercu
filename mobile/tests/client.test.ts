import { describe, expect, it } from 'vitest';
import { creerClient, ErreurApi } from '../src/api/client';
import { coffreMemoire } from '../src/auth/coffre';

function json(statut: number, corps: unknown): Response {
  return new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } });
}

describe('client API mobile', () => {
  it('sonde l’API publique existante /api/sante', async () => {
    const client = creerClient({
      baseUrl: 'https://exemple.test',
      coffre: coffreMemoire(),
      fetchFn: async (url) => {
        expect(String(url)).toBe('https://exemple.test/api/sante');
        return json(200, { etat: 'ok' });
      },
    });
    await expect(client.sonderSante()).resolves.toEqual({ etat: 'ok' });
  });

  it('traite un 404 sur /api/mobile/v1 comme un contrat manquant, sans inventer de séance', async () => {
    const client = creerClient({
      baseUrl: 'https://exemple.test',
      coffre: coffreMemoire(),
      fetchFn: async () => json(404, { erreur: 'introuvable' }),
    });
    await expect(client.sonderContratMobile()).resolves.toBe('absent');
    await expect(client.connecter('athlete@example.test', 'mot-de-passe-fictif')).rejects.toMatchObject({
      causeEchec: 'contrat-manquant',
    });
  });

  it('enregistre les jetons dans le coffre après le mot de passe, puis exige le TOTP si le serveur le demande', async () => {
    const coffre = coffreMemoire();
    const vus: string[] = [];
    const client = creerClient({
      baseUrl: 'https://exemple.test',
      coffre,
      fetchFn: async (url, init) => {
        vus.push(`${init?.method ?? 'GET'} ${String(url)}`);
        if (String(url).endsWith('/connexion')) {
          return json(200, { etape: 'second-facteur', defi: 'defi-fictif', expireLe: '2027-01-02T00:05:00.000Z' });
        }
        if (String(url).endsWith('/second-facteur')) {
          return json(200, {
            jetonAcces: 'acces-fictif',
            jetonRafraichissement: 'rafraichir-fictif',
            expireLe: '2027-02-01T00:00:00.000Z',
          });
        }
        return json(500, {});
      },
    });
    const premiere = await client.connecter('athlete@example.test', 'mot-de-passe-fictif');
    expect(premiere.etape).toBe('second-facteur');
    expect(await coffre.lire()).toBeNull();
    await client.confirmerSecondFacteur('defi-fictif', '123456');
    expect(await coffre.lire()).toMatchObject({ jetonAcces: 'acces-fictif' });
    expect(vus.some((v) => v.includes('mot-de-passe'))).toBe(false);
  });

  it('envoie le jeton d’accès en Bearer pour lire le journal, et rend une liste vide honnête', async () => {
    const coffre = coffreMemoire({
      jetonAcces: 'acces-fictif',
      jetonRafraichissement: 'rafraichir-fictif',
      expireLe: '2027-02-01T00:00:00.000Z',
    });
    const client = creerClient({
      baseUrl: 'https://exemple.test',
      coffre,
      maintenant: () => new Date('2027-01-02T00:00:00.000Z'),
      fetchFn: async (_url, init) => {
        const headers = init?.headers as Record<string, string>;
        expect(headers.Authorization).toBe('Bearer acces-fictif');
        return json(200, { sorties: [] });
      },
    });
    await expect(client.lireJournal()).resolves.toEqual({ sorties: [] });
  });

  it('classe une panne réseau comme hors ligne', async () => {
    const client = creerClient({
      baseUrl: 'https://exemple.test',
      coffre: coffreMemoire(),
      fetchFn: async () => {
        throw new Error('network');
      },
    });
    await expect(client.sonderSante()).rejects.toBeInstanceOf(ErreurApi);
    await expect(client.sonderSante()).rejects.toMatchObject({ causeEchec: 'hors-ligne' });
  });
});
