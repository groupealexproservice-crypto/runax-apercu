/**
 * Exercice de restauration chronométré (A3), sur des données fictives seulement, en local ou dans la CI.
 *
 *   RUNAX_EXERCICE_DATABASE_URL=postgresql://…/postgres npm run sauvegarde:exercice [-- --sorties 100000] [--garder]
 *
 * La chaîne désigne une base d'administration d'un serveur local ou de la CI, jamais une base hébergée. L'exercice :
 * 1. crée la base runax_exercice_source, la migre et y importe les données fictives (plus --sorties sorties fictives) ;
 * 2. la sauvegarde avec une clé tirée au hasard pour l'exercice (jamais affichée) et contrôle le dossier ;
 * 3. crée une base vierge, y restaure la sauvegarde et compare chaque table au manifeste ;
 * 4. vérifie les refus : base cible non vide, fichier altéré, mauvaise clé ;
 * 5. affiche la durée de chaque étape et la compare à l'objectif de reprise (RTO de 4 heures).
 * Il refuse de commencer si l'une de ses bases existe déjà, et ne supprime que les bases qu'il a créées.
 */
import { randomBytes } from 'node:crypto';
import { copyFile, mkdtemp, open, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { creerPoolPostgres } from '@/lib/serveur/depots/postgres';
import { migrerVersPostgres } from '@/lib/serveur/migration/transfert';
import { empreinteFichier, identifiantCle, type CleSauvegarde } from '@/lib/serveur/sauvegarde/chiffrement';
import { controlerSauvegardes } from '@/lib/serveur/sauvegarde/controle';
import { cheminManifeste, cheminSauvegarde, ecrireManifeste } from '@/lib/serveur/sauvegarde/manifeste';
import { restaurerPostgres, sauvegarderPostgres } from '@/lib/serveur/sauvegarde/postgres';
import { ErreurSauvegarde, type Manifeste, type SuiviEtapes } from '@/lib/serveur/sauvegarde/types';
import { appliquerMigrations } from './db-migrer.mjs';
import { genererDonneesFictives } from './donnees-fictives';

const RTO_MS = 4 * 60 * 60 * 1000;
const BASES = {
  source: 'runax_exercice_source',
  cible: 'runax_exercice_cible',
  alteree: 'runax_exercice_alteree',
} as const;

const ADMIN = process.env.RUNAX_EXERCICE_DATABASE_URL?.trim();
const args = process.argv.slice(2);
const garder = args.includes('--garder');
const indexSorties = args.indexOf('--sorties');
const sortiesSupplementaires = indexSorties === -1 ? 0 : Number(args[indexSorties + 1]);

/** Même serveur, autre base : seul le nom de base de la chaîne change. */
function urlDeBase(url: string, nom: string): string {
  const morceaux = /^(postgres(?:ql)?:\/\/[^/]*\/)([^?]*)(.*)$/.exec(url);
  if (!morceaux) throw new Error('Chaîne de connexion non reconnue (postgresql://…/base attendu).');
  return `${morceaux[1]}${nom}${morceaux[3]}`;
}

async function administrer(sql: string, valeurs: unknown[] = []): Promise<pg.QueryResult> {
  const client = new pg.Client({ connectionString: ADMIN });
  await client.connect();
  try {
    return await client.query(sql, valeurs);
  } finally {
    await client.end();
  }
}

const durees: [string, number][] = [];
const suivi: SuiviEtapes = (etape, dureeMs) => {
  durees.push([etape, dureeMs]);
  console.log(`  ${etape.padEnd(36)} ${(dureeMs / 1000).toFixed(2)} s`);
};

async function mesurer<T>(etape: string, travail: () => Promise<T>): Promise<T> {
  const debut = performance.now();
  try {
    return await travail();
  } finally {
    suivi(etape, performance.now() - debut);
  }
}

async function attendreRefus(etape: string, code: ErreurSauvegarde['code'], travail: () => Promise<unknown>) {
  try {
    await travail();
  } catch (erreur) {
    if (erreur instanceof ErreurSauvegarde && erreur.code === code) {
      console.log(`  refus attendu (${etape}) : ${erreur.message}`);
      return;
    }
    throw erreur;
  }
  throw new Error(`${etape} : un refus (${code}) était attendu, la restauration a été acceptée.`);
}

async function preparerSource(): Promise<void> {
  const url = urlDeBase(ADMIN ?? '', BASES.source);
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await appliquerMigrations(client);
  } finally {
    await client.end();
  }
  const pool = creerPoolPostgres(url, { nomApplication: 'runax-exercice' });
  try {
    await migrerVersPostgres(genererDonneesFictives(7), pool, { baseConfirmee: BASES.source });
    if (sortiesSupplementaires > 0) {
      await pool.query(
        `INSERT INTO sorties (id, auteur_id, date_sortie, type_sortie, titre, distance_m, duree_s, denivele_m, notes,
                              origine, partage, partage_le, masquee, cree_le, modifie_le)
         SELECT 'test-exercice-' || g, u.id, DATE '2026-01-01' + (g % 300), 'facile', 'Sortie fictive ' || g,
                5000 + (g % 7000), 1500 + (g % 3000), NULL, '', 'saisie', 'prive', NULL, false,
                TIMESTAMPTZ '2026-01-01 00:00:00+00' + g * INTERVAL '1 minute',
                TIMESTAMPTZ '2026-01-01 00:00:00+00' + g * INTERVAL '1 minute'
         FROM generate_series(1, $1::int) g
         CROSS JOIN LATERAL (SELECT id FROM usagers ORDER BY ordre OFFSET (g % (SELECT count(*) FROM usagers)) LIMIT 1) u`,
        [sortiesSupplementaires],
      );
    }
  } finally {
    await pool.end();
  }
}

