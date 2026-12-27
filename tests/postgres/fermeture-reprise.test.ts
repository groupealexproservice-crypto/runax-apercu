import { suiteFermetureReprise } from '../partages/fermeture-reprise';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suiteFermetureReprise(stockagePostgresDeTest));
