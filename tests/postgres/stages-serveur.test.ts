import { suiteStages } from '../partages/stages-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteStages(stockagePostgresDeTest));