/** Nombre de tables hors schémas système d'une base. */
async function tablesDe(url: string): Promise<number> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ n: string }>(
      "SELECT count(*)::text AS n FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')",
    );
    return Number(rows[0]?.n ?? 0);
  } finally {
    await client.end();
  }
}

/** Copie la sauvegarde dans un autre dossier en changeant un octet du corps chiffré ; le manifeste suit. */
async function copieAlteree(manifeste: Manifeste, dossier: string, cible: string): Promise<string> {
  const source = cheminSauvegarde(dossier, manifeste.nom);
  const copie = cheminSauvegarde(cible, manifeste.nom);
  await copyFile(source, copie);
  const fichier = await open(copie, 'r+');
  try {
    const position = Math.floor(manifeste.fichier.taille / 2);
    const octet = Buffer.alloc(1);
    await fichier.read(octet, 0, 1, position);
    octet[0] = (octet[0] ?? 0) ^ 0xff;
    await fichier.write(octet, 0, 1, position);
  } finally {
    await fichier.close();
  }
  // Manifeste mis à jour avec la nouvelle empreinte : seule l'étiquette GCM peut alors détecter la modification.
  const lue = await empreinteFichier(copie);
  await ecrireManifeste(cible, { ...manifeste, fichier: { ...manifeste.fichier, sha256: lue.sha256 } });
  return copie;
}

