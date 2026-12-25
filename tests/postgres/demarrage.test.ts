import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { chiffrer, lireClesDonnees } from '@/lib/serveur/coffre';
import { etatBasePostgres, verifierBaseAuDemarrage } from '@/lib/serveur/demarrage';
import { creerStockagePostgres, VERSION_SCHEMA } from '@/lib/serveur/depots/postgres';
import { usagerDeTest } from '../partages/stockages';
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

  it('arrête le serveur quand une clé manque pour lire ce que la base garde chiffré', async () => {
    const base = await creerSchemaDeTest();
    try {
      const cle = (octet: number) => Buffer.alloc(32, octet).toString('base64');
      const cles = lireClesDonnees({ RUNAX_CLE_DONNEES: cle(1) });
      const usager = usagerDeTest('ana');
      const secret = chiffrer('GEZDGNBVGY3TQOJQ', 'usagers:ana', cles);
      await creerStockagePostgres(base.pool).transaction((d) =>
        d.usagers.inserer({ ...usager, secondFacteurSecret: secret, secondFacteurCodes: '[]' }),
      );
      const demarrer = async (env: Record<string, string>) => {
        const arreter = vi.fn();
        const journal = { error: vi.fn(), warn: vi.fn() };
        const base_ = { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: urlSurSchema(base.schema) };
        await verifierBaseAuDemarrage({ ...base_, ...env }, arreter, journal);
        return { arrete: arreter.mock.calls.length > 0, message: String(journal.error.mock.calls[0]?.[0] ?? '') };
      };
      const refus = await demarrer({ RUNAX_CLE_DONNEES: cle(2) });
      expect(refus.arrete).toBe(true);
      expect(refus.message).toContain(cles.courante.id);
      expect(refus.message).toContain('RUNAX_CLE_DONNEES_ANCIENNES');
      const avecAncienne = { RUNAX_CLE_DONNEES: cle(2), RUNAX_CLE_DONNEES_ANCIENNES: cle(1) };
      expect(await demarrer(avecAncienne)).toEqual({ arrete: false, message: '' });
      expect((await demarrer({ RUNAX_CLE_DONNEES: cle(1) })).arrete).toBe(false);
      // Un secret d'avant le coffre n'a pas de clé : il n'empêche pas de démarrer.
      await base.pool.query("UPDATE usagers SET second_facteur_secret = 'GEZDGNBVGY3TQOJQ'");
      expect((await demarrer({ RUNAX_CLE_DONNEES: cle(2) })).arrete).toBe(false);
    } finally {
      await base.fermer();
    }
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
