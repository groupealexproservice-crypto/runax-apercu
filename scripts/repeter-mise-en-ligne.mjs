#!/usr/bin/env node
/**
 * Répétition d'une mise en ligne, entière et chronométrée, sur ce poste et sur des bases jetables.
 *
 *   RUNAX_REPETITION_DATABASE_URL=postgres://postgres@localhost:5432/postgres \
 *     node scripts/repeter-mise-en-ligne.mjs --commit <sha> --precedent <sha>
 *
 *   --dossier <chemin>       où construire et garder les deux versions, hors du dépôt (défaut : dossier temporaire)
 *   --construire-seulement   s'arrête après la construction ; elle est reprise telle quelle au passage suivant
 *   --installer              npm ci dans chaque version, même si ses dépendances sont celles d'ici
 *   --json <fichier>         écrit aussi le relevé des étapes et des durées
 *
 * Ce qui est joué, dans l'ordre d'une vraie mise en ligne :
 *  1. la source exacte de chaque commit (git archive), puis sa construction, avec RUNAX_COMMIT ;
 *  2. la version précédente en service : base vide, migrations, données fictives, démarrage, santé ;
 *  3. la mise à jour : copie chiffrée avant migration, migrations, démarrage en configuration de production derrière une
 *     façade HTTPS qui joue l'hébergeur, contrôle de scripts/verifier-mise-en-ligne.mjs comme si l'adresse était
 *     https://runax.ca, puis une personne fictive : inscription, sortie, export, suppression ;
 *  4. une copie chiffrée, son contrôle, sa restauration dans une base isolée, comparée table par table, que le serveur
 *     refuse d'ouvrir (quarantaine, SEC-P0-B) ;
 *  5. le retour à la version précédente sur la base en service : possible si le schéma n'a pas changé, refusé sinon
 *     (docs/operations/retour-application.md).
 *
 * Rien ne sort de ce poste : base locale exigée, adresse visée 127.0.0.1, tâches arrêtées (aucun courriel ne part,
 * instrumentation.ts). Le script ne supprime que les deux bases qu'il a créées, et refuse de commencer si l'une existe.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { certificatDEssai, ouvrirFacade, relayerVers } from './facade-tls.mjs';
import { Visiteur } from './visiteur-http.mjs';

const ADRESSE = 'https://runax.ca';
const BASES = { service: 'runax_mise_en_ligne_service', reprise: 'runax_mise_en_ligne_reprise' };
const DEMARRAGE_MS = 60_000;

const { values: options } = parseArgs({
  options: {
    commit: { type: 'string' },
    precedent: { type: 'string' },
    dossier: { type: 'string', default: path.join(tmpdir(), 'runax-versions') },
    'construire-seulement': { type: 'boolean', default: false },
    installer: { type: 'boolean', default: false },
    json: { type: 'string' },
  },
});
const travail = path.resolve(options.dossier);
const etapes = [];

const empreinte = (fichier) => createHash('sha256').update(readFileSync(fichier)).digest('hex');
const secondes = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

/** Joue une étape et note sa durée. `faire` renvoie ce qu'elle prouve. Un échec arrête tout, sauf avec `poursuivre`. */
async function etape(nom, faire, { poursuivre = false } = {}) {
  const debut = performance.now();
  let echec = null;
  const preuve = await Promise.resolve()
    .then(faire)
    .catch((erreur) => (echec = erreur).message);
  const ms = Math.round(performance.now() - debut);
  etapes.push({ nom, ms, reussie: echec === null, preuve });
  console.log(`${echec ? 'ÉCHEC ' : 'réussi'}  ${secondes(ms).padStart(8)}  ${nom}\n                  ${preuve}`);
  if (echec && !poursuivre) throw echec;
}

/** Environnement d'un hébergeur : seulement ce qui est écrit ici, rien de ce poste. */
const environnement = (ajouts = {}) => ({
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  LANG: 'C.UTF-8',
  NEXT_TELEMETRY_DISABLED: '1',
  ...(process.env.RUNAX_SAUVEGARDE_PG_BIN ? { RUNAX_SAUVEGARDE_PG_BIN: process.env.RUNAX_SAUVEGARDE_PG_BIN } : {}),
  ...ajouts,
});

