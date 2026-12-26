import { suitePerformanceLabServeur } from '../partages/performance-lab-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suitePerformanceLabServeur(stockagePostgresDeTest));
