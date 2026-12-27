#!/usr/bin/env node
/**
 * Applique les migrations à la fin du build de l'aperçu hébergé, quand la plateforme a posé DATABASE_URL.
 * Hors de cet hébergement, ou tant que la base n'est pas encore posée, le script ne fait rien et réussit.
 * La chaîne de connexion n'est jamais affichée.
 */
import pg from 'pg';
import { choixMigrationApercu } from './choix-base-apercu.mjs';
import { appliquerMigrations } from './moteur-migrations.mjs';

const choix = choixMigrationApercu(process.env);
if (choix.action === 'rien') {
  console.log(choix.message);
  process.exit(0);
}
if (choix.action === 'refus') {
  console.error(`Migrations de l’aperçu arrêtées : ${choix.message}`);
  process.exit(1);
}
const url = choix.url;

let client;
try {
  client = new pg.Client({
    connectionString: url,
    application_name: 'runax-migrations',
    connectionTimeoutMillis: 10_000,
  });
  await client.connect();
  const resultat = await appliquerMigrations(client);
  const detail = resultat.appliquees.length > 0 ? resultat.appliquees.join(', ') : 'aucune (base déjà à jour)';
  console.log(`Migrations de l’aperçu : ${resultat.dejaEnPlace} déjà en place ; appliquée(s) : ${detail}.`);
} catch {
  // Les erreurs de pilotes/parseurs peuvent contenir une URL ou un secret. Ne jamais restituer leur message brut.
  console.error(
    'Migrations de l’aperçu arrêtées : échec de connexion ou de migration. Vérifier la configuration et le schéma.',
  );
  process.exitCode = 1;
} finally {
  await client?.end().catch(() => {});
}
