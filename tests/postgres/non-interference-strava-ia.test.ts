import { suiteNonInterferenceStravaIa } from '../partages/non-interference-strava-ia';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteNonInterferenceStravaIa(stockagePostgresDeTest));
