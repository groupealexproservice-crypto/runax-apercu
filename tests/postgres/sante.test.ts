import { describe, expect, it } from 'vitest';
import { etatDuStockage } from '@/lib/serveur/sante';
import { suiteSante } from '../partages/sante';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => {
  suiteSante(stockagePostgresDeTest);

  describe('santé du serveur : base fermée', () => {
    it('une base qui ne répond plus donne « indisponible », sans message du pilote dans le journal', async () => {
      const { stockage, fermer } = await stockagePostgresDeTest();
      await fermer();
      const lignes: string[] = [];

      const etat = await etatDuStockage({ stockage, journal: { error: (ligne: string) => lignes.push(ligne) } });

      expect(etat).toBe('indisponible');
      expect(lignes).toEqual(['runax:sante stockage=postgres indisponible : Error']);
    });
  });
});
