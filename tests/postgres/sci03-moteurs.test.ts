import { suiteSci03Moteurs } from '../partages/sci03-moteurs';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('SCI-03 : huit moteurs lus par les services, PostgreSQL', () =>
  suiteSci03Moteurs(stockagePostgresDeTest),
);
