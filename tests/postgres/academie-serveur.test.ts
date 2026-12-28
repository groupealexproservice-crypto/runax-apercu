import { suiteAcademie } from '../partages/academie-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteAcademie(stockagePostgresDeTest));
