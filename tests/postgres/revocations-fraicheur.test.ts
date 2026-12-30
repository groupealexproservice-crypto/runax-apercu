import { creerPoolPostgres, creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { suiteFraicheur } from '../partages/revocations-fraicheur';
import { creerSchemaDeTest, decrireSiPostgres } from './aide';

decrireSiPostgres('PostgreSQL', () =>
  suiteFraicheur(async () => {
    const schema = await creerSchemaDeTest();
    const url = new URL(schema.url);
    url.searchParams.set('options', `-c search_path=${schema.schema}`);
    const stockage = creerStockagePostgres(creerPoolPostgres(url.href, { journal: { error: () => undefined } }));
    return {
      stockage,
      acces: { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: url.href },
      fermer: async () => {
        await stockage.fermer();
        await schema.fermer();
      },
    };
  }),
);
