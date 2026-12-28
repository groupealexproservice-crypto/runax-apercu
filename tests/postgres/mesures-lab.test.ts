import { suiteMesuresLab } from '../partages/mesures-lab';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteMesuresLab(stockagePostgresDeTest));
