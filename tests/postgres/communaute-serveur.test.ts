import { suiteCommunauteServeur } from '../partages/communaute-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteCommunauteServeur(stockagePostgresDeTest));
