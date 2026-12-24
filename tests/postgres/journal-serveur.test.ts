import { suiteJournalServeur } from '../partages/journal-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteJournalServeur(stockagePostgresDeTest));
