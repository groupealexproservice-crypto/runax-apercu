import { suiteParitePredictionServices } from '../partages/parite-prediction-services';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteParitePredictionServices(stockagePostgresDeTest));
