/** Preuve des retraits lue par la vraie commande, sur une base réellement sauvegardée puis restaurée. */
import {
  creerPoolPostgres,
  creerStockagePostgres,
  creerStockagePostgresPourReprise,
} from '@/lib/serveur/depots/postgres';
import { suitePreuveReprise } from '../partages/revocations-reprise';
import { decrireSiPostgres } from './aide';
import { Atelier, lancerScript } from './sec2-aide-reprise';

decrireSiPostgres('PostgreSQL', () =>
  suitePreuveReprise(async () => {
    const atelier = new Atelier();
    const base = await atelier.baseEnService();
    const pools = [creerPoolPostgres(base.url)];
    return {
      service: creerStockagePostgres(pools[0]!),
      async copier() {
        const copie = await atelier.copieDe(base);
        const pool = creerPoolPostgres(copie.url);
        pools.push(pool);
        return {
          lancer: (args, env) =>
            lancerScript(
              [
                '--import',
                './scripts/chargeur-ts.mjs',
                'scripts/sauvegarde.ts',
                'fermer-acces',
                '--base',
                copie.nom,
              ].concat(args),
              { ...env, RUNAX_RESTAURATION_DATABASE_URL: copie.url },
            ),
          lire: (action) => creerStockagePostgresPourReprise(pool).lire(action),
        };
      },
      async fermer() {
        for (const pool of pools) await pool.end();
        await atelier.fermer();
      },
    };
  }),
);
