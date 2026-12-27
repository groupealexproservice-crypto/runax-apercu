import { suiteSci01ServicesStockes } from '../partages/sci01-services-stockes';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteSci01ServicesStockes(stockagePostgresDeTest, true));
