import { suiteLabServeur } from '../partages/lab-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteLabServeur(stockagePostgresDeTest));
