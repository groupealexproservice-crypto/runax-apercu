import { suiteConcoursServeur } from '../partages/concours-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteConcoursServeur(stockagePostgresDeTest));
