import { suiteDroitsEcosysteme } from '../partages/droits-ecosysteme-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteDroitsEcosysteme(stockagePostgresDeTest));