function lancer(dossier, commande, args, env, code = 0) {
  const { status, stdout, stderr } = spawnSync(commande, args, {
    cwd: dossier,
    env,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
  if (status !== code)
    throw new Error(
      `${path.basename(commande)} ${args.join(' ')} : code ${status}\n${`${stdout}\n${stderr}`.trim().slice(-1500)}`,
    );
  return `${stdout}\n${stderr}`;
}
const script = (dossier, fichier, args, env, code) =>
  lancer(
    dossier,
    process.execPath,
    [...(fichier.endsWith('.ts') ? ['--import', './scripts/chargeur-ts.mjs'] : []), `scripts/${fichier}`, ...args],
    env,
    code,
  );

const sha = (nom) => {
  const lu = spawnSync('git', ['rev-parse', '--verify', `${options[nom] ?? ''}^{commit}`], { encoding: 'utf8' });
  if (lu.status !== 0) throw new Error(`--${nom} attend un commit de ce dépôt.`);
  return lu.stdout.trim();
};

/** Source exacte du commit, dépendances de son verrou, construction. Une construction finie est reprise telle quelle. */
async function construire(commit) {
  const dossier = path.join(travail, commit);
  const temoin = path.join(dossier, '.next', 'commit-construit');
  const court = commit.slice(0, 8);
  if (existsSync(temoin) && readFileSync(temoin, 'utf8') === commit) return dossier;
  await etape(`Source exacte de ${court}`, () => {
    rmSync(dossier, { recursive: true, force: true });
    mkdirSync(dossier, { recursive: true });
    const archive = spawnSync('git', ['archive', '--format=tar', commit], { maxBuffer: 1 << 30 });
    const extraite = spawnSync('tar', ['-x', '-C', dossier], { input: archive.stdout });
    if (archive.status !== 0 || extraite.status !== 0) throw new Error('git archive a échoué.');
    if (options.installer || empreinte(path.join(dossier, 'package-lock.json')) !== empreinte('package-lock.json')) {
      lancer(dossier, 'npm', ['ci', '--no-audit', '--no-fund'], environnement());
      return 'dépendances installées par npm ci';
    }
    lancer('.', 'cp', ['-al', 'node_modules', path.join(dossier, 'node_modules')], environnement());
    return 'package-lock.json identique : dépendances d’ici reprises (--installer pour npm ci)';
  });
  await etape(`Construction de ${court}`, () => {
    lancer(dossier, 'npm', ['run', 'build'], environnement({ RUNAX_COMMIT: commit }));
    writeFileSync(temoin, commit);
    return `construction ${readFileSync(path.join(dossier, '.next', 'BUILD_ID'), 'utf8')}`;
  });
  return dossier;
}

const portLibre = () =>
  new Promise((resoudre) => {
    const serveur = createServer().listen(0, '127.0.0.1', () => {
      const { port } = serveur.address();
      serveur.close(() => resoudre(port));
    });
  });

/** Démarre le serveur construit. Renvoie son port quand /api/sante répond, ou ce qu'il a écrit s'il s'est arrêté. */
async function demarrer(dossier, env) {
  const port = await portLibre();
  const processus = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '--keepAliveTimeout', '100000', '-p', String(port)],
    {
      cwd: dossier,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let sortie = '';
  for (const flux of [processus.stdout, processus.stderr]) flux.on('data', (morceau) => (sortie += morceau));
  const fini = new Promise((resoudre) => processus.once('exit', resoudre));
  const arreter = async () => {
    processus.kill('SIGTERM');
    await fini;
  };
  for (const limite = Date.now() + DEMARRAGE_MS; Date.now() < limite; await attendre(100)) {
    if (processus.exitCode !== null) return { arrete: true, sortie };
    const sante = await fetch(`http://127.0.0.1:${port}/api/sante`).then(
      (r) => r.text(),
      () => '',
    );
    try {
      if (JSON.parse(sante).etat === 'ok') return { arrete: false, port, arreter };
    } catch {
      /* pas encore prêt */
    }
  }
  await arreter();
  throw new Error(`Le serveur n’est pas prêt en ${secondes(DEMARRAGE_MS)} :\n${sortie.slice(-1500)}`);
}

/** Nombre de lignes de chaque table. Une table non journalisée (tentatives, une heure au plus) n'est jamais copiée. */
async function compter(url) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query(
      "SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND relpersistence = 'p'",
    );
    const compte = {};
    for (const { relname } of rows)
      compte[relname] = (await client.query(`SELECT count(*)::int AS n FROM "${relname}"`)).rows[0].n;
    return compte;
  } finally {
    await client.end();
  }
}
const lignes = (compte) => Object.values(compte).reduce((somme, n) => somme + n, 0);

