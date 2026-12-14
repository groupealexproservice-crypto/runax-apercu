/**
 * Limitation des tentatives, jouée sur chaque adaptateur : en mémoire avec le fichier JSON (tests/unit), dans la base
 * avec PostgreSQL (tests/postgres, qui ajoute deux instances sur la même base et des tentatives simultanées).
 *
 * - Un nombre maximal de tentatives par clé dans une fenêtre glissante ; une tentative refusée n'est pas comptée.
 * - La fenêtre ne dépasse pas une heure : la purge planifiée efface les tentatives plus anciennes.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Stockage } from '@/lib/serveur/depots';
import { autoriser, FENETRE_MAX_MS } from '@/lib/serveur/limitation';
import { purgerDonneesExpirees } from '@/lib/serveur/taches';
import type { FabriqueStockage, StockageDeTest } from './stockages';

const DEBUT = Date.parse('2026-12-14T12:00:00.000Z');
const SECONDE = 1000;
const MINUTE = 60 * SECONDE;

export function suiteLimitation(fabrique: FabriqueStockage): void {
  describe('limitation des tentatives', () => {
    let base: StockageDeTest;
    let stockage: Stockage;

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
    });

    afterEach(async () => {
      await base.fermer();
    });

    /** Une tentative sur `cle`, `ms` millisecondes après DEBUT. */
    const essai = (cle: string, ms: number, maximum: number, fenetreMs = SECONDE) =>
      autoriser(cle, maximum, fenetreMs, { stockage, maintenant: new Date(DEBUT + ms) });

    it('permet le nombre maximal de tentatives dans la fenêtre, puis refuse', async () => {
      expect(await essai('connexion-ip:203.0.113.7', 0, 2)).toBe(true);
      expect(await essai('connexion-ip:203.0.113.7', 10, 2)).toBe(true);
      expect(await essai('connexion-ip:203.0.113.7', 20, 2)).toBe(false);
    });

    it('rouvre quand la plus ancienne tentative sort de la fenêtre glissante', async () => {
      expect(await essai('lien-courriel:a@example.test', 0, 1)).toBe(true);
      expect(await essai('lien-courriel:a@example.test', SECONDE - 1, 1)).toBe(false);
      // Une fenêtre pile après elle, la première tentative ne compte plus.
      expect(await essai('lien-courriel:a@example.test', SECONDE, 1)).toBe(true);
    });

    it('une tentative refusée n’est pas comptée : elle ne prolonge pas le blocage', async () => {
      expect(await essai('signalement:membre', 0, 1)).toBe(true);
      expect(await essai('signalement:membre', 600, 1)).toBe(false);
      expect(await essai('signalement:membre', SECONDE, 1)).toBe(true);
    });

    it('compte chaque clé séparément', async () => {
      expect(await essai('connexion-courriel:a@example.test', 0, 1)).toBe(true);
      expect(await essai('connexion-courriel:b@example.test', 0, 1)).toBe(true);
      expect(await essai('connexion-courriel:a@example.test', 1, 1)).toBe(false);
    });

    it('refuse une fenêtre nulle ou plus longue qu’une heure, que la purge planifiée ne couvrirait pas', async () => {
      await expect(essai('inscription:203.0.113.7', 0, 1, 0)).rejects.toThrow(RangeError);
      await expect(essai('inscription:203.0.113.7', 0, 1, FENETRE_MAX_MS + 1)).rejects.toThrow(RangeError);
      expect(await essai('inscription:203.0.113.7', 0, 1, FENETRE_MAX_MS)).toBe(true);
    });

    it('la purge planifiée efface les tentatives de plus d’une heure, et garde les autres', async () => {
      expect(await essai('inscription:203.0.113.8', 0, 5, FENETRE_MAX_MS)).toBe(true);
      expect(await essai('inscription:203.0.113.8', 30 * MINUTE, 5, FENETRE_MAX_MS)).toBe(true);
      expect(await essai('commentaire:membre', 30 * MINUTE, 5, FENETRE_MAX_MS)).toBe(true);

      const apresUneHeure = new Date(DEBUT + FENETRE_MAX_MS + 1);
      expect((await purgerDonneesExpirees({ stockage, maintenant: apresUneHeure })).tentatives).toBe(1);
      // Une seconde purge au même instant n'a plus rien à retirer.
      expect((await purgerDonneesExpirees({ stockage, maintenant: apresUneHeure })).tentatives).toBe(0);

      // La tentative de la demi-heure compte toujours : avec un maximum de 2, une seule de plus passe.
      expect(await essai('inscription:203.0.113.8', FENETRE_MAX_MS + 2, 2, FENETRE_MAX_MS)).toBe(true);
      expect(await essai('inscription:203.0.113.8', FENETRE_MAX_MS + 3, 2, FENETRE_MAX_MS)).toBe(false);
    });
  });
}
