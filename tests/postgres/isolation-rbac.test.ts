import { suiteIsolationRbac } from '../partages/isolation-rbac';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteIsolationRbac(stockagePostgresDeTest));
