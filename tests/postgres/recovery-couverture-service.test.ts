import { suiteRecoveryCouverture } from '../partages/recovery-couverture';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('Couverture Recovery : PostgreSQL', () => suiteRecoveryCouverture(stockagePostgresDeTest));