async function parcourirEnMembre(facade, autorite) {
  const visiteur = new Visiteur(ADRESSE, { vers: facade.vers, autorite });
  const pseudo = `test-repet-${randomBytes(3).toString('hex')}`;
  const attendre302 = (reponse, vers, quoi) => {
    if (reponse.statut < 300 || reponse.statut > 399 || !vers.test(reponse.entetes.location ?? '')) {
      throw new Error(`${quoi} : ${reponse.statut} vers ${reponse.entetes.location ?? 'rien'}`);
    }
  };
  attendre302(
    await visiteur.envoyer('/compte/inscription', {
      pseudo,
      courriel: `${pseudo}@example.test`,
      motDePasse: randomBytes(18).toString('base64url'),
      pays: 'CA-QC',
      naissance: '1990-05-20',
      politique: 'on',
    }),
    /\/mon-espace$/,
    'inscription',
  );
  const titre = `Sortie de répétition ${randomBytes(3).toString('hex')}`;
  attendre302(
    await visiteur.envoyer('/mon-espace/sorties/nouvelle', { titre, distance: '7,5', duree: '45:00' }),
    /\/mon-espace\/sorties\/[0-9a-f-]{36}/,
    'nouvelle sortie',
  );
  if (!(await visiteur.ouvrir('/mon-espace/sorties')).texte.includes(titre))
    throw new Error('la sortie enregistrée ne se lit pas dans le journal');
  const exporte = await visiteur.ouvrir('/mon-espace/export');
  if (exporte.statut !== 200 || !exporte.texte.includes(titre))
    throw new Error(`export : ${exporte.statut}, sans la sortie`);
  await visiteur.envoyer('/mon-espace/confidentialite', { confirmation: 'SUPPRIMER' });
  const apres = await visiteur.ouvrir('/mon-espace');
  if (apres.statut === 200) throw new Error('le compte supprimé ouvre encore Mon espace');
  return 'inscription, sortie lue dans le journal, export complet, suppression du compte : la session est fermée';
}

