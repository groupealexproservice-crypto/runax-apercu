import { suiteChargeJournalResume } from '../partages/charge-journal-resume';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteChargeJournalResume(stockagePostgresDeTest));
