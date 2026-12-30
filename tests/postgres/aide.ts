/**
 * Outils des tests PostgreSQL : une base locale ou le service de l'intégration continue, jamais une base hébergée.
 *
 * Chaque appel à creerSchemaDeTest crée une base jetable au nom unique, copiée d'une base modèle qui a reçu les vraies
 * migrations du dépôt (tests/postgres/base-modele.ts), et un pool dont toutes les connexions l'utilisent : deux tests
 * ne partagent ni tables, ni verrous, et les fichiers peuvent tourner en parallèle sans s'attendre.
 *
 * Sans RUNAX_TEST_DATABASE_URL, les tests PostgreSQL sont sautés en local. Dans l'intégration continue,
 * RUNAX_EXIGER_POSTGRES=1 transforme cette absence en échec : un test sauté ne peut pas passer pour un test réussi.
 */
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, describe, inject } from 'vitest';
import { creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import type { StockageDeTest } from '../partages/stockages';
import { executer, SCHEMA_DE_TEST, urlDeBase } from './connexion';

export const URL_TEST = process.env.RUNAX_TEST_DATABASE_URL?.trim() || null;

if (URL_TEST === null && process.env.RUNAX_EXIGER_POSTGRES === '1') {
  throw new Error(
    'RUNAX_TEST_DATABASE_URL est absente alors que RUNAX_EXIGER_POSTGRES=1 : aucun test PostgreSQL ne tourne.',
  );
}

export const decrireSiPostgres = URL_TEST === null ? describe.skip : describe;

export interface SchemaDeTest {
  schema: string;
  /** Chaîne de connexion de la base du test. Le schéma reste à choisir : -c search_path=<schema>. */
  url: string;
  pool: pg.Pool;
  fermer(): Promise<void>;
}

/** Suppressions menées en même temps par fichier de test, au plus : chacune occupe une connexion. */
const SUPPRESSIONS_SIMULTANEES = 4;

/**
 * Suppressions en cours. PostgreSQL attend l'écriture sur disque avant de rendre la main : le test suivant n'a pas à
 * attendre avec lui. Le fichier de test, lui, ne se termine qu'une fois toutes ses bases supprimées, et une
 * suppression en échec (une connexion laissée ouverte par un test, par exemple) le fait échouer.
 */
const enCours = new Set<Promise<void>>();
const echecs: unknown[] = [];

async function supprimerBase(urlAdministration: string, nom: string): Promise<void> {
  while (enCours.size >= SUPPRESSIONS_SIMULTANEES) await Promise.race(enCours);
  const suppression: Promise<void> = executer(urlAdministration, `DROP DATABASE ${nom}`)
    .catch((erreur: unknown) => void echecs.push(erreur))
    .finally(() => enCours.delete(suppression));
  enCours.add(suppression);
}

if (URL_TEST !== null) {
  afterAll(async () => {
    await Promise.all(enCours);
    if (echecs.length > 0) throw new AggregateError(echecs, 'Des bases de test n’ont pas pu être supprimées.');
  });
}

/** Crée une base jetable et son schéma ; par défaut, les migrations du dépôt y sont déjà appliquées. */
export async function creerSchemaDeTest(
  options: { migrer?: boolean; attenteInterblocage?: string } = {},
): Promise<SchemaDeTest> {
  if (URL_TEST === null) throw new Error('RUNAX_TEST_DATABASE_URL est absente.');
  const urlAdministration = URL_TEST;
  const prefixe = inject('prefixeBases');
  if (prefixe === null) throw new Error('La base modèle des tests PostgreSQL est absente.');
  const nom = `${prefixe}_${randomBytes(6).toString('hex')}`;
  const modele = `${prefixe}_${options.migrer === false ? 'vide' : 'migre'}`;
  await executer(urlAdministration, `CREATE DATABASE ${nom} TEMPLATE ${modele}`);
  const url = urlDeBase(urlAdministration, nom);
  const attente = options.attenteInterblocage ? ` -c deadlock_timeout=${options.attenteInterblocage}` : '';
  const pool = new pg.Pool({ connectionString: url, options: `-c search_path=${SCHEMA_DE_TEST}${attente}`, max: 6 });
  return {
    schema: SCHEMA_DE_TEST,
    url,
    pool,
    async fermer() {
      await pool.end();
      await supprimerBase(urlAdministration, nom);
    },
  };
}

/** Stockage PostgreSQL de l'application sur un schéma de test migré, pour les suites partagées (tests/partages). */
export async function stockagePostgresDeTest(): Promise<StockageDeTest> {
  const base = await creerSchemaDeTest();
  return { stockage: creerStockagePostgres(base.pool), fermer: () => base.fermer() };
}

/**
 * Le même, pour les seuls explorateurs du journal des révocations. Leurs milliers de scénarios provoquent environ
 * soixante-dix interblocages, que l'application rejoue ; PostgreSQL patiente une seconde avant d'en reconnaître un. Ici il
 * le reconnaît en 50 ms : mêmes scénarios, même erreur, même reprise. Les autres tests gardent le délai de production,
 * car il décide parfois laquelle des deux transactions est annulée.
 */
export async function stockagePostgresExplore(): Promise<StockageDeTest> {
  const base = await creerSchemaDeTest({ attenteInterblocage: '50ms' });
  return { stockage: creerStockagePostgres(base.pool), fermer: () => base.fermer() };
}
