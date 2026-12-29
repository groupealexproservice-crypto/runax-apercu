#!/usr/bin/env node
/**
 * Contrôle de démarrage du serveur (A1, 1re partie ; stockage : A2), sur la version construite par `npm run build`.
 *
 * Lance `next start` plusieurs fois avec des configurations différentes et vérifie que :
 * - en production, une adresse publique absente ou en http arrête le serveur (lib/plateforme.ts) ;
 * - en production, une configuration de courriel incomplète ou interdite arrête le serveur (code 1) avant toute
 *   réponse ;
 * - en production, un stockage oublié arrête le serveur : les comptes iraient dans un fichier local ;
 * - une configuration de production complète n'est arrêtée que par sa base injoignable ; avec une base migrée, elle démarre
 *   et la page d'accueil répond ;
 * - hors production, le mode console démarre et l'avertissement « aucun message ne part » s'affiche ;
 * - un stockage inconnu, PostgreSQL sans chaîne de connexion, ou une base qui ne répond pas arrêtent le serveur ;
 * - un âge minimal hors de 13 à 16 ans, ou un pays inconnu, arrête le serveur (conformité, C1) ;
 * - avec RUNAX_VERIF_DATABASE_URL (base locale ou service de la CI) : une base migrée démarre, une base sans
 *   migration arrête le serveur. Sans cette variable, ces cas sont sautés, sauf si RUNAX_EXIGER_POSTGRES=1 :
 *   l'absence de base est alors une erreur ;
 * - la valeur du mot de passe n'apparaît jamais dans la sortie du serveur.
 *
 * Les identifiants sont fictifs et aucun message n'est envoyé : la connexion SMTP ne s'ouvre qu'au premier envoi,
 * et aucune page ne déclenche d'envoi. Chaque essai utilise un dossier de données temporaire, supprimé à la fin.
 * La base PostgreSQL n'est que lue : aucun cas n'y écrit (les tâches planifiées sont arrêtées,
 * RUNAX_TACHES_INTERVALLE_S=0).
 *
 * Utilisation : npm run build && npm run verif:demarrage
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';

const NEXT = join('node_modules', 'next', 'dist', 'bin', 'next');
const DELAI_MS = 60_000;
const MOT_DE_PASSE_FICTIF = 'valeur-fictive-jamais-affichee';

// Variables neutralisées : l'environnement de la machine ne doit pas influencer les essais.
// Une valeur vide vaut « absente » pour la configuration (lib/serveur/courriel/configuration.ts).
const NEUTRES = Object.fromEntries(
  [
    'RUNAX_ENVIRONNEMENT',
    'NEXT_PUBLIC_SITE_URL',
    'RUNAX_DOMAINE_PRINCIPAL',
    'RUNAX_COURRIEL_MODE',
    'RUNAX_COURRIEL_EXPEDITEUR',
    'RUNAX_COURRIEL_DOMAINES_AUTORISES',
    'RUNAX_SMTP_HOTE',
    'RUNAX_SMTP_PORT',
    'RUNAX_SMTP_SECURITE',
    'RUNAX_SMTP_UTILISATEUR',
    'RUNAX_SMTP_MOT_DE_PASSE',
    'RUNAX_STOCKAGE',
    'RUNAX_DATABASE_URL',
    'RUNAX_AGE_MINIMUM_PAR_PAYS',
    'RUNAX_AGE_MINIMUM_AUTRES',
    'RUNAX_PREPRODUCTION',
    'STRIPE_PAYMENTS_ENABLED',
    'SHOPIFY_CHECKOUT_ENABLED',
    'SHOPIFY_PRODUIT_PUBLIE',
    'SHOPIFY_PLAN_MENSUEL_VERIFIE',
    'NEXT_PUBLIC_INDEXABLE',
    'CONTACT_EMAIL',
    'PRIVACY_OFFICER_NAME',
    'PRIVACY_OFFICER_EMAIL',
  ].map((nom) => [nom, '']),
);
// Tâches planifiées arrêtées (file des courriels, purges) : aucun cas n'écrit dans la base ni n'envoie de message.
NEUTRES.RUNAX_TACHES_INTERVALLE_S = '0';

// Port 1 : aucun serveur n'y écoute, la connexion est refusée tout de suite.
const BASE_INJOIGNABLE = {
  RUNAX_STOCKAGE: 'postgres',
  RUNAX_DATABASE_URL: `postgresql://runax:${MOT_DE_PASSE_FICTIF}@127.0.0.1:1/runax_test`,
};
const PRODUCTION_COMPLETE = {
  ...BASE_INJOIGNABLE,
  RUNAX_ENVIRONNEMENT: 'production',
  RUNAX_COURRIEL_MODE: 'smtp',
  NEXT_PUBLIC_SITE_URL: 'https://www.runax.example',
  RUNAX_COURRIEL_EXPEDITEUR: 'RUNAX <ne-pas-repondre@courriel.runax.example>',
  RUNAX_SMTP_HOTE: 'email-smtp.ca-central-1.amazonaws.com',
  RUNAX_SMTP_UTILISATEUR: 'identifiant-fictif',
  RUNAX_SMTP_MOT_DE_PASSE: MOT_DE_PASSE_FICTIF,
  RUNAX_CLE_SECOND_FACTEUR: Buffer.alloc(32, 1).toString('base64'),
  CONTACT_EMAIL: 'bonjour@runax.example',
  PRIVACY_OFFICER_NAME: 'Personne fictive',
  PRIVACY_OFFICER_EMAIL: 'vie-privee@runax.example',
};

const REFUS_IDENTITE = 'Identité de la plateforme refusée';
const REFUS_COURRIEL = 'Configuration des courriels refusée';
const REFUS_STOCKAGE = 'Configuration du stockage refusée';
const REFUS_BASE = 'Base PostgreSQL refusée';
const REFUS_AGES = 'Âges minimaux refusés';
const REFUS_LANGUES = 'Langues refusées';
const REFUS_CONTACTS = 'Contacts refusés';
const REFUS = [REFUS_IDENTITE, REFUS_COURRIEL, REFUS_STOCKAGE, REFUS_BASE, REFUS_AGES, REFUS_LANGUES, REFUS_CONTACTS];

const URL_VERIF = process.env.RUNAX_VERIF_DATABASE_URL?.trim() || null;
if (URL_VERIF === null && process.env.RUNAX_EXIGER_POSTGRES === '1') {
  console.error('RUNAX_VERIF_DATABASE_URL est absente alors que RUNAX_EXIGER_POSTGRES=1 : cas PostgreSQL impossibles.');
  process.exit(1);
}

/** La même base, limitée à un schéma qui n'existe pas : aucune migration n'y est visible. */
function urlSansMigration(url) {
  return `${url}${url.includes('?') ? '&' : '?'}options=${encodeURIComponent('-c search_path=runax_verif_schema_absent')}`;
}

