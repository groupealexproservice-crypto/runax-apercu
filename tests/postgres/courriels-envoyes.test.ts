import { vi } from 'vitest';
import { suiteCourrielsEnvoyes } from '../partages/courriels-envoyes';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

// Avant tout import : lib/config.ts lit ces variables une seule fois.
vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://runax.example');
  vi.stubEnv('RUNAX_LANGUES', 'fr,en');
});

decrireSiPostgres('PostgreSQL', () => suiteCourrielsEnvoyes(stockagePostgresDeTest));
