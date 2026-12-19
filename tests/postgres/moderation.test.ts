import { suiteModeration } from '../partages/moderation';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteModeration(stockagePostgresDeTest));
