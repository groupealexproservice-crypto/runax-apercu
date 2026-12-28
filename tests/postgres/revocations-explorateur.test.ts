/** Explorateur du journal des révocations sur PostgreSQL. À part : il occupe un processus pendant que les autres avancent. */
import { suiteExplorateur } from '../partages/revocations-relecture';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteExplorateur(stockagePostgresDeTest, 40));
