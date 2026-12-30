#!/usr/bin/env node
/**
 * Commandes de préproduction. Aucun déploiement, aucun paiement, aucun secret affiché.
 * Refuse la production et runax.ca.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { controlerPile, PILE_SERVEUR, reglagesServeur } from './preproduction-serveur.mjs';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const commande = process.argv[2] ?? '';

function texte(nom) {
  return (process.env[nom] ?? '').trim();
}

function drapeau(nom) {
  return texte(nom).toLowerCase() === 'true';
}

function environnement() {
  return texte('RUNAX_ENVIRONNEMENT').toLowerCase() || 'developpement';
}

function hotePublic() {
  const brut = texte('NEXT_PUBLIC_SITE_URL');
  if (brut === '') return '';
  try {
    // Le point final désigne le même hôte (lib/domain/hotes.ts).
    return new URL(brut).hostname.toLowerCase().replace(/\.+$/, '');
  } catch {
    return '';
  }
}

function refuseProduction() {
  const erreurs = [];
  if (environnement() === 'production') erreurs.push('RUNAX_ENVIRONNEMENT=production est interdit ici.');
  if (drapeau('STRIPE_PAYMENTS_ENABLED')) erreurs.push('STRIPE_PAYMENTS_ENABLED doit rester faux.');
  if (drapeau('SHOPIFY_CHECKOUT_ENABLED')) erreurs.push('SHOPIFY_CHECKOUT_ENABLED doit rester faux.');
  if (drapeau('NEXT_PUBLIC_INDEXABLE')) erreurs.push('NEXT_PUBLIC_INDEXABLE doit rester faux.');
  const hote = hotePublic();
  if (hote === 'runax.ca' || hote === 'www.runax.ca') erreurs.push('Cette commande ne vise pas runax.ca.');
  return erreurs;
}

function fichiersAttendus() {
  return [
    'infra/preproduction/Dockerfile',
    'infra/preproduction/compose.yml',
    PILE_SERVEUR,
    'infra/preproduction/env.example',
    '.github/workflows/preproduction-compose.yml',
    'docs/preproduction/README.md',
    'docs/preproduction/hebergement.md',
    'docs/preproduction/serveur-existant.md',
    'docs/preproduction/commercialisation.md',
    'docs/preproduction/registre-decisions.md',
    'docs/preproduction/sante.md',
    'docs/preproduction/integrations.md',
    'docs/preproduction/facturation.md',
    'docs/preproduction/surveillance.md',
    'docs/preproduction/coaching-droits.md',
    'docs/sauvegardes.md',
  ];
}

function verifier() {
  const erreurs = refuseProduction();
  for (const relatif of fichiersAttendus()) {
    if (!existsSync(join(racine, relatif))) erreurs.push(`Fichier manquant : ${relatif}`);
  }
  const exemple = readFileSync(join(racine, '.env.example'), 'utf8');
  for (const nom of [
    'STRIPE_PAYMENTS_ENABLED=false',
    'SHOPIFY_CHECKOUT_ENABLED=false',
    'SHOPIFY_PRODUIT_PUBLIE=false',
    'SHOPIFY_PLAN_MENSUEL_VERIFIE=false',
  ]) {
    if (!exemple.includes(nom)) erreurs.push(`.env.example doit contenir ${nom}.`);
  }
  const compose = readFileSync(join(racine, 'infra/preproduction/compose.yml'), 'utf8');
  if (compose.includes('runax.ca')) erreurs.push('compose.yml ne doit pas citer runax.ca.');
  if (!compose.includes('migrate:')) erreurs.push('compose.yml doit déclarer le service migrate.');
  for (const drapeauFerme of [
    "STRIPE_PAYMENTS_ENABLED: 'false'",
    "SHOPIFY_CHECKOUT_ENABLED: 'false'",
    "SHOPIFY_PRODUIT_PUBLIE: 'false'",
    "SHOPIFY_PLAN_MENSUEL_VERIFIE: 'false'",
  ]) {
    if (!compose.includes(drapeauFerme)) erreurs.push(`compose.yml doit garder ${drapeauFerme}.`);
  }
  if (existsSync(join(racine, PILE_SERVEUR))) {
    for (const erreur of controlerPile(readFileSync(join(racine, PILE_SERVEUR), 'utf8'))) {
      erreurs.push(`${PILE_SERVEUR} : ${erreur}`);
    }
  }
  const workflow = readFileSync(join(racine, '.github/workflows/preproduction-compose.yml'), 'utf8');
  if (!workflow.includes('infra/preproduction/compose.yml')) {
    erreurs.push('Le workflow de préproduction doit viser infra/preproduction/compose.yml.');
  }
  if (!workflow.includes('playwright.preprod.config.ts')) {
    erreurs.push('Le workflow de préproduction doit lancer les parcours navigateur contre la pile compose.');
  }
  if (!workflow.includes('preprod:sauvegarder') || !workflow.includes('runax_preprod_restore')) {
    erreurs.push('Le workflow de préproduction doit sauvegarder puis restaurer vers une base vierge.');
  }
  if (!workflow.includes('sauvegarde:controler')) {
    erreurs.push('Le workflow de préproduction doit contrôler la fraîcheur de la sauvegarde.');
  }
  if (!workflow.includes('preprod:retour')) {
    erreurs.push('Le workflow de préproduction doit rappeler le retour arrière, sans déploiement.');
  }
  if (!workflow.includes('verifier-schema-migrations.mjs')) {
    erreurs.push('Le workflow de préproduction doit contrôler l’ensemble des migrations, pas seulement MAX(version).');
  }
  const image = readFileSync(join(racine, 'infra/preproduction/Dockerfile'), 'utf8');
  if (!image.includes('postgresql-client-16')) {
    erreurs.push('L’image de préproduction doit installer postgresql-client-16 pour les sauvegardes.');
  }
  if (erreurs.length > 0) {
    for (const erreur of erreurs) console.error(erreur);
    process.exit(1);
  }
  console.log('Préproduction : fichiers présents, paiements fermés, runax.ca hors cible.');
}

function lancerNpm(script, extra = []) {
  const resultat = spawnSync('npm', ['run', script, '--', ...extra], {
    cwd: racine,
    stdio: 'inherit',
    env: process.env,
  });
  process.exit(resultat.status ?? 1);
}

function sauvegarder() {
  const erreurs = refuseProduction();
  if (erreurs.length > 0) {
    for (const erreur of erreurs) console.error(erreur);
    process.exit(1);
  }
  lancerNpm('sauvegarde:creer', ['--raison', 'manuelle']);
}

function restaurer() {
  const erreurs = refuseProduction();
  if (texte('RUNAX_RESTAURATION_DATABASE_URL') === '' && !process.argv.includes('--vers-dossier')) {
    erreurs.push('RUNAX_RESTAURATION_DATABASE_URL doit désigner une base vierge.');
  }
  if (erreurs.length > 0) {
    for (const erreur of erreurs) console.error(erreur);
    process.exit(1);
  }
  lancerNpm('sauvegarde:restaurer', process.argv.slice(3));
}

function retour() {
  const erreurs = refuseProduction();
  const commit = process.argv.includes('--commit') ? process.argv[process.argv.indexOf('--commit') + 1] : '';
  if (!commit) erreurs.push('Indiquer --commit <empreinte> de la version à redéployer.');
  if (erreurs.length > 0) {
    for (const erreur of erreurs) console.error(erreur);
    process.exit(1);
  }
  console.log('Retour arrière de préproduction, sans exécution automatique :');
  console.log(`1. Comparer les migrations : git diff --name-only ${commit} HEAD -- db/migrations`);
  console.log(
    '   Un seul fichier de différence : pas de retour possible. Garder la base et livrer une nouvelle version',
  );
  console.log('   (docs/operations/retour-application.md). Une copie restaurée reste fermée (SEC-P0-B).');
  console.log('2. Aucune différence : arrêter l’application de préproduction.');
  console.log(`3. Redéployer le commit ${commit} sur l’hébergeur de préproduction seulement.`);
  console.log('4. Vérifier /api/sante. Ne pas toucher runax.ca, le DNS ni la boutique Shopify.');
}

function option(nom) {
  const rang = process.argv.indexOf(`--${nom}`);
  return rang === -1 ? undefined : process.argv[rang + 1];
}

/** Écrit les réglages de la pile sur un serveur existant. Les secrets ne vont qu'à l'écran : ne pas les enregistrer ici. */
function reglages() {
  const { erreurs, variables, utilisateur, motDePasse } = reglagesServeur({
    commit: option('commit'),
    hote: option('hote'),
    reseau: option('reseau'),
    resolveur: option('resolveur'),
    utilisateur: option('utilisateur'),
  });
  if (variables === null) {
    for (const erreur of erreurs) console.error(erreur);
    process.exit(1);
  }
  for (const [nom, valeur] of Object.entries(variables)) console.log(`${nom}=${valeur}`);
  console.error(
    `\nMot de passe du site, à garder dans un gestionnaire de mots de passe : ${utilisateur} / ${motDePasse}`,
  );
  console.error('Il n’est écrit nulle part ailleurs. Rien n’a été installé.');
}

