import { suiteTendanceRecuperation } from '../partages/tendance-recuperation';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteTendanceRecuperation(stockagePostgresDeTest));
