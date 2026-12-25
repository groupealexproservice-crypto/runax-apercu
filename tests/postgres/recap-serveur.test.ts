import { suiteRecapServeur } from '../partages/recap-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteRecapServeur(stockagePostgresDeTest));
