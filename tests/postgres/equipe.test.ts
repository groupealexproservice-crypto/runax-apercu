import { suiteEquipe } from '../partages/equipe';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteEquipe(stockagePostgresDeTest));
