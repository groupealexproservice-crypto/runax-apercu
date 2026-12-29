import { suitePariteSignauxServices } from '../partages/parite-signaux-services';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suitePariteSignauxServices(stockagePostgresDeTest));
