/** Explorateur du journal des révocations avec changement de clé, sur PostgreSQL. */
import { suiteExplorateur } from '../partages/revocations-relecture';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteExplorateur(stockagePostgresDeTest, 40, true));
