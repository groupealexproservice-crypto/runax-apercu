import { suiteNutritionCompte } from '../partages/nutrition-compte-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteNutritionCompte(stockagePostgresDeTest));
