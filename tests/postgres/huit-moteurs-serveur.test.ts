import { suiteHuitMoteursServeur } from '../partages/huit-moteurs-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suiteHuitMoteursServeur(stockagePostgresDeTest));
