import { suiteConnecteursServeur } from '../partages/connecteurs-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteConnecteursServeur(stockagePostgresDeTest));
