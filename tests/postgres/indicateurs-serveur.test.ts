import { suiteIndicateursServeur } from '../partages/indicateurs-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteIndicateursServeur(stockagePostgresDeTest));
