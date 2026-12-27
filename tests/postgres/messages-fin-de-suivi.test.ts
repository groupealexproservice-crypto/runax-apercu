import { suiteMessagesFinDeSuivi } from '../partages/messages-fin-de-suivi';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteMessagesFinDeSuivi(stockagePostgresDeTest, true));
