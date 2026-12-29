import { suiteAccordOrphelinParite } from '../partages/accord-orphelin-parite';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteAccordOrphelinParite(stockagePostgresDeTest));