async function repeter() {
  const [commit, precedent] = [sha('commit'), sha('precedent')];
  const admin = process.env.RUNAX_REPETITION_DATABASE_URL?.trim() ?? '';
  if (!/^postgres(?:ql)?:\/\/(?:[^@/]*@)?(?:localhost|127\.0\.0\.1)(?::\d+)?\//.test(admin)) {
    throw new Error(
      'RUNAX_REPETITION_DATABASE_URL doit désigner la base d’administration d’un PostgreSQL de ce poste.',
    );
  }
  const dossiers = { precedent: await construire(precedent), commit: await construire(commit) };
  if (options['construire-seulement']) return;

  const url = (base) => admin.replace(/(:\/\/[^/]*\/)[^?]*/, `$1${base}`);
  const administrer = async (...ordres) => {
    const client = new pg.Client({ connectionString: admin });
    await client.connect();
    try {
      for (const ordre of ordres) await client.query(ordre);
      return (
        await client.query('SELECT datname FROM pg_database WHERE datname = ANY($1)', [Object.values(BASES)])
      ).rows.map((r) => r.datname);
    } finally {
      await client.end();
    }
  };
  const dejaLa = await administrer();
  if (dejaLa.length > 0)
    throw new Error(`${dejaLa.join(', ')} existe déjà : supprimez-la vous-même avant de relancer.`);
  await administrer(...Object.values(BASES).map((base) => `CREATE DATABASE ${base}`));

  const jetable = mkdtempSync(path.join(tmpdir(), 'runax-mise-en-ligne-'));
  const copies = path.join(jetable, 'copies');
  mkdirSync(copies);
  const production = environnement({
    RUNAX_ENVIRONNEMENT: 'production',
    NEXT_PUBLIC_SITE_URL: ADRESSE,
    NEXT_PUBLIC_INDEXABLE: 'false',
    RUNAX_LANGUES: 'fr,en',
    RUNAX_STOCKAGE: 'postgres',
    RUNAX_DATABASE_URL: url(BASES.service),
    RUNAX_DATA_DIR: path.join(jetable, 'donnees'),
    RUNAX_SAUVEGARDE_DOSSIER: copies,
    RUNAX_SAUVEGARDE_CLE: randomBytes(32).toString('base64'),
    RUNAX_CLE_SECOND_FACTEUR: randomBytes(32).toString('base64'),
    // Tâches arrêtées : aucun courriel ne part. La production exige l'hôte d'Amazon (D3) ; les identifiants sont fictifs.
    RUNAX_TACHES_INTERVALLE_S: '0',
    RUNAX_COURRIEL_MODE: 'smtp',
    RUNAX_COURRIEL_EXPEDITEUR: 'RUNAX <ne-pas-repondre@courriel.runax.ca>',
    RUNAX_SMTP_HOTE: 'email-smtp.ca-central-1.amazonaws.com',
    RUNAX_SMTP_UTILISATEUR: 'identifiant-fictif',
    RUNAX_SMTP_MOT_DE_PASSE: 'valeur-fictive',
    // Exigés en production : quelqu'un à joindre. Personne fictive, domaine réservé aux essais.
    CONTACT_EMAIL: 'bonjour@runax.example',
    PRIVACY_OFFICER_NAME: 'Personne fictive',
    PRIVACY_OFFICER_EMAIL: 'vie-privee@runax.example',
  });
  const migrations = (dossier) =>
    readdirSync(path.join(dossier, 'db', 'migrations')).filter((nom) => nom.endsWith('.sql'));
  const nouvelles = migrations(dossiers.commit).filter((nom) => !migrations(dossiers.precedent).includes(nom));
  const [ancien, nouveau] = [precedent.slice(0, 8), commit.slice(0, 8)];
  const outils = { ...production, RUNAX_ENVIRONNEMENT: 'essai' };
  let serveur;
  let facade;
  try {
    // 2. La version précédente, en service.
    await etape(`Base vide migrée par ${ancien}`, () => {
      script(dossiers.precedent, 'db-migrer.mjs', [], outils);
      return `${migrations(dossiers.precedent).length} migrations`;
    });
    let avant;
    await etape('Données fictives importées', async () => {
      const fictives = path.join(jetable, 'fictives');
      script(dossiers.precedent, 'migrer-donnees.ts', ['fictives', '--cible', fictives], outils);
      // Le journal des révocations n'est pas activé (SEC-P0-B) : la base du premier jour n'en porte pas. Une base qui en
      // porte un, sans ses réglages, ne démarre pas.
      const donnees = path.join(fictives, readdirSync(fictives).find((nom) => nom.endsWith('.json')) ?? '');
      writeFileSync(donnees, JSON.stringify({ ...JSON.parse(readFileSync(donnees, 'utf8')), revocations: [] }));
      script(
        dossiers.precedent,
        'migrer-donnees.ts',
        ['importer', '--source', fictives, '--base', BASES.service],
        outils,
      );
      avant = await compter(production.RUNAX_DATABASE_URL);
      return `${lignes(avant)} lignes dans ${Object.keys(avant).length} tables`;
    });
    await etape(`Démarrage de ${ancien}, santé`, async () => {
      serveur = await demarrer(dossiers.precedent, production);
      if (serveur.arrete) throw new Error(serveur.sortie.slice(-1500));
      return '/api/sante : 200, configuration de production';
    });

    // 3. La mise à jour.
    const coupure = performance.now();
    await etape(`Arrêt de ${ancien}, copie chiffrée, migrations de ${nouveau}`, async () => {
      await serveur.arreter();
      serveur = undefined;
      script(dossiers.commit, 'db-migrer.mjs', [], production);
      script(dossiers.commit, 'db-migrer.mjs', ['--verifier'], production);
      const apres = await compter(production.RUNAX_DATABASE_URL);
      const perdues = Object.keys(avant).filter(
        (table) => table !== 'schema_migrations' && apres[table] !== avant[table],
      );
      if (perdues.length > 0) throw new Error(`lignes changées par les migrations : ${perdues.join(', ')}`);
      const copie = readdirSync(copies).filter((nom) => nom.endsWith('.sauvegarde')).length;
      if (nouvelles.length > 0 && copie !== 1) throw new Error('aucune copie chiffrée faite avant la migration');
      return `${nouvelles.length} migrations nouvelles, ${copie} copie chiffrée avant elles ; mêmes lignes dans chaque table`;
    });
    await etape(`Démarrage de ${nouveau}, santé`, async () => {
      serveur = await demarrer(dossiers.commit, production);
      if (serveur.arrete) throw new Error(serveur.sortie.slice(-1500));
      return `/api/sante : 200 ; service coupé ${secondes(performance.now() - coupure)} en tout`;
    });
    const essai = certificatDEssai(['runax.ca', 'www.runax.ca']);
    facade = await ouvrirFacade(essai, relayerVers(serveur.port));
    const controler = async () => {
      // Le vérificateur lit dans le code ce que le site doit servir : c'est celui du commit servi qui compte.
      const verificateur = pathToFileURL(path.join(dossiers.commit, 'scripts', 'verifier-mise-en-ligne.mjs')).href;
      const { codeDeSortie, rendre, verifierMiseEnLigne } = await import(verificateur);
      const id = readFileSync(path.join(dossiers.commit, '.next', 'BUILD_ID'), 'utf8');
      const releve = await verifierMiseEnLigne({
        adresse: ADRESSE,
        ...(id === commit ? { commit } : { construction: id }),
        vers: facade.vers,
        autoritesPubliques: [],
        autoritesDuPoste: [essai.certificat],
      });
      etapes.releve = releve;
      console.log(rendre(releve, ADRESSE, new Date()).replace(/^/gm, '    '));
      // Le certificat d'essai n'est pas public : ce point ne se prouve que sur le vrai domaine.
      const restants = releve
        .filter(({ id: point, etat }) => etat !== 'réussi' && point !== 'certificat')
        .map(({ id: point }) => point);
      if (restants.length > 0) throw new Error(`points non réussis : ${restants.join(', ')}`);
      if (codeDeSortie(releve) !== 2) throw new Error('le certificat d’essai a été pris pour un certificat public');
      return `${releve.length - 1} points réussis ; certificat public à prouver sur le vrai domaine${id === commit ? '' : ' ; le commit n’est pas encore écrit dans la construction'}`;
    };
    await etape('Contrôle de mise en ligne, comme si l’adresse était https://runax.ca', controler, {
      poursuivre: true,
    });
    await etape('Une personne fictive s’inscrit, note une sortie, exporte et supprime son compte', () =>
      parcourirEnMembre(facade, essai.certificat),
    );

    // 4. Copie et reprise.
    let fichier;
    await etape('Copie chiffrée de la base en service, puis contrôle', () => {
      script(dossiers.commit, 'sauvegarde.ts', ['creer', '--raison', 'manuelle'], production);
      script(dossiers.commit, 'sauvegarde.ts', ['controler'], production);
      fichier = readdirSync(copies)
        .filter((nom) => nom.endsWith('.sauvegarde'))
        .sort()
        .at(-1);
      return `${(readFileSync(path.join(copies, fichier)).length / 1024).toFixed(0)} Kio, chiffrés, empreinte relue`;
    });
    await etape('Restauration dans une base isolée', async () => {
      script(
        dossiers.commit,
        'sauvegarde.ts',
        ['restaurer', '--fichier', path.join(copies, fichier), '--base', BASES.reprise],
        { ...production, RUNAX_RESTAURATION_DATABASE_URL: url(BASES.reprise) },
      );
      const [source, copie] = [await compter(url(BASES.service)), await compter(url(BASES.reprise))];
      const ecarts = Object.keys(source).filter((table) => source[table] !== copie[table]);
      // Les partages choisis par les athlètes sont fermés exprès par la restauration.
      if (ecarts.some((table) => table !== 'partages_suivi'))
        throw new Error(`tables différentes : ${ecarts.join(', ')}`);
      return `${lignes(copie)} lignes, chaque table comparée au manifeste${ecarts.length > 0 ? ' ; partages de suivi fermés' : ''}`;
    });
    await etape('La copie restaurée reste fermée (SEC-P0-B)', async () => {
      const essaiReprise = await demarrer(dossiers.commit, { ...production, RUNAX_DATABASE_URL: url(BASES.reprise) });
      if (!essaiReprise.arrete) {
        await essaiReprise.arreter();
        throw new Error('un serveur s’est ouvert sur la copie restaurée');
      }
      if (!/quarantaine/.test(essaiReprise.sortie))
        throw new Error(`arrêt pour une autre raison : ${essaiReprise.sortie.slice(-600)}`);
      return 'le serveur refuse de démarrer : base en quarantaine';
    });

    // 5. Retour.
    const enService = await compter(production.RUNAX_DATABASE_URL);
    const intacte = async () => {
      if (JSON.stringify(await compter(production.RUNAX_DATABASE_URL)) !== JSON.stringify(enService))
        throw new Error('la base en service a changé');
    };
    await etape(`Retour à ${ancien} sur la base en service`, async () => {
      await facade.fermer();
      facade = undefined;
      await serveur.arreter();
      serveur = await demarrer(dossiers.precedent, production);
      if (nouvelles.length === 0) {
        if (serveur.arrete) throw new Error(serveur.sortie.slice(-1500));
        const page = await (await fetch(`http://127.0.0.1:${serveur.port}/`)).text();
        if (!page.includes(readFileSync(path.join(dossiers.precedent, '.next', 'BUILD_ID'), 'utf8')))
          throw new Error('la page d’accueil ne porte pas la version précédente');
        await intacte();
        return 'même schéma : l’ancienne version sert la base en service, intacte, sans restauration';
      }
      if (!serveur.arrete) throw new Error('l’ancienne version s’est ouverte sur un schéma qu’elle ne connaît pas');
      if (!/plus récent que ce code/.test(serveur.sortie))
        throw new Error(`arrêt pour une autre raison : ${serveur.sortie.slice(-600)}`);
      serveur = undefined;
      return `impossible, comme prévu : le schéma a changé (${nouvelles.length} migrations), l’ancienne version refuse la base`;
    });
    if (nouvelles.length > 0) {
      await etape(`${nouveau} reprend le service sur la même base`, async () => {
        serveur = await demarrer(dossiers.commit, production);
        if (serveur.arrete) throw new Error(serveur.sortie.slice(-1500));
        await intacte();
        return '/api/sante : 200, base intacte après le refus ; un défaut se corrige par une nouvelle version';
      });
    }
  } finally {
    await facade?.fermer();
    await serveur?.arreter?.();
    rmSync(jetable, { recursive: true, force: true });
    await administrer(...Object.values(BASES).map((base) => `DROP DATABASE IF EXISTS ${base} WITH (FORCE)`));
  }
}

try {
  await repeter();
} catch (erreur) {
  if (etapes.at(-1)?.reussie !== false) console.error(erreur.message);
  process.exitCode = 1;
}
const total = etapes.reduce((somme, { ms }) => somme + ms, 0);
const echecs = etapes.filter(({ reussie }) => !reussie).length;
if (echecs > 0) process.exitCode = 1;
console.log(`Répétition : ${etapes.length - echecs} étapes réussies, ${echecs} en échec, ${secondes(total)}.`);
if (options.json)
  writeFileSync(
    options.json,
    `${JSON.stringify({ commit: options.commit, precedent: options.precedent, etapes: [...etapes], controle: etapes.releve }, null, 2)}\n`,
  );
