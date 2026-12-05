// Sauvegarde cohérente : copie de la base par VACUUM INTO (instantané complet, même en mode WAL,
// sans arrêter le serveur) puis copie des photos. Vérification : contrôle d'intégrité et décomptes.
// Aucun secret n'est copié : les clés sont dans l'environnement, jamais dans le dossier de données.
import { DatabaseSync } from 'node:sqlite';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';

export function sauvegarder(dossierDonnees, destination) {
  const source = path.join(dossierDonnees, 'runax.sqlite');
  if (!existsSync(source)) throw new Error(`Base introuvable : ${source}`);
  if (existsSync(path.join(destination, 'runax.sqlite'))) throw new Error('La destination contient déjà une sauvegarde : choisis un dossier vide.');
  mkdirSync(destination, { recursive: true });
  const db = new DatabaseSync(source);
  try { db.exec(`VACUUM INTO '${path.join(destination, 'runax.sqlite').replace(/'/g, "''")}'`); } finally { db.close(); }
  const photos = path.join(dossierDonnees, 'photos');
  if (existsSync(photos)) cpSync(photos, path.join(destination, 'photos'), { recursive: true });
  return verifierSauvegarde(destination);
}

/** Ouvre la copie en lecture seule : intégrité SQLite, nombre de comptes, de sorties et de photos. */
export function verifierSauvegarde(dossier) {
  const db = new DatabaseSync(path.join(dossier, 'runax.sqlite'), { readOnly: true });
  try {
    const integrite = db.prepare('PRAGMA integrity_check').get().integrity_check;
    const n = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
    const photos = existsSync(path.join(dossier, 'photos')) ? readdirSync(path.join(dossier, 'photos')).length : 0;
    return { integrite, utilisateurs: n('utilisateurs'), activites: n('activites'), photos, ok: integrite === 'ok' };
  } finally { db.close(); }
}

export function supprimerSauvegarde(dossier) { rmSync(dossier, { recursive: true, force: true }); }
