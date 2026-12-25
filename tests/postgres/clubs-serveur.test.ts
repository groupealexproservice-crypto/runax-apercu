import { suiteClubsServeur } from '../partages/clubs-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteClubsServeur(stockagePostgresDeTest));
