import { suiteEnsembleCoach } from '../partages/ensemble-coach';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteEnsembleCoach(stockagePostgresDeTest));
