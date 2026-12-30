/**
 * Sauvegardes chiffrées sur PostgreSQL (A3) : pg_dump dans un instantané partagé, restauration dans une base vierge,
 * vérification table par table, refus, et sauvegarde obligatoire avant migration en production.
 * Chaque test crée ses propres bases (nom en _test) sur le serveur de RUNAX_TEST_DATABASE_URL et les supprime.
 * Données fictives uniquement (scripts/donnees-fictives.ts).
 */
import { exporterDepuisPostgres } from '@/lib/serveur/migration/transfert';
import { calculerEmpreintes } from '@/lib/serveur/migration/empreinte';
import { retirerConsentement } from '@/lib/serveur/consentements';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { chmod, copyFile, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { supprimerCompte } from '@/lib/serveur/comptes';
import {
  creerPoolPostgres,
  creerStockagePostgres,
  creerStockagePostgresPourReprise,
} from '@/lib/serveur/depots/postgres';
import { migrerVersPostgres } from '@/lib/serveur/migration/transfert';
import { identifiantCle, type CleSauvegarde } from '@/lib/serveur/sauvegarde/chiffrement';
import { cheminSauvegarde, listerSauvegardes } from '@/lib/serveur/sauvegarde/manifeste';
import { empreintesBase, restaurerPostgres, sauvegarderPostgres } from '@/lib/serveur/sauvegarde/postgres';
import { ErreurSauvegarde } from '@/lib/serveur/sauvegarde/types';
import { appliquerMigrations, DOSSIER_MIGRATIONS } from '../../scripts/db-migrer.mjs';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';
import { decrireSiPostgres, URL_TEST } from './aide';

/** Migrations du dépôt, dans l'ordre : la sauvegarde doit toutes les nommer. */
async function migrationsDuDepot(): Promise<string[]> {
  return (await readdir(DOSSIER_MIGRATIONS)).filter((f) => /^\d{4}_[a-z0-9_]+\.sql$/.test(f)).sort();
}

function urlDeBase(url: string, nom: string): string {
  const morceaux = /^(postgres(?:ql)?:\/\/[^/]*\/)([^?]*)(.*)$/.exec(url);
  if (!morceaux) throw new Error('Chaîne de connexion non reconnue.');
  return `${morceaux[1]}${nom}${morceaux[3]}`;
}

async function administrer(sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: URL_TEST ?? undefined });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

async function avecClient<T>(url: string, action: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await action(client);
  } finally {
    await client.end();
  }
}

async function refus(promesse: Promise<unknown>): Promise<ErreurSauvegarde> {
  try {
    await promesse;
  } catch (erreur) {
    if (erreur instanceof ErreurSauvegarde) return erreur;
    throw erreur;
  }
  throw new Error('Un refus était attendu.');
}

