#!/usr/bin/env node
/**
 * Applique les migrations à la fin du build de l'aperçu hébergé, quand la plateforme a posé DATABASE_URL.
 * Hors de cet hébergement, ou tant que la base n'est pas encore posée, le script ne fait rien et réussit.
 * La chaîne de connexion n'est jamais affichée.
 */
import pg from 'pg';
import { appliquerMigrations } from './moteur-migrations.mjs';

const heberge = (process.env.CURSOR_APP_ID?.trim() ?? '') !== '';
const url = process.env.DATABASE_URL_UNPOOLED?.trim() || process.env.DATABASE_URL?.trim() || '';
if (!heberge || url === '') {
  console.log('Migrations de l’aperçu : rien à faire hors hébergement, ou base pas encore posée.');
  process.exit(0);
}
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error('Migrations de l’aperçu arrêtées : la chaîne doit commencer par postgres:// ou postgresql://.');
  process.exit(1);
}

const client = new pg.Client({
  connectionString: url,
  application_name: 'runax-migrations',
  connectionTimeoutMillis: 10_000,
});
try {
  await client.connect();
  const resultat = await appliquerMigrations(client);
  const detail = resultat.appliquees.length > 0 ? resultat.appliquees.join(', ') : 'aucune (base déjà à jour)';
  console.log(`Migrations de l’aperçu : ${resultat.dejaEnPlace} déjà en place ; appliquée(s) : ${detail}.`);
} catch (erreur) {
  console.error(`Migrations de l’aperçu arrêtées : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
