import { suiteAvisIncident } from '../partages/avis-incident';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteAvisIncident(stockagePostgresDeTest));
