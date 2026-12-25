import { suitePartenairesServeur } from '../partages/partenaires-serveur';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suitePartenairesServeur(stockagePostgresDeTest));
