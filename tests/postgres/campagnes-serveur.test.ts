import { suiteCampagnesServeur } from '../partages/campagnes-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteCampagnesServeur(stockagePostgresDeTest));
