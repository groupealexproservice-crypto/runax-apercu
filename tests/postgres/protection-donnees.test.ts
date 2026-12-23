import { suiteProtectionDonnees } from '../partages/protection-donnees';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteProtectionDonnees(stockagePostgresDeTest));
