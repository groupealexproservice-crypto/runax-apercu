/**
 * Santé du serveur (lib/serveur/sante.ts), jouée sur chaque adaptateur de stockage : fichier JSON dans tests/unit,
 * PostgreSQL dans tests/postgres. Un stockage qui répond donne « ok », sans ligne de journal ni écriture.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { etatDuStockage } from '@/lib/serveur/sante';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

export function suiteSante(fabrique: FabriqueStockage): void {
  describe('santé du serveur', () => {
    let courant: StockageDeTest | null = null;

    afterEach(async () => {
      await courant?.fermer();
      courant = null;
    });

    it('un stockage qui répond donne « ok », sans ligne de journal et sans rien modifier', async () => {
      courant = await fabrique();
      const { stockage } = courant;
      await insererUsagers(stockage, usagerDeTest('sante'));
      const lignes: string[] = [];

      const etat = await etatDuStockage({ stockage, journal: { error: (ligne: string) => lignes.push(ligne) } });

      expect(etat).toBe('ok');
      expect(lignes).toEqual([]);
      expect(await stockage.lire((d) => d.usagers.parId('sante'))).toMatchObject({ pseudo: 'test-sante' });
    });
  });
}
