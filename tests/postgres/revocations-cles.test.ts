import { suiteChangementDeCle } from '../partages/revocations-cles';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteChangementDeCle(stockagePostgresDeTest));
