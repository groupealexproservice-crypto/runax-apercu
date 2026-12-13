import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { etatBasePostgres, verifierBaseAuDemarrage } from '@/lib/serveur/demarrage';
import { VERSION_SCHEMA } from '@/lib/serveur/depots/postgres';
import { creerSchemaDeTest, decrireSiPostgres, URL_TEST, type SchemaDeTest } from './aide';

/**
 * Chaîne de connexion de la base de test, limitée à un schéma (paramètre options de PostgreSQL). Ajout textuel :
 * une adresse de socket local (postgresql://utilisateur@/base?host=/var/run/postgresql) n'est pas une URL valide
 * pour le constructeur URL, mais pg la lit.
 */
function urlSurSchema(schema: string): string {
  const url = URL_TEST ?? '';
  return `${url}${url.includes('?') ? '&' : '?'}options=${encodeURIComponent(`-c search_path=${schema}`)}`;
}

async function etatDe(base: SchemaDeTest): Promise<string | null> {
  const client = await base.pool.connect();
  try {
    return await etatBasePostgres(client);
  } finally {
    client.release();
  }
}

decrireSiPostgres('contrôle de la base au démarrage', () => {
  let vide: SchemaDeTest;
  let migree: SchemaDeTest;

  beforeAll(async () => {
    vide = await creerSchemaDeTest({ migrer: false });
    migree = await creerSchemaDeTest();
  });

  afterAll(async () => {
    await Promise.all([vide?.fermer(), migree?.fermer()]);
  });

  it('refuse une base sans aucune migration', async () => {
    expect(await etatDe(vide)).toMatch(/aucune migration appliquée/);
  });

  it('accepte une base migrée à la version du code', async () => {
    expect(await etatDe(migree)).toBeNull();
  });

  it('refuse une base en retard sur le code', async () => {
    const base = await creerSchemaDeTest();
    try {
      await base.pool.query('DELETE FROM schema_migrations');
      expect(await etatDe(base)).toMatch(new RegExp(`version aucune, ${VERSION_SCHEMA} attendue`));
    } finally {
      await base.fermer();
    }
  });

  it('refuse une base plus récente que le code', async () => {
    const base = await creerSchemaDeTest();
    try {
      await base.pool.query(
        "INSERT INTO schema_migrations (version, nom, somme_controle) VALUES ('9999', '9999_essai.sql', 'essai')",
      );
      expect(await etatDe(base)).toMatch(/9999, plus récent que ce code/);
    } finally {
      await base.fermer();
    }
  });

  it('laisse démarrer le serveur sur une base migrée', async () => {
    const arreter = vi.fn();
    const journal = { error: vi.fn(), warn: vi.fn() };
    const env = { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: urlSurSchema(migree.schema) };
    await verifierBaseAuDemarrage(env, arreter, journal);
    expect(journal.error).not.toHaveBeenCalled();
    expect(arreter).not.toHaveBeenCalled();
  });

  it('arrête le serveur sur une base sans migration', async () => {
    const arreter = vi.fn();
    const journal = { error: vi.fn(), warn: vi.fn() };
    const env = { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: urlSurSchema(vide.schema) };
    await verifierBaseAuDemarrage(env, arreter, journal);
    expect(arreter).toHaveBeenCalledWith(1);
    expect(String(journal.error.mock.calls[0]?.[0])).toMatch(/Base PostgreSQL refusée : aucune migration appliquée/);
  });
});
