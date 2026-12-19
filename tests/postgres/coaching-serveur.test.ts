import { suiteCoachingServeur } from '../partages/coaching-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteCoachingServeur(stockagePostgresDeTest));
