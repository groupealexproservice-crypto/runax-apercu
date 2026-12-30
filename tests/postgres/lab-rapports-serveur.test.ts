import { suiteRapportsLab } from '../partages/lab-rapports-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteRapportsLab(stockagePostgresDeTest));