async function principal(): Promise<void> {
  if (!ADMIN) throw new Error('RUNAX_EXERCICE_DATABASE_URL est absente : aucun serveur PostgreSQL pour l’exercice.');
  if (!Number.isInteger(sortiesSupplementaires) || sortiesSupplementaires < 0) {
    throw new Error('--sorties attend un nombre entier positif.');
  }
  const existantes = await administrer('SELECT datname FROM pg_database WHERE datname = ANY($1::text[])', [
    Object.values(BASES),
  ]);
  if ((existantes.rowCount ?? 0) > 0) {
    const noms = existantes.rows.map((r: { datname: string }) => r.datname).join(', ');
    throw new Error(`Base(s) déjà présente(s) : ${noms}. Supprimez-les vous-même avant de relancer.`);
  }
  const creees: string[] = [];
  const dossier = await mkdtemp(path.join(tmpdir(), 'runax-exercice-'));
  const dossierAltere = await mkdtemp(path.join(tmpdir(), 'runax-exercice-altere-'));
  const cleBrute = randomBytes(32);
  const cle: CleSauvegarde = { id: identifiantCle(cleBrute), cle: cleBrute };
  const autreBrute = randomBytes(32);
  const autreCle: CleSauvegarde = { id: identifiantCle(autreBrute), cle: autreBrute };
  try {
    console.log('Préparation de la base source (données fictives) :');
    await mesurer('création de la base source', async () => {
      await administrer(`CREATE DATABASE ${BASES.source}`);
      creees.push(BASES.source);
    });
    await mesurer('migrations et données fictives', preparerSource);

    console.log('Sauvegarde :');
    const debutSauvegarde = performance.now();
    const manifeste = await sauvegarderPostgres({
      url: urlDeBase(ADMIN, BASES.source),
      dossier,
      cle,
      raison: 'exercice',
      suivi,
    });
    const dureeSauvegarde = performance.now() - debutSauvegarde;
    const controle = await mesurer('contrôle du dossier', () => controlerSauvegardes({ dossier }));
    if (!controle.conforme) throw new Error(`Contrôle non conforme : ${controle.raisons.join(' ; ')}`);
    const lignes = Object.values(manifeste.tables).reduce((somme, t) => somme + t.lignes, 0);
    console.log(
      `  ${Object.keys(manifeste.tables).length} tables, ${lignes} lignes, fichier chiffré de ${manifeste.fichier.taille} octets.`,
    );

    console.log('Restauration dans une base vierge :');
    const debutRestauration = performance.now();
    await mesurer('création de la base vierge', async () => {
      await administrer(`CREATE DATABASE ${BASES.cible}`);
      creees.push(BASES.cible);
    });
    const rapport = await restaurerPostgres({
      fichier: cheminSauvegarde(dossier, manifeste.nom),
      url: urlDeBase(ADMIN, BASES.cible),
      baseConfirmee: BASES.cible,
      cles: [cle],
      suivi,
    });
    const dureeRestauration = performance.now() - debutRestauration;
    console.log(`  ${rapport.tables} tables et ${rapport.lignes} lignes identiques au manifeste.`);

    console.log('Refus attendus :');
    await attendreRefus('base cible non vide', 'cible', () =>
      restaurerPostgres({
        fichier: cheminSauvegarde(dossier, manifeste.nom),
        url: urlDeBase(ADMIN, BASES.cible),
        baseConfirmee: BASES.cible,
        cles: [cle],
      }),
    );
    await attendreRefus('mauvaise clé', 'cle', () =>
      restaurerPostgres({
        fichier: cheminSauvegarde(dossier, manifeste.nom),
        url: urlDeBase(ADMIN, BASES.cible),
        baseConfirmee: BASES.cible,
        cles: [autreCle],
      }),
    );
    await administrer(`CREATE DATABASE ${BASES.alteree}`);
    creees.push(BASES.alteree);
    const alteree = await copieAlteree(manifeste, dossier, dossierAltere);
    await attendreRefus('fichier altéré, manifeste recalculé', 'integrite', () =>
      restaurerPostgres({
        fichier: alteree,
        url: urlDeBase(ADMIN, BASES.alteree),
        baseConfirmee: BASES.alteree,
        cles: [cle],
      }),
    );
    const restes = await tablesDe(urlDeBase(ADMIN, BASES.alteree));
    if (restes !== 0) throw new Error('La base visée par le fichier altéré n’est pas restée vierge.');
    console.log('  la base visée par le fichier altéré est restée vierge.');
    await rm(cheminManifeste(dossierAltere, manifeste.nom), { force: true });

    console.log('Bilan :');
    console.log(`  sauvegarde complète      ${(dureeSauvegarde / 1000).toFixed(2)} s`);
    console.log(`  restauration vérifiée    ${(dureeRestauration / 1000).toFixed(2)} s`);
    const conforme = dureeRestauration < RTO_MS;
    console.log(
      `Exercice réussi : restauration complète et vérifiée en ${(dureeRestauration / 1000).toFixed(2)} s pour ${lignes} lignes (objectif de reprise : 4 h${conforme ? ', respecté' : ', DÉPASSÉ'}).`,
    );
    if (!conforme) process.exitCode = 1;
  } finally {
    await rm(dossier, { recursive: true, force: true });
    await rm(dossierAltere, { recursive: true, force: true });
    if (!garder) {
      for (const base of creees.reverse()) await administrer(`DROP DATABASE IF EXISTS ${base}`);
    } else if (creees.length > 0) {
      console.log(`Bases gardées pour examen : ${creees.join(', ')}.`);
    }
  }
}

try {
  await principal();
} catch (erreur) {
  console.error(`Exercice en échec : ${erreur instanceof Error ? erreur.message : 'erreur inconnue'}`);
  process.exitCode = 1;
}
