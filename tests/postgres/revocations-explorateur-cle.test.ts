/** Explorateur du journal des révocations avec changement de clé, sur PostgreSQL. */
import { suiteExplorateur } from '../partages/revocations-relecture';
import { decrireSiPostgres, stockagePostgresExplore } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteExplorateur(stockagePostgresExplore, 40, true));
