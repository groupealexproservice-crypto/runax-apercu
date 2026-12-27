import { suiteEquipement } from '../partages/equipement';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suiteEquipement(stockagePostgresDeTest));
