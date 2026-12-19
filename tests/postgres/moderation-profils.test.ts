import { suiteModerationProfils } from '../partages/moderation-profils';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteModerationProfils(stockagePostgresDeTest));