decrireSiPostgres('sauvegarde chiffrée et restauration PostgreSQL', () => {
  const bases: string[] = [];
  let dossier: string;
  let cle: CleSauvegarde;

  async function nouvelleBase(): Promise<{ nom: string; url: string }> {
    const nom = `runax_sauv_${randomBytes(4).toString('hex')}_test`;
    await administrer(`CREATE DATABASE ${nom}`);
    bases.push(nom);
    return { nom, url: urlDeBase(URL_TEST ?? '', nom) };
  }

  async function baseSource(): Promise<{ nom: string; url: string }> {
    const base = await nouvelleBase();
    await avecClient(base.url, (client) => appliquerMigrations(client));
    const pool = creerPoolPostgres(base.url, { nomApplication: 'runax-test-sauvegarde' });
    try {
      await migrerVersPostgres(genererDonneesFictives(5), pool, { baseConfirmee: base.nom });
    } finally {
      await pool.end();
    }
    return base;
  }

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(tmpdir(), 'runax-test-sauvegarde-pg-'));
    const brute = randomBytes(32);
    cle = { id: identifiantCle(brute), cle: brute };
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
    while (bases.length > 0) await administrer(`DROP DATABASE IF EXISTS ${bases.pop()} WITH (FORCE)`);
  });

  it('restaure dans une base vierge : tables, lignes, séquences et migrations identiques', async () => {
    const source = await baseSource();
    const manifeste = await sauvegarderPostgres({ url: source.url, dossier, cle, raison: 'manuelle' });
    expect(manifeste.base).toBe(source.nom);
    const migrations = await migrationsDuDepot();
    expect(migrations.slice(0, 4)).toEqual([
      '0001_schema_initial.sql',
      '0002_comptes_autonomes.sql',
      '0003_conformite.sql',
      '0004_moderation.sql',
    ]);
    expect(manifeste.migrations).toEqual(migrations);
    expect(manifeste.tables['public.usagers']?.lignes).toBeGreaterThan(0);
    expect(manifeste.tables['public.schema_migrations']?.lignes).toBe(migrations.length);
    const cible = await nouvelleBase();
    const rapport = await restaurerPostgres({
      fichier: cheminSauvegarde(dossier, manifeste.nom),
      url: cible.url,
      baseConfirmee: cible.nom,
      cles: [cle],
    });
    expect(rapport.tables).toBe(Object.keys(manifeste.tables).length);
    const lire = (url: string) =>
      avecClient(url, async (client) => {
        await client.query('BEGIN');
        try {
          return await empreintesBase(client);
        } finally {
          await client.query('ROLLBACK');
        }
      });
    const [apres, avant] = [await lire(cible.url), await lire(source.url)];
    // Tout revient à l'identique, sauf les partages choisis par les athlètes : fermés, ils sont à choisir de nouveau.
    const partages = ['partages_suivi', 'lab_rapports_partages'];
    const sansPartages = Object.fromEntries(partages.map((table) => [`public.${table}`, null]));
    expect({ ...apres, tables: { ...apres.tables, ...sansPartages } }).toEqual({
      ...avant,
      tables: { ...avant.tables, ...sansPartages },
    });
    const ouverts = (url: string, table: string) =>
      avecClient(url, async (client) =>
        Number((await client.query(`SELECT count(*) AS n FROM ${table} WHERE retire_le IS NULL`)).rows[0].n),
      );
    let fermes = 0;
    for (const table of partages) {
      expect(apres.tables[`public.${table}`]?.lignes).toBe(avant.tables[`public.${table}`]?.lignes);
      expect(await ouverts(source.url, table), table).toBeGreaterThan(0);
      expect(await ouverts(cible.url, table), table).toBe(0);
      fermes += await ouverts(source.url, table);
    }
    expect(rapport.partagesFermes).toBe(fermes);
    // La base restaurée accepte de nouvelles écritures : les compteurs d'identité ont repris leur valeur.
    await avecClient(cible.url, (client) =>
      client.query(
        "INSERT INTO evenements_audit (id, cree_le, action, acteur_id, acteur_role, cible_type, cible_id, signalement_id) VALUES ('test-apres-restauration', now(), 'compte.supprimer', 'test', 'membre', 'compte', 'x', NULL)",
      ),
    );
  });

  it('les tentatives comptées (table non journalisée) ne sont pas sauvegardées : la table revient vide et vérifiée', async () => {
    const source = await baseSource();
    await avecClient(source.url, (client) =>
      client.query(
        "INSERT INTO limitation_tentatives (cle, horodatage) VALUES (encode(sha256(convert_to('ip:203.0.113.7', 'UTF8')), 'hex'), now())",
      ),
    );
    const manifeste = await sauvegarderPostgres({ url: source.url, dossier, cle, raison: 'manuelle' });
    expect(Object.keys(manifeste.tables)).not.toContain('public.limitation_tentatives');
    expect(manifeste.tables['public.usagers']?.lignes).toBeGreaterThan(0);
    const cible = await nouvelleBase();
    const rapport = await restaurerPostgres({
      fichier: cheminSauvegarde(dossier, manifeste.nom),
      url: cible.url,
      baseConfirmee: cible.nom,
      cles: [cle],
    });
    expect(rapport.tables).toBe(Object.keys(manifeste.tables).length);
    const etat = (url: string) =>
      avecClient(url, async (client) => {
        const { rows } = await client.query<{ n: number; persistance: string }>(
          `SELECT (SELECT count(*)::int FROM limitation_tentatives) AS n,
                  (SELECT relpersistence::text FROM pg_class WHERE oid = 'limitation_tentatives'::regclass) AS persistance`,
        );
        return rows[0];
      });
    expect(await etat(source.url)).toEqual({ n: 1, persistance: 'u' });
    // La structure est restaurée (table non journalisée, contrainte d'empreinte comprise), sans aucune ligne.
    expect(await etat(cible.url)).toEqual({ n: 0, persistance: 'u' });
    await expect(
      avecClient(cible.url, (client) =>
        client.query("INSERT INTO limitation_tentatives (cle, horodatage) VALUES ('ip:203.0.113.7', now())"),
      ),
    ).rejects.toThrow(/limitation_tentatives_cle_check/);
  });

  it('les écritures faites pendant la sauvegarde ne rompent pas l’accord entre le fichier et son manifeste', async () => {
    const source = await baseSource();
    const auteur = await avecClient(source.url, async (client) => {
      const { rows } = await client.query<{ id: string }>('SELECT id FROM usagers ORDER BY ordre LIMIT 1');
      return rows[0]?.id ?? '';
    });
    let ecrire = true;
    let ecrites = 0;
    const ecrivain = avecClient(source.url, async (client) => {
      while (ecrire) {
        ecrites += 1;
        await client.query(
          `INSERT INTO sorties (id, auteur_id, date_sortie, type_sortie, titre, distance_m, duree_s, denivele_m, notes,
                                origine, partage, partage_le, masquee, cree_le, modifie_le)
           VALUES ($1, $2, '2026-12-01', 'facile', 'Sortie fictive', 5000, 1500, NULL, '', 'saisie', 'prive', NULL,
                   false, now(), now())`,
          [`test-pendant-${ecrites}`, auteur],
        );
      }
    });
    let manifeste;
    try {
      manifeste = await sauvegarderPostgres({ url: source.url, dossier, cle, raison: 'manuelle' });
    } finally {
      ecrire = false;
      await ecrivain;
    }
    expect(ecrites).toBeGreaterThan(1);
    const cible = await nouvelleBase();
    const rapport = await restaurerPostgres({
      fichier: cheminSauvegarde(dossier, manifeste.nom),
      url: cible.url,
      baseConfirmee: cible.nom,
      cles: [cle],
    });
    expect(rapport.lignes).toBe(Object.values(manifeste.tables).reduce((s, t) => s + t.lignes, 0));
    // Les séquences échappent à l'instantané : celle de la base restaurée peut dépasser la valeur notée, jamais
    // rester en dessous du plus grand numéro d'ordre restauré.
    const { maximum, sequence } = await avecClient(cible.url, async (client) => {
      const { rows } = await client.query<{ maximum: string; sequence: string }>(
        "SELECT (SELECT max(ordre) FROM sorties)::text AS maximum, (SELECT last_value FROM pg_sequences WHERE sequencename = 'sorties_ordre_seq')::text AS sequence",
      );
      return { maximum: BigInt(rows[0]?.maximum ?? '0'), sequence: BigInt(rows[0]?.sequence ?? '0') };
    });
    expect(sequence >= maximum).toBe(true);
    expect(sequence >= BigInt(manifeste.sequences['public.sorties_ordre_seq'] ?? '0')).toBe(true);
  });

  it('refuse une base cible non vide, une base mal nommée et une clé inconnue, sans rien modifier', async () => {
    const source = await baseSource();
    const manifeste = await sauvegarderPostgres({ url: source.url, dossier, cle, raison: 'manuelle' });
    const fichier = cheminSauvegarde(dossier, manifeste.nom);
    const nonVide = await refus(
      restaurerPostgres({ fichier, url: source.url, baseConfirmee: source.nom, cles: [cle] }),
    );
    expect(nonVide.code).toBe('cible');
    const cible = await nouvelleBase();
    const malNommee = await refus(
      restaurerPostgres({ fichier, url: cible.url, baseConfirmee: 'autre_base', cles: [cle] }),
    );
    expect(malNommee.code).toBe('cible');
    const brute = randomBytes(32);
    const inconnue = await refus(
      restaurerPostgres({
        fichier,
        url: cible.url,
        baseConfirmee: cible.nom,
        cles: [{ id: identifiantCle(brute), cle: brute }],
      }),
    );
    expect(inconnue.code).toBe('cle');
    const tables = await avecClient(cible.url, async (client) => {
      const { rows } = await client.query<{ n: string }>(
        "SELECT count(*)::text AS n FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')",
      );
      return Number(rows[0]?.n);
    });
    expect(tables).toBe(0);
  });

  it('après une vraie restauration, la commande supprime à nouveau les comptes supprimés depuis la sauvegarde', async () => {
    const source = await baseSource();
    const manifeste = await sauvegarderPostgres({ url: source.url, dossier, cle, raison: 'manuelle' });

    // Après la sauvegarde, deux comptes sont supprimés dans la base en service ; le journal du serveur en garde trace.
    const supprimes = await avecClient(source.url, async (client) => {
      const { rows } = await client.query<{ id: string }>('SELECT id FROM usagers ORDER BY id LIMIT 2');
      return rows.map((r) => r.id);
    });
    expect(supprimes).toHaveLength(2);
    const lignes: string[] = [];
    const poolSource = creerPoolPostgres(source.url, { nomApplication: 'runax-test-suppressions' });
    const enService = creerStockagePostgres(poolSource);
    let entreesSource;
    try {
      for (const id of supprimes) {
        await supprimerCompte(id, { stockage: enService, journal: { info: (ligne: string) => lignes.push(ligne) } });
      }
      entreesSource = await enService.lire((d) => d.audit.suppressionsDeComptes());
    } finally {
      await poolSource.end();
    }
    const journal = path.join(dossier, 'journal-hebergeur.log');
    await writeFile(journal, lignes.map((ligne) => `2026-12-13T15:00:00.000Z stdout F ${ligne}`).join('\n'));

    const cible = await nouvelleBase();
    await restaurerPostgres({
      fichier: cheminSauvegarde(dossier, manifeste.nom),
      url: cible.url,
      baseConfirmee: cible.nom,
      cles: [cle],
    });
    const variables: Record<string, string> = {
      PATH: process.env.PATH ?? '',
      RUNAX_RESTAURATION_DATABASE_URL: cible.url,
      RUNAX_ANCIENNE_DATABASE_URL: source.url,
    };
    const lancer = (args: string[]) => {
      const resultat = spawnSync(
        process.execPath,
        ['--import', './scripts/chargeur-ts.mjs', 'scripts/sauvegarde.ts', 'suppressions', ...args],
        {
          env: variables as NodeJS.ProcessEnv,
          encoding: 'utf8',
        },
      );
      return { code: resultat.status, sortie: `${resultat.stdout}${resultat.stderr}` };
    };

    const malNommee = lancer(['--base', 'autre_base', '--journal', journal]);
    expect(malNommee.code).toBe(1);
    expect(malNommee.sortie).toContain("rien n'a été fait");
    const reapplication = lancer(['--base', cible.nom, '--journal', journal, '--ancienne-base', '--appliquer']);
    expect(reapplication.code).toBe(0);
    expect(reapplication.sortie).toContain('Journaux du serveur : 2 suppression(s) lue(s).');
    expect(reapplication.sortie).toContain('2 compte(s) supprimé(s) à nouveau');

    const poolCible = creerPoolPostgres(cible.url, { nomApplication: 'runax-test-suppressions' });
    try {
      // La suppression reste possible en maintenance, mais ne lève pas la quarantaine.
      await expect(creerStockagePostgres(poolCible).lire((d) => d.usagers.parId(supprimes[0] ?? ''))).rejects.toThrow(
        /quarantaine/,
      );
      const restauree = creerStockagePostgresPourReprise(poolCible, manifeste.fichier.sha256);
      for (const id of supprimes) expect(await restauree.lire((d) => d.usagers.parId(id))).toBeNull();
      // Chaque suppression retrouve son entrée d'origine : même identifiant, même date, même ordre.
      expect(await restauree.lire((d) => d.audit.suppressionsDeComptes())).toEqual(entreesSource);
    } finally {
      await poolCible.end();
    }
    for (const sortie of [malNommee.sortie, reapplication.sortie]) {
      for (const id of supprimes) expect(sortie).not.toContain(id);
      expect(sortie).not.toContain('example.test');
      expect(sortie).not.toContain('postgresql://');
    }
  }, 90_000);

  it('après une vraie restauration, les retraits inconnus sont fermés d’office et la quarantaine reste', async () => {
    const source = await baseSource();
    const ouverts = (url: string) =>
      avecClient(url, async (client) => {
        const { rows } = await client.query<Record<'accords' | 'suivis' | 'bilans' | 'fc' | 'sorties', number>>(`SELECT
          (SELECT count(*)::int FROM consentements WHERE retire_le IS NULL
            AND type_consentement IN ('sante', 'recuperation')) AS accords,
          (SELECT count(*)::int FROM affectations WHERE statut IN ('active', 'proposee')) AS suivis,
          (SELECT count(*)::int FROM bilans_recuperation) AS bilans,
          (SELECT count(*)::int FROM sorties WHERE fc_moyenne IS NOT NULL OR fc_max IS NOT NULL) AS fc,
          (SELECT count(*)::int FROM sorties) AS sorties`);
        return rows[0]!;
      });
    const avant = await ouverts(source.url);
    expect(Object.values(avant).every((nombre) => nombre > 0)).toBe(true);
    const manifeste = await sauvegarderPostgres({ url: source.url, dossier, cle, raison: 'manuelle' });
    const cible = await nouvelleBase();
    await restaurerPostgres({
      fichier: cheminSauvegarde(dossier, manifeste.nom),
      url: cible.url,
      baseConfirmee: cible.nom,
      cles: [cle],
    });
    const lancer = (...args: string[]) => {
      const resultat = spawnSync(
        process.execPath,
        ['--import', './scripts/chargeur-ts.mjs', 'scripts/sauvegarde.ts', 'fermer-acces', ...args],
        {
          env: {
            PATH: process.env.PATH ?? '',
            RUNAX_RESTAURATION_DATABASE_URL: cible.url,
            RUNAX_ANCIENNE_DATABASE_URL: source.url,
          } as unknown as NodeJS.ProcessEnv,
          encoding: 'utf8',
        },
      );
      return { code: resultat.status, sortie: `${resultat.stdout}${resultat.stderr}` };
    };
    expect(lancer('--base', 'autre_base')).toMatchObject({ code: 1 });
    const essai = lancer('--base', cible.nom, '--essai');
    expect(essai).toMatchObject({ code: 0, sortie: expect.stringContaining('Essai, rien n’est écrit') });
    expect(await ouverts(cible.url)).toEqual(avant);
    // La source, encore lisible, prouve un retrait fait depuis : seules ces données partent.
    const poolSource = creerPoolPostgres(source.url, { nomApplication: 'runax-test-reprise' });
    const empreinteSource = async () =>
      calculerEmpreintes(await exporterDepuisPostgres(poolSource, source.nom)).globale;
    const empreinteFichier = async () =>
      createHash('sha256')
        .update(await readFile(cheminSauvegarde(dossier, manifeste.nom)))
        .digest('hex');
    const { rows } = await poolSource.query<{ id: string }>(
      `SELECT s.auteur_id AS id FROM sorties s JOIN consentements c ON c.usager_id = s.auteur_id
        WHERE s.fc_moyenne IS NOT NULL AND c.type_consentement = 'sante' AND c.retire_le IS NULL LIMIT 1`,
    );
    const retire = rows[0]!.id;
    await retirerConsentement(retire, 'sante', { stockage: creerStockagePostgres(poolSource) });
    const apresRetrait = await ouverts(source.url);
    const temoins = [await empreinteSource(), await empreinteFichier()];
    expect(temoins[1]).toBe(manifeste.fichier.sha256);
    expect(lancer('--base', cible.nom, '--ancienne-base', '--effacer-sante')).toMatchObject({ code: 1 });
    const ciblee = lancer('--base', cible.nom, '--ancienne-base', '--appliquer');
    expect(ciblee).toMatchObject({ code: 0, sortie: expect.stringContaining('1 personne(s) ont retiré un accord') });
    expect(await ouverts(cible.url)).toMatchObject({
      accords: 0,
      suivis: 0,
      bilans: avant.bilans,
      fc: apresRetrait.fc,
    });
    const reelle = lancer('--base', cible.nom, '--effacer-sante', '--appliquer');
    expect(ciblee.sortie).toContain(`- accords de santé ou de récupération : ${avant.accords}`);
    expect(ciblee.sortie).toContain(`- suivis et propositions de suivi : ${avant.suivis}`);
    const encore = lancer('--base', cible.nom, '--effacer-sante').sortie.match(/^- .*$/gm) ?? [];
    expect(encore).toHaveLength(20);
    for (const ligne of encore) expect(ligne).toMatch(/ : 0$/);
    // La base en service, elle, n'est pas en quarantaine : la commande la refuse, même bien nommée.
    const enService = spawnSync(
      process.execPath,
      [
        '--import',
        './scripts/chargeur-ts.mjs',
        'scripts/sauvegarde.ts',
        'fermer-acces',
        '--base',
        source.nom,
        '--appliquer',
      ],
      {
        env: {
          PATH: process.env.PATH ?? '',
          RUNAX_RESTAURATION_DATABASE_URL: source.url,
        } as unknown as NodeJS.ProcessEnv,
        encoding: 'utf8',
      },
    );
    expect(enService.status).toBe(1);
    expect(reelle.code).toBe(0);
    expect(await ouverts(cible.url)).toEqual({ accords: 0, suivis: 0, bilans: 0, fc: 0, sorties: avant.sorties });
    // Ni la source ni la sauvegarde chiffrée n'ont changé.
    expect([await empreinteSource(), await empreinteFichier()]).toEqual(temoins);
    await poolSource.end();
    for (const { sortie } of [essai, reelle]) expect(sortie).not.toMatch(/example\.test|postgres(ql)?:\/\//);
    const pool = creerPoolPostgres(cible.url, { nomApplication: 'runax-test-reprise' });
    try {
      await expect(creerStockagePostgres(pool).lire((d) => d.usagers.compter())).rejects.toThrow(/quarantaine/);
      // L'outil de migration ne sort pas la copie de sa quarantaine en la recopiant dans un fichier ordinaire.
      await expect(exporterDepuisPostgres(pool, cible.nom)).rejects.toThrow(/quarantaine/);
    } finally {
      await pool.end();
    }
  }, 90_000);

  it('refuse un pg_dump d’une autre version majeure, et nettoie après un pg_dump en échec', async () => {
    const source = await nouvelleBase();
    const outils = await mkdtemp(path.join(tmpdir(), 'runax-faux-pg-'));
    try {
      const fauxPgDump = path.join(outils, 'pg_dump');
      await writeFile(fauxPgDump, '#!/bin/sh\necho "pg_dump (PostgreSQL) 9.6.24"\n');
      await chmod(fauxPgDump, 0o755);
      const version = await refus(
        sauvegarderPostgres({
          url: source.url,
          dossier,
          cle,
          raison: 'manuelle',
          env: { ...process.env, RUNAX_SAUVEGARDE_PG_BIN: outils },
        }),
      );
      expect(version.code).toBe('version');
      const majeure = await avecClient(source.url, async (client) => {
        const { rows } = await client.query<{ v: string }>("SELECT current_setting('server_version_num') AS v");
        return Math.floor(Number(rows[0]?.v) / 10_000);
      });
      await writeFile(
        fauxPgDump,
        `#!/bin/sh\nif [ "$1" = "--version" ]; then echo "pg_dump (PostgreSQL) ${majeure}.0"; exit 0; fi\necho 'pg_dump: error: query failed: ERROR:  invalid input DETAIL:  Key (courriel)=(personne@example.test) already exists.' >&2\nexit 1\n`,
      );
      const echec = await refus(
        sauvegarderPostgres({
          url: source.url,
          dossier,
          cle,
          raison: 'manuelle',
          env: { ...process.env, RUNAX_SAUVEGARDE_PG_BIN: outils },
        }),
      );
      expect(echec.code).toBe('outil');
      expect(echec.message).not.toContain('personne@example.test');
      expect(await readdir(dossier)).toEqual([]);
    } finally {
      await rm(outils, { recursive: true, force: true });
    }
  });

  it('db:migrer en production : sans sauvegarde possible rien n’est appliqué ; avec elle, sauvegarde puis migration', async () => {
    const base = await nouvelleBase();
    const seule0001 = await mkdtemp(path.join(tmpdir(), 'runax-migrations-0001-'));
    try {
      await copyFile(
        path.join(DOSSIER_MIGRATIONS, '0001_schema_initial.sql'),
        path.join(seule0001, '0001_schema_initial.sql'),
      );
      await avecClient(base.url, (client) => appliquerMigrations(client, { dossier: seule0001 }));
    } finally {
      await rm(seule0001, { recursive: true, force: true });
    }
    // Environnement réduit au strict nécessaire ; le dossier des outils PostgreSQL suit celui de la CI s'il est fixé.
    const outilsPg: Record<string, string> = process.env.RUNAX_SAUVEGARDE_PG_BIN
      ? { RUNAX_SAUVEGARDE_PG_BIN: process.env.RUNAX_SAUVEGARDE_PG_BIN }
      : {};
    const envDeBase: Record<string, string> = {
      PATH: process.env.PATH ?? '',
      RUNAX_DATABASE_URL: base.url,
      RUNAX_ENVIRONNEMENT: 'production',
      ...outilsPg,
    };
    const migrer = (env: Record<string, string>, options: string[] = []) => {
      const resultat = spawnSync(process.execPath, ['scripts/db-migrer.mjs', ...options], {
        env: { ...envDeBase, ...env } as NodeJS.ProcessEnv,
        encoding: 'utf8',
      });
      return { code: resultat.status, sortie: `${resultat.stdout}${resultat.stderr}` };
    };
    const versions = () =>
      avecClient(base.url, async (client) => {
        const { rows } = await client.query<{ version: string }>(
          'SELECT version FROM schema_migrations ORDER BY version',
        );
        return rows.map((r) => r.version);
      });
    // Sans clé, la sauvegarde échoue : aucune migration n'est appliquée.
    const sansCle = migrer({ RUNAX_SAUVEGARDE_DOSSIER: dossier });
    expect(sansCle.code).toBe(1);
    expect(sansCle.sortie).toContain('la sauvegarde avant migration a échoué');
    expect(await versions()).toEqual(['0001']);
    // En production, l'option qui écarte la sauvegarde est refusée tant qu'une migration est en attente.
    const refusee = migrer({ RUNAX_SAUVEGARDE_DOSSIER: dossier }, ['--sans-sauvegarde']);
    expect(refusee.code).toBe(1);
    expect(refusee.sortie).toContain('--sans-sauvegarde est refusé en production');
    expect(await versions()).toEqual(['0001']);
    const cleTexte = randomBytes(32).toString('base64');
    const avecCle = migrer({ RUNAX_SAUVEGARDE_DOSSIER: dossier, RUNAX_SAUVEGARDE_CLE: cleTexte });
    expect(avecCle.code).toBe(0);
    expect(avecCle.sortie).not.toContain(cleTexte);
    expect(await versions()).toEqual((await migrationsDuDepot()).map((f) => f.slice(0, 4)));
    const { sauvegardes } = await listerSauvegardes(dossier);
    expect(sauvegardes).toHaveLength(1);
    expect(sauvegardes[0]?.raison).toBe('avant-migration');
    expect(sauvegardes[0]?.migrations).toEqual(['0001_schema_initial.sql']);
    // Base à jour : rien en attente, donc aucune sauvegarde n'est demandée et l'option n'est pas en cause.
    expect(migrer({}, ['--sans-sauvegarde']).code).toBe(0);
    expect((await listerSauvegardes(dossier)).sauvegardes).toHaveLength(1);
  }, 60_000);
});