const CAS = [
  { nom: 'production sans configuration de courriel', env: { RUNAX_ENVIRONNEMENT: 'production' }, attendu: 'refus' },
  {
    nom: 'production en mode console',
    env: { ...PRODUCTION_COMPLETE, RUNAX_COURRIEL_MODE: 'console' },
    attendu: 'refus',
  },
  {
    nom: 'production vers un hôte SMTP local',
    env: { ...PRODUCTION_COMPLETE, RUNAX_SMTP_HOTE: 'localhost' },
    attendu: 'refus',
  },
  {
    nom: 'production avec la liste blanche des essais',
    env: { ...PRODUCTION_COMPLETE, RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test' },
    attendu: 'refus',
  },
  {
    nom: 'production avec le domaine principal comme expéditeur',
    env: { ...PRODUCTION_COMPLETE, RUNAX_COURRIEL_EXPEDITEUR: 'RUNAX <bonjour@runax.example>' },
    attendu: 'refus',
  },
  {
    nom: 'production sans adresse publique',
    env: { ...PRODUCTION_COMPLETE, NEXT_PUBLIC_SITE_URL: '' },
    attendu: 'refus',
    refus: REFUS_IDENTITE,
  },
  {
    nom: 'production avec une adresse publique en http',
    env: { ...PRODUCTION_COMPLETE, NEXT_PUBLIC_SITE_URL: 'http://www.runax.example' },
    attendu: 'refus',
    refus: REFUS_IDENTITE,
  },
  {
    nom: 'production sans adresse de contact',
    env: { ...PRODUCTION_COMPLETE, CONTACT_EMAIL: '' },
    attendu: 'refus',
    refus: REFUS_CONTACTS,
  },
  {
    nom: 'essai en mode smtp sans liste blanche',
    env: {
      RUNAX_ENVIRONNEMENT: 'essai',
      RUNAX_COURRIEL_MODE: 'smtp',
      RUNAX_SMTP_HOTE: 'localhost',
      RUNAX_SMTP_PORT: '2525',
      RUNAX_SMTP_SECURITE: 'aucune',
    },
    attendu: 'refus',
  },
  {
    nom: 'production sans RUNAX_STOCKAGE',
    env: { ...PRODUCTION_COMPLETE, RUNAX_STOCKAGE: '', RUNAX_DATABASE_URL: '' },
    attendu: 'refus',
    refus: REFUS_STOCKAGE,
    seul: true,
  },
  {
    nom: 'production complète (identifiants fictifs), base injoignable',
    env: PRODUCTION_COMPLETE,
    attendu: 'refus',
    refus: REFUS_BASE,
    seul: true,
  },
  {
    nom: 'développement par défaut (mode console)',
    env: {},
    attendu: 'demarrage',
    sortieAttendue: 'Courriels en mode console',
  },
  { nom: 'stockage inconnu', env: { RUNAX_STOCKAGE: 'mysql' }, attendu: 'refus', refus: REFUS_STOCKAGE },
  {
    nom: 'langue inconnue (RUNAX_LANGUES=fr,eng)',
    env: { RUNAX_LANGUES: 'fr,eng' },
    attendu: 'refus',
    refus: REFUS_LANGUES,
  },
  {
    nom: 'anglais non publié par défaut',
    env: {},
    attendu: 'demarrage',
    chemin: '/en',
    statut: 404,
    // Next.js envoie toute page 404 dans sa coquille d'erreur, sans attribut lang : le navigateur l'affiche à partir
    // des données jointes à la réponse, où figure le titre (docs/decisions.md, « Interface en anglais »).
    contient: 'Page introuvable',
  },
  {
    nom: 'anglais publié (RUNAX_LANGUES=fr,en)',
    env: { RUNAX_LANGUES: 'fr,en' },
    attendu: 'demarrage',
    chemin: '/en',
    statut: 200,
    contient: 'lang="en-CA"',
  },
  {
    nom: 'âge minimal hors des bornes (12 ans)',
    env: { RUNAX_AGE_MINIMUM_PAR_PAYS: 'FR=12' },
    attendu: 'refus',
    refus: REFUS_AGES,
  },
  {
    nom: 'âge minimal pour un pays inconnu',
    env: { RUNAX_AGE_MINIMUM_PAR_PAYS: 'ZZ=16' },
    attendu: 'refus',
    refus: REFUS_AGES,
  },
  {
    nom: 'PostgreSQL sans chaîne de connexion',
    env: { RUNAX_STOCKAGE: 'postgres' },
    attendu: 'refus',
    refus: REFUS_STOCKAGE,
  },
  {
    nom: 'PostgreSQL injoignable (identifiants fictifs)',
    env: BASE_INJOIGNABLE,
    attendu: 'refus',
    refus: REFUS_BASE,
  },
  ...(URL_VERIF === null
    ? []
    : [
        {
          nom: 'production complète (identifiants fictifs), base migrée',
          env: { ...PRODUCTION_COMPLETE, RUNAX_DATABASE_URL: URL_VERIF },
          attendu: 'demarrage',
        },
        {
          nom: 'PostgreSQL migré',
          env: { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: URL_VERIF },
          attendu: 'demarrage',
        },
        {
          nom: 'PostgreSQL sans migration',
          env: { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: urlSansMigration(URL_VERIF) },
          attendu: 'refus',
          refus: REFUS_BASE,
          sortieAttendue: 'aucune migration appliquée',
        },
      ]),
];

function portLibre() {
  return new Promise((resoudre, rejeter) => {
    const serveur = createServer();
    serveur.once('error', rejeter);
    serveur.listen(0, '127.0.0.1', () => {
      const { port } = serveur.address();
      serveur.close(() => resoudre(port));
    });
  });
}

/** Démarre le serveur et rapporte ce qui arrive en premier : l'arrêt du processus ou une réponse HTTP. */
async function essayer(cas) {
  const port = await portLibre();
  const dossier = await mkdtemp(join(tmpdir(), 'runax-demarrage-'));
  const enfant = spawn(process.execPath, [NEXT, 'start', '-p', String(port), '-H', '127.0.0.1'], {
    env: { ...process.env, ...NEUTRES, ...cas.env, RUNAX_DATA_DIR: dossier, NEXT_TELEMETRY_DISABLED: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let sortie = '';
  enfant.stdout.on('data', (morceau) => (sortie += morceau));
  enfant.stderr.on('data', (morceau) => (sortie += morceau));
  const arret = new Promise((resoudre) => enfant.once('exit', (code, signal) => resoudre({ code, signal })));
  const arretAvant = (ms) => Promise.race([arret, attendre(ms).then(() => null)]);

  let resultat = { type: 'delai' };
  const limite = Date.now() + DELAI_MS;
  try {
    while (Date.now() < limite) {
      const fini = await arretAvant(400);
      if (fini) {
        resultat = { type: 'arret', ...fini };
        break;
      }
      let reponse;
      let corps;
      try {
        reponse = await fetch(`http://127.0.0.1:${port}${cas.chemin ?? '/'}`, { signal: AbortSignal.timeout(10_000) });
        corps = await reponse.text();
      } catch {
        continue; // serveur pas encore prêt, ou arrêté pendant la requête : le tour suivant le dira
      }
      // Si le contrôle ne tournait qu'à la première requête, le processus s'arrêterait maintenant.
      const finiApres = await arretAvant(1500);
      resultat = finiApres ? { type: 'arret', ...finiApres } : { type: 'reponse', statut: reponse.status, corps };
      break;
    }
  } finally {
    if (enfant.exitCode === null && enfant.signalCode === null) {
      enfant.kill('SIGTERM');
      if (!(await arretAvant(10_000))) enfant.kill('SIGKILL');
      await arret;
    }
    await rm(dossier, { recursive: true, force: true });
  }
  return { resultat, sortie };
}

function verdict(cas, { resultat, sortie }) {
  const problemes = [];
  if (sortie.includes(MOT_DE_PASSE_FICTIF)) problemes.push('la valeur du mot de passe apparaît dans la sortie');
  if (cas.attendu === 'refus') {
    const refus = cas.refus ?? REFUS_COURRIEL;
    if (resultat.type !== 'arret' || resultat.code !== 1) {
      problemes.push(`arrêt avec le code 1 attendu, obtenu : ${JSON.stringify(resultat)}`);
    }
    if (!sortie.includes(refus)) problemes.push(`message « ${refus} » absent`);
    for (const autre of cas.seul ? REFUS.filter((r) => r !== refus) : []) {
      if (sortie.includes(autre)) problemes.push(`message « ${autre} » inattendu`);
    }
  } else {
    const statut = cas.statut ?? 200;
    if (resultat.type !== 'reponse' || resultat.statut !== statut) {
      problemes.push(`réponse ${statut} attendue, obtenu : ${JSON.stringify({ ...resultat, corps: undefined })}`);
    } else if (cas.contient && !resultat.corps.includes(cas.contient)) {
      problemes.push(`« ${cas.contient} » absent de la page`);
    }
    for (const refus of REFUS) {
      if (sortie.includes(refus)) problemes.push(`message « ${refus} » inattendu`);
    }
  }
  if (cas.sortieAttendue && !sortie.includes(cas.sortieAttendue)) {
    problemes.push(`message « ${cas.sortieAttendue} » absent`);
  }
  return problemes;
}

if (!existsSync(join('.next', 'BUILD_ID'))) {
  console.error('Aucune version construite : lancez d’abord npm run build.');
  process.exit(1);
}

let echecs = 0;
for (const cas of CAS) {
  const debut = Date.now();
  const essai = await essayer(cas);
  const problemes = verdict(cas, essai);
  const duree = ((Date.now() - debut) / 1000).toFixed(1);
  const obtenu =
    essai.resultat.type === 'arret'
      ? `arrêt (code ${essai.resultat.code})`
      : essai.resultat.type === 'reponse'
        ? `démarre, ${cas.chemin ?? '/'} répond ${essai.resultat.statut}`
        : 'aucune réponse dans le délai';
  if (problemes.length === 0) {
    console.log(`✓ ${cas.nom} : ${obtenu} (${duree} s)`);
  } else {
    echecs += 1;
    console.log(`✗ ${cas.nom} : ${problemes.join(' ; ')} (${duree} s)`);
    console.log(essai.sortie.replaceAll(MOT_DE_PASSE_FICTIF, '[masqué]').trim().replace(/^/gm, '    | '));
  }
}

if (URL_VERIF === null) console.log('\nCas sur une base réelle sautés : RUNAX_VERIF_DATABASE_URL absente.');
console.log(echecs === 0 ? `\n${CAS.length} cas sur ${CAS.length} conformes.` : `\n${echecs} cas non conformes.`);
process.exit(echecs === 0 ? 0 : 1);
