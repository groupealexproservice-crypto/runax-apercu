import { suiteReportsMvp02Prive } from '../partages/reports-mvp02-prive';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteReportsMvp02Prive(stockagePostgresDeTest));
