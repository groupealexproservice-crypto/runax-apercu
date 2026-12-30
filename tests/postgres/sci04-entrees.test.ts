import { suiteSci04Entrees } from '../partages/sci04-entrees';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('SCI-04 : ce que les services donnent aux moteurs, PostgreSQL', () =>
  suiteSci04Entrees(stockagePostgresDeTest),
);
