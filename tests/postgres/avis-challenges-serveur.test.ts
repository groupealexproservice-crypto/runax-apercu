import { suiteAvisDesChallenges } from '../partages/avis-challenges-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteAvisDesChallenges(stockagePostgresDeTest));