if (commande === 'verifier') verifier();
else if (commande === 'reglages') reglages();
else if (commande === 'sauvegarder') sauvegarder();
else if (commande === 'restaurer') restaurer();
else if (commande === 'retour') retour();
else if (commande === 'surveillance') {
  const erreurs = refuseProduction();
  if (erreurs.length > 0) {
    for (const erreur of erreurs) console.error(erreur);
    process.exit(1);
  }
  console.log('Surveillance de préproduction, sans planification réelle :');
  console.log('- santé : npm run preprod:sante -- --url <origine de préproduction> (toutes les 5 minutes)');
  console.log('- sauvegardes : npm run sauvegarde:controler -- --alerter (toutes les heures)');
  console.log('- copie : npm run preprod:sauvegarder (chaque jour)');
  console.log('Aucune tâche cron n’est installée. runax.ca n’est pas visé.');
} else if (commande === 'sante') {
  const resultat = spawnSync('npm', ['run', 'preprod:sante', '--', ...process.argv.slice(3)], {
    cwd: racine,
    stdio: 'inherit',
    env: process.env,
  });
  process.exit(resultat.status ?? 1);
} else {
  console.error(
    'Usage : node scripts/preproduction.mjs verifier|reglages|sauvegarder|restaurer|retour|sante|surveillance',
  );
  process.exit(1);
}
