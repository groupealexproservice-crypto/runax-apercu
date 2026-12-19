import { suiteConformite } from '../partages/conformite';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteConformite(stockagePostgresDeTest));
