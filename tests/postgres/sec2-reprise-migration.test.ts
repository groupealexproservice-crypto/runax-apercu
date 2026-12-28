/**
 * Contre-lecture de SEC-P0-B : une copie plus ancienne que le code se met à niveau sans sortir de sa quarantaine, et une
 * copie dont l'intégrité n'est pas prouvée ne se migre pas.
 */
import { copyFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { etatReprisePostgres, marquerReprisePostgres } from '@/lib/serveur/sauvegarde/quarantaine-postgres';
import { appliquerMigrations, DOSSIER_MIGRATIONS } from '../../scripts/db-migrer.mjs';
import { decrireSiPostgres } from './aide';
import {
  administrer,
  Atelier,
  avecClient,
  lancerScript,
  reprise,
  type BaseJetable,
  type Resultat,
} from './sec2-aide-reprise';

const SHA = 'c'.repeat(64);

decrireSiPostgres('SEC-P0-B, contre-lecture : migrer une copie restaurée', () => {
  const atelier = new Atelier();
  afterEach(() => atelier.fermer());

  /** Une copie telle que la restauration la laisse, au schéma de la première migration. */
  async function ancienneCopie(): Promise<BaseJetable> {
    const base = await atelier.baseVierge();
    const dossier = await atelier.dossier();
    const premiere = '0001_schema_initial.sql';
    await copyFile(path.join(DOSSIER_MIGRATIONS, premiere), path.join(dossier, premiere));
    await avecClient(base.url, async (client) => {
      await marquerReprisePostgres(client, base.nom, 'restauration', SHA);
      await appliquerMigrations(client, { dossier });
      await marquerReprisePostgres(client, base.nom, 'integrite', SHA);
    });
    return base;
  }

  const migrer = (base: BaseJetable, env: Record<string, string>): Resultat =>
    lancerScript(['scripts/db-migrer.mjs'], { RUNAX_DATABASE_URL: base.url, ...env });

  const lire = (base: BaseJetable) =>
    avecClient(base.url, async (client) => ({
      etat: await etatReprisePostgres(client),
      migrations: (await client.query('SELECT 1 FROM schema_migrations')).rowCount,
    }));

  it('en production, la copie se migre sans nouvelle sauvegarde et reste en quarantaine', async () => {
    const copie = await ancienneCopie();
    // Les étapes suivantes lisent des tables que cette copie n'a pas encore : elles renvoient à celle-ci.
    expect(reprise(copie.url, 'fermer-acces', '--base', copie.nom)).toMatchObject({
      code: 1,
      sortie: expect.stringContaining('npm run db:migrer'),
    });
    const sauvegardes = await atelier.dossier();
    const resultat = migrer(copie, {
      RUNAX_ENVIRONNEMENT: 'production',
      RUNAX_SAUVEGARDE_CLE: atelier.cle.toString('base64'),
      RUNAX_SAUVEGARDE_DOSSIER: sauvegardes,
    });
    expect(resultat).toMatchObject({ code: 0, sortie: expect.stringContaining('Copie restaurée en quarantaine') });
    const depot = (await readdir(DOSSIER_MIGRATIONS)).filter((f) => /^\d{4}_.*\.sql$/.test(f));
    expect(await lire(copie)).toEqual({ etat: { etape: 'integrite', sha256: SHA }, migrations: depot.length });
    expect(await readdir(sauvegardes)).toEqual([]);
    expect(reprise(copie.url, 'fermer-acces', '--base', copie.nom).code).toBe(0);
  }, 60_000);

  it.each(['production', 'essai'])(
    'en %s, une copie qui a perdu une marque ne se migre pas',
    async (environnement) => {
      const copie = await ancienneCopie();
      await administrer(`COMMENT ON DATABASE ${copie.nom} IS NULL`);
      const resultat = migrer(copie, { RUNAX_ENVIRONNEMENT: environnement });
      expect(resultat).toMatchObject({ code: 1, sortie: expect.stringContaining('incomplète ou altérée') });
      expect(await lire(copie)).toEqual({ etat: { etape: 'inconnue' }, migrations: 1 });
    },
    60_000,
  );
});
