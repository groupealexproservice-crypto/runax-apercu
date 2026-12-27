#!/usr/bin/env node
/**
 * Contrôle d’intégrité du schéma : l’ensemble des versions de db/migrations
 * doit être exactement celui de schema_migrations. Un MAX seul ne suffit pas :
 * un trou, une table vide ou une migration absente fait échouer le contrôle.
 */
import { readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DOSSIER = join(dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migrations');
const NOM = /^(\d{4})_[a-z0-9_]+\.sql$/;

export function versionsDepuisNoms(noms) {
  const versions = [];
  for (const nom of [...noms].filter((f) => f.endsWith('.sql')).sort()) {
    const correspondance = NOM.exec(nom);
    if (!correspondance) {
      throw new Error(`Nom de migration non conforme : ${nom}`);
    }
    versions.push(correspondance[1]);
  }
  return versions;
}

export async function versionsAttendues(dossier = DOSSIER) {
  return versionsDepuisNoms(await readdir(dossier));
}

export function controlerSchemaMigrations(attendues, appliquees) {
  const erreurs = [];
  if (attendues.length === 0) erreurs.push('Aucune migration dans db/migrations.');
  if (appliquees.length === 0) erreurs.push('schema_migrations est vide.');
  if (attendues.length !== appliquees.length) {
    erreurs.push(`Nombre de migrations : ${appliquees.length} appliquée(s), ${attendues.length} attendue(s).`);
  }
  const jeuAttendu = new Set(attendues);
  const jeuApplique = new Set(appliquees);
  for (const version of attendues) {
    if (!jeuApplique.has(version)) erreurs.push(`Migration absente de schema_migrations : ${version}.`);
  }
  for (const version of appliquees) {
    if (!jeuAttendu.has(version)) erreurs.push(`Version inconnue dans schema_migrations : ${version}.`);
  }
  for (let rang = 0; rang < attendues.length; rang += 1) {
    const attendue = String(rang + 1).padStart(4, '0');
    if (attendues[rang] !== attendue) {
      erreurs.push(`Trou dans db/migrations : ${attendue} attendue, ${attendues[rang] ?? 'aucune'} lue.`);
    }
  }
  return { ok: erreurs.length === 0, erreurs, attendues, appliquees };
}

async function lireStdin() {
  const morceaux = [];
  for await (const morceau of process.stdin) morceaux.push(morceau);
  return Buffer.concat(morceaux).toString('utf8');
}

export async function executerControle(appliqueesBrutes, dossier = DOSSIER) {
  const appliquees = appliqueesBrutes
    .split(/\r?\n/)
    .map((ligne) => ligne.trim())
    .filter(Boolean);
  const attendues = await versionsAttendues(dossier);
  return controlerSchemaMigrations(attendues, appliquees);
}

const lanceDirectement = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (lanceDirectement) {
  const resultat = await executerControle(await lireStdin());
  console.log(`migrations_attendues=${resultat.attendues.join(',')}`);
  console.log(`migrations_appliquees=${resultat.appliquees.join(',')}`);
  if (!resultat.ok) {
    for (const erreur of resultat.erreurs) console.error(erreur);
    process.exit(1);
  }
  console.log('schema_migrations : ensemble complet, sans trou.');
}
