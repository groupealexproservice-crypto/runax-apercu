import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { autoriser, empreinteCle } from '@/lib/serveur/limitation';
import { suiteLimitation } from '../partages/limitation';
import { stockageJsonDeTest } from '../partages/stockages';

suiteLimitation(stockageJsonDeTest);

describe('limitation des tentatives : ce qui atteint le stockage', () => {
  it('seule l’empreinte SHA-256 de la clé est transmise, jamais l’adresse IP ni le courriel', async () => {
    const recues: { cle: string; maximum: number; depuis: Date; instant: Date }[] = [];
    const depots = {
      limitation: {
        async compter(cle: string, maximum: number, depuis: Date, instant: Date) {
          recues.push({ cle, maximum, depuis, instant });
          return true;
        },
        async purgerAvant() {
          return 0;
        },
      },
    } as unknown as Depots;
    const stockage: Stockage = {
      type: 'json',
      lire: (action) => action(depots),
      transaction: (action) => action(depots),
      fermer: async () => undefined,
    };
    const maintenant = new Date('2026-12-14T12:00:00Z');
    expect(await autoriser('connexion-ip:203.0.113.7', 5, 60_000, { stockage, maintenant })).toBe(true);
    expect(await autoriser('connexion-courriel:test-a@example.test', 5, 60_000, { stockage, maintenant })).toBe(true);
    expect(recues.map((r) => r.cle)).toEqual([
      createHash('sha256').update('connexion-ip:203.0.113.7', 'utf8').digest('hex'),
      createHash('sha256').update('connexion-courriel:test-a@example.test', 'utf8').digest('hex'),
    ]);
    expect(empreinteCle('connexion-ip:203.0.113.7')).toBe(recues[0]?.cle);
    for (const r of recues) {
      expect(r.cle).toMatch(/^[0-9a-f]{64}$/);
      expect(r.cle).not.toContain('203.0.113');
      expect(r.cle).not.toContain('example.test');
      expect(r.maximum).toBe(5);
      expect(r.instant).toEqual(maintenant);
      expect(r.depuis).toEqual(new Date(maintenant.getTime() - 60_000));
    }
  });
});
