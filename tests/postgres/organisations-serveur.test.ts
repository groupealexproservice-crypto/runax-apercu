import { suiteOrganisations } from '../partages/organisations-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteOrganisations(stockagePostgresDeTest));
