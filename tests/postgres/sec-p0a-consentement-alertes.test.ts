import { suiteSecP0aConsentementAlertes } from '../partages/sec-p0a-consentement-alertes';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteSecP0aConsentementAlertes(stockagePostgresDeTest));
