import { suitePlansEnregistres } from '../partages/plans-enregistres';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suitePlansEnregistres(stockagePostgresDeTest));
