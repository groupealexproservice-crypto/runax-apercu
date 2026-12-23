/**
 * Moteur des migrations PostgreSQL, sans la ligne de commande ni la sauvegarde.
 * Le serveur Next l'importe : aucun chemin n'est une URL de module, pour que la compilation
 * n'essaie pas d'embarquer le dossier db/migrations. Les fichiers SQL sont lus sur disque.
 */
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as attendre } from 'node:timers/promises';

export const DOSSIER_MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migrations');

/** Clé du verrou consultatif propre aux migrations RUNAX (valeur arbitraire, fixe). */
const CLE_VERROU = 726_120_260;
const DELAI_VERROU_MS = 60_000;
const NOM_FICHIER = /^(\d{4})_[a-z0-9_]+\.sql$/;
const CONTROLE_TRANSACTION = /^\s*(BEGIN|COMMIT|ROLLBACK|START\s+TRANSACTION|END)\b/im;

/** Lit et vérifie les migrations du dossier : noms conformes, numéros consécutifs depuis 0001. */
export async function lireMigrations(dossier = DOSSIER_MIGRATIONS) {
  const fichiers = (await readdir(/*turbopackIgnore: true*/ dossier)).filter((f) => f.endsWith('.sql')).sort();
  const migrations = [];
  for (const [rang, fichier] of fichiers.entries()) {
    const correspondance = NOM_FICHIER.exec(fichier);
    if (!correspondance)
      throw new Error(`Nom de migration non conforme : ${fichier} (attendu : 0001_description.sql).`);
    const version = correspondance[1];
    if (Number(version) !== rang + 1) {
      throw new Error(`Numérotation des migrations interrompue à ${fichier} : version ${rang + 1} attendue.`);
    }
    // Fins de ligne normalisées : une extraction Windows (CRLF) ne change pas la somme de contrôle.
    const sql = (await readFile(/*turbopackIgnore: true*/ join(dossier, fichier), 'utf8')).replaceAll('\r\n', '\n');
    if (CONTROLE_TRANSACTION.test(sql)) {
      throw new Error(`La migration ${fichier} gère elle-même une transaction : retirez BEGIN, COMMIT ou ROLLBACK.`);
    }
    migrations.push({ version, nom: fichier, sql, somme: createHash('sha256').update(sql).digest('hex') });
  }
  return migrations;
}

async function verrouiller(client, delaiMs) {
  const limite = Date.now() + delaiMs;
  for (;;) {
    const { rows } = await client.query('SELECT pg_try_advisory_lock($1) AS obtenu', [CLE_VERROU]);
    if (rows[0]?.obtenu === true) return;
    if (Date.now() > limite)
      throw new Error('Une autre exécution des migrations garde le verrou : réessayez plus tard.');
    await attendre(100);
  }
}

async function creerTableDeSuivi(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version text PRIMARY KEY,
      nom text NOT NULL,
      somme_controle text NOT NULL,
      appliquee_le timestamptz NOT NULL DEFAULT now()
    )`);
}

/** Compare la base au dépôt. Lève une erreur si une migration appliquée a changé ou n'existe plus dans le dépôt. */
async function etatDe(client, migrations) {
  const { rows } = await client.query('SELECT version, nom, somme_controle FROM schema_migrations ORDER BY version');
  for (const ligne of rows) {
    const migration = migrations.find((m) => m.version === ligne.version);
    if (!migration) {
      throw new Error(`La base contient la migration ${ligne.nom}, absente du dépôt : rien n'a été appliqué.`);
    }
    if (migration.somme !== ligne.somme_controle) {
      throw new Error(`La migration ${migration.nom} a été modifiée après son application : rien n'a été appliqué.`);
    }
  }
  const appliquees = new Set(rows.map((l) => l.version));
  return { appliquees, enAttente: migrations.filter((m) => !appliquees.has(m.version)) };
}

/**
 * Applique les migrations en attente au schéma courant de `client` (un pg.Client ou un client de pg.Pool).
 * Renvoie le schéma visé, les migrations appliquées par cet appel et le nombre de migrations déjà en place.
 */
export async function appliquerMigrations(
  client,
  { dossier = DOSSIER_MIGRATIONS, delaiVerrouMs = DELAI_VERROU_MS } = {},
) {
  const migrations = await lireMigrations(dossier);
  await verrouiller(client, delaiVerrouMs);
  try {
    const schema = (await client.query('SELECT current_schema() AS schema')).rows[0]?.schema ?? null;
    if (schema === null) throw new Error('Aucun schéma courant : vérifiez le search_path de la connexion.');
    await creerTableDeSuivi(client);
    const { appliquees, enAttente } = await etatDe(client, migrations);
    const nouvelles = [];
    for (const migration of enAttente) {
      await client.query('BEGIN');
      try {
        await client.query(migration.sql);
        await client.query('INSERT INTO schema_migrations (version, nom, somme_controle) VALUES ($1, $2, $3)', [
          migration.version,
          migration.nom,
          migration.somme,
        ]);
        await client.query('COMMIT');
      } catch (erreur) {
        await client.query('ROLLBACK');
        throw new Error(`La migration ${migration.nom} a échoué et a été annulée : ${erreur.message}`, {
          cause: erreur,
        });
      }
      nouvelles.push(migration.nom);
    }
    return { schema, appliquees: nouvelles, dejaEnPlace: appliquees.size };
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [CLE_VERROU]);
  }
}

/** Vérifie sans rien appliquer. Renvoie les migrations en attente (vide si la base est à jour). */
export async function verifierMigrations(client, { dossier = DOSSIER_MIGRATIONS } = {}) {
  const migrations = await lireMigrations(dossier);
  const existe = await client.query("SELECT to_regclass('schema_migrations') IS NOT NULL AS existe");
  if (existe.rows[0]?.existe !== true) return migrations.map((m) => m.nom);
  const { enAttente } = await etatDe(client, migrations);
  return enAttente.map((m) => m.nom);
}
