import { suiteRechiffrement } from '../partages/rechiffrement';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteRechiffrement(stockagePostgresDeTest));
