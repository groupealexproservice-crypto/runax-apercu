/**
 * Banc des parcours HTTP de SEC-P0-A : une base jetable (fichier JSON ou base PostgreSQL créée pour l'essai) et un serveur
 * construit à part de celui du harnais, sur localhost seulement.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import pg from 'pg';
import { pageTraduite } from '../../lib/i18n/pages';
import { creerStockageJson } from '../../lib/serveur/depots/json';
import { creerPoolPostgres, creerStockagePostgres } from '../../lib/serveur/depots/postgres';
import type { Stockage } from '../../lib/serveur/depots/types';
import { migrerVersPostgres } from '../../lib/serveur/migration/transfert';
import type { Donnees } from '../../lib/serveur/modele';
import { NOM_COOKIE } from '../../lib/serveur/sessions';
import { creerMagasin, NOM_FICHIER } from '../../lib/serveur/stockage';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';

/** Aucune modification du JSON partagé des parcours. Sur PG, jamais de base autre que locale et jetable. `donnees` : le jeu de départ. */
export async function basePourHttp(
  dossier: string,
  donnees?: Donnees,
): Promise<{
  stockage: Stockage;
  env: Record<string, string>;
  fermer: () => Promise<void>;
}> {
  if (process.env.RUNAX_STOCKAGE?.trim() !== 'postgres') {
    if (donnees) await writeFile(join(dossier, NOM_FICHIER), JSON.stringify(donnees), { mode: 0o600 });
    const stockage = creerStockageJson(creerMagasin(dossier));
    return { stockage, env: { RUNAX_STOCKAGE: 'json' }, fermer: () => stockage.fermer() };
  }
  const url = process.env.RUNAX_DATABASE_URL?.trim() ?? '';
  const admin = new pg.Client({ connectionString: url });
  if (!url || !['localhost', '127.0.0.1', '::1'].includes(admin.host) || !/_(test|e2e)$/.test(admin.database ?? '')) {
    throw new Error('Le banc HTTP exige une adresse PostgreSQL locale de test.');
  }
  const nom = `runax_http_${randomBytes(6).toString('hex')}_test`;
  const cible = new URL(url);
  cible.pathname = `/${nom}`;
  let cree = false;
  const supprimer = async () => {
    if (cree) await admin.query(`DROP DATABASE ${nom} WITH (FORCE)`);
  };
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE ${nom}`);
    cree = true;
    const migration = new pg.Client({ connectionString: cible.toString() });
    if (migration.database !== nom || !['localhost', '127.0.0.1', '::1'].includes(migration.host)) {
      throw new Error('La base HTTP n’est pas celle créée pour cet essai.');
    }
    await migration.connect();
    try {
      await appliquerMigrations(migration);
    } finally {
      await migration.end();
    }
    const pool = creerPoolPostgres(cible.toString());
    const stockage = creerStockagePostgres(pool);
    if (donnees) await migrerVersPostgres(donnees, pool, { baseConfirmee: nom });
    return {
      stockage,
      env: { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: cible.toString() },
      fermer: async () => {
        try {
          await stockage.fermer();
          await supprimer();
        } finally {
          await admin.end();
        }
      },
    };
  } catch (erreur) {
    try {
      await supprimer();
    } finally {
      await admin.end();
    }
    throw erreur;
  }
}

async function portLibre(): Promise<number> {
  const sonde = createServer();
  await new Promise<void>((rendre, refuser) => {
    sonde.once('error', refuser);
    sonde.listen(0, 'localhost', rendre);
  });
  const adresse = sonde.address();
  if (adresse === null || typeof adresse === 'string') throw new Error('Port de test indisponible.');
  await new Promise<void>((rendre, refuser) => sonde.close((e) => (e ? refuser(e) : rendre())));
  return adresse.port;
}

async function arreter(processus: ChildProcess): Promise<void> {
  if (!processus.pid || processus.exitCode !== null || processus.signalCode !== null) return;
  const sorti = new Promise<void>((rendre) => processus.once('exit', () => rendre()));
  processus.kill('SIGTERM');
  await Promise.race([sorti, attendre(4000)]);
  if (processus.exitCode === null && processus.signalCode === null) {
    processus.kill('SIGKILL');
    await sorti;
  }
}

export async function demarrer(
  dossier: string,
  env: Record<string, string>,
  essais = 3,
): Promise<{ baseURL: string; sorties: () => string; fermer: () => Promise<void> }> {
  const port = await portLibre();
  // Même origine que les réécritures Next.js (sinon le proxy est traversé une deuxième fois en français).
  // localhost reste strictement local, comme le harnais FR/EN officiel.
  const baseURL = `http://localhost:${port}`;
  const processus = spawn(
    process.execPath,
    [
      resolve('node_modules/next/dist/bin/next'),
      'start',
      '--keepAliveTimeout',
      '100000',
      '-H',
      'localhost',
      '-p',
      String(port),
    ],
    {
      // Pas de configuration réelle héritée : courriels console, aucune tâche automatique, aucun paiement.
      env: {
        PATH: process.env.PATH ?? '',
        HOME: process.env.HOME ?? '',
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
        RUNAX_ENVIRONNEMENT: 'essai',
        RUNAX_LANGUES: 'fr,en',
        RUNAX_DATA_DIR: dossier,
        RUNAX_TACHES_INTERVALLE_S: '0',
        RUNAX_COURRIEL_MODE: 'console',
        ...env,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let sorties = '';
  let erreurLancement: Error | undefined;
  processus.once('error', (erreur) => {
    erreurLancement = erreur;
  });
  processus.stdout?.on('data', (texte: Buffer) => (sorties = (sorties + texte.toString()).slice(-8000)));
  processus.stderr?.on('data', (texte: Buffer) => (sorties = (sorties + texte.toString()).slice(-8000)));
  try {
    for (let i = 0; i < 120; i++) {
      if (erreurLancement) throw erreurLancement;
      if (processus.exitCode !== null || processus.signalCode !== null) {
        await attendre(50);
        // Le port trouvé libre a pu être pris avant que le serveur ne l'ouvre : on en cherche un autre.
        if (essais > 1 && sorties.includes('EADDRINUSE')) return await demarrer(dossier, env, essais - 1);
        break;
      }
      try {
        const r = await fetch(`${baseURL}/mon-espace/export`, { redirect: 'manual', signal: AbortSignal.timeout(500) });
        const statut = r.status;
        await r.arrayBuffer();
        if (statut === 401) return { baseURL, sorties: () => sorties, fermer: () => arreter(processus) };
      } catch {
        // Serveur en démarrage.
      }
      await attendre(250);
    }
    throw new Error(`Serveur HTTP fictif indisponible : ${sorties}`);
  } catch (erreur) {
    await arreter(processus);
    throw erreur;
  }
}

export type Langue = 'fr' | 'en';
const enAnglais = (chemin: string) => `/en${chemin === '/' ? '' : chemin}`;
/** L'adresse dans cette langue ; null si la page n'y est pas publiée : elle doit alors être introuvable pour tous. */
export function adresseDans(langue: Langue, chemin: string): string | null {
  if (langue === 'fr' || /^\/(api|manifest|partage\.png|robots|sitemap)/.test(chemin)) return chemin;
  return pageTraduite(langue, chemin) ? enAnglais(chemin) : null;
}

export interface Reponse {
  statut: number;
  vers: string;
  cache: string;
  type: string;
  corps: string;
}

/** Une navigation du site : le navigateur dit avoir déjà la mise en page de la rubrique, le serveur ne rend que la page. */
function navigation(chemin: string, page: string): { chemin: string; entetes: Record<string, string> } {
  const rubrique = page.split(/[/?]/)[1] ?? '';
  const ailleurs = ['ailleurs', { children: ['__PAGE__', {}] }];
  const arbre = encodeURIComponent(
    JSON.stringify(['', { children: rubrique ? [rubrique, { children: ailleurs }] : ailleurs }]),
  );
  // Next exige l'empreinte de ces en-têtes dans l'adresse, et renvoie sinon vers la bonne adresse.
  const cle = createHash('sha256').update(`0,0,${arbre},0`).digest().subarray(0, 12).toString('base64url');
  return {
    chemin: `${chemin}${chemin.includes('?') ? '&' : '?'}_rsc=${cle}`,
    entetes: { RSC: '1', 'Next-Router-State-Tree': arbre },
  };
}

/**
 * Demande une adresse du site au nom d'une session, dans une langue : la page HTML, ou ses données de navigation. Une page
 * qui n'est pas publiée dans la langue est demandée quand même, sous l'adresse qu'elle y aurait.
 */
export function demandeur(baseURL: string, langue: Langue) {
  return async (chemin: string, jeton: string | null, rsc: boolean): Promise<Reponse> => {
    const adresse = adresseDans(langue, chemin) ?? enAnglais(chemin);
    const demande = rsc ? navigation(adresse, chemin) : { chemin: adresse, entetes: {} };
    const cookie: Record<string, string> = jeton ? { cookie: `${NOM_COOKIE}=${jeton}` } : {};
    const r = await fetch(baseURL + demande.chemin, { redirect: 'manual', headers: { ...cookie, ...demande.entetes } });
    const entete = (nom: string) => r.headers.get(nom) ?? '';
    return {
      statut: r.status,
      vers: entete('location'),
      cache: entete('cache-control'),
      type: entete('content-type'),
      corps: await r.text(),
    };
  };
}
