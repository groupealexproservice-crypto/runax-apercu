import { suiteComparateurLab } from '../partages/lab-comparer-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteComparateurLab(stockagePostgresDeTest));
