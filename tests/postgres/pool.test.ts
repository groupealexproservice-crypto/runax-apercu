import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import pg from 'pg';
import { expect, it, vi } from 'vitest';
import { creerPoolPostgres } from '@/lib/serveur/depots/postgres';
import { decrireSiPostgres, URL_TEST } from './aide';

decrireSiPostgres('pool de connexions de l’instance', () => {
  it('survit à la coupure d’une connexion inactive et en rouvre une', async () => {
    const nomApplication = `runax-essai-${randomBytes(4).toString('hex')}`;
    const journal = { error: vi.fn() };
    const pool = creerPoolPostgres(URL_TEST ?? '', { nomApplication, journal });
    const admin = new pg.Client({ connectionString: URL_TEST ?? undefined });
    await admin.connect();
    try {
      await pool.query('SELECT 1'); // la connexion retourne au pool, inactive
      const erreur = once(pool, 'error');
      const coupees = await admin.query(
        'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name = $1',
        [nomApplication],
      );
      expect(coupees.rowCount).toBe(1);
      await erreur; // sans écouteur dans creerPoolPostgres, cet événement arrêterait le processus
      expect(String(journal.error.mock.calls[0]?.[0])).toMatch(/^\[postgres\] Connexion inactive perdue/);
      const reprise = await pool.query<{ ok: number }>('SELECT 1 AS ok');
      expect(reprise.rows[0]?.ok).toBe(1);
    } finally {
      await admin.end();
      await pool.end();
    }
  });
});
