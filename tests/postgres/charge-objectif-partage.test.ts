import { suiteChargeObjectifPartage } from '../partages/charge-objectif-partage';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteChargeObjectifPartage(stockagePostgresDeTest));
