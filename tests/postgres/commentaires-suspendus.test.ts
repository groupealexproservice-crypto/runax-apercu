import { suiteCommentairesSuspendus } from '../partages/commentaires-suspendus';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteCommentairesSuspendus(stockagePostgresDeTest));
