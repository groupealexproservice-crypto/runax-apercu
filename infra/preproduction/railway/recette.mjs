/**
 * Lanceur de recette Railway, jamais utilisé par le serveur de production.
 * Seul le portail écoute le réseau ; Next.js reste en boucle locale.
 * Aucun hôte, mot de passe, domaine ou identifiant de production n'est accepté.
 */
import { spawn } from 'node:child_process';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { pathToFileURL } from 'node:url';

const PROJET = 'BENEX ATHLETIC - Preproduction';
const ENVIRONNEMENT = 'staging';
const SERVICE = 'runax-recette-app';
const BASE_HOTE = 'runax-recette-pg.railway.internal';
const BASE_NOM = 'runax_preprod';
const BASE_USAGER = 'runax';
const MARQUE_BASE = 'runax-recette-synthetique-v1';
const BACKEND_PORT = 3000;
const ALIAS = 'runax.ca';
const HOP = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
];
const FERMES = [
  'NEXT_PUBLIC_INDEXABLE',
  'STRIPE_PAYMENTS_ENABLED',
  'SHOPIFY_CHECKOUT_ENABLED',
  'SHOPIFY_PRODUIT_PUBLIE',
  'SHOPIFY_PLAN_MENSUEL_VERIFIE',
  'RUNAX_ASSISTANT',
  'RUNAX_CONCOURS_REELS',
];
const FORMES = {
  sha: /^[0-9a-f]{40}$/,
  digest: /^[0-9a-f]{64}$/,
  secret: /^[A-Za-z0-9_-]{32,128}$/,
  domaine: /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.up\.railway\.app$/,
};

class RefusRecette extends Error {}

function exiger(condition, nom) {
  if (!condition) throw new RefusRecette(`Configuration de recette refusée : ${nom}.`);
}

/** Configuration déterministe : ne lit ni n'accepte de chaîne de connexion fournie par un tiers. */
export function configurerRecette(env, buildId) {
  exiger(env.RAILWAY_PROJECT_NAME === PROJET, 'projet dédié attendu');
  exiger(env.RAILWAY_ENVIRONMENT_NAME === ENVIRONNEMENT, 'environnement dédié attendu');
  exiger(env.RAILWAY_SERVICE_NAME === SERVICE, 'service dédié attendu');
  exiger(
    !!env.RUNAX_RECETTE_PROJET_ID && env.RUNAX_RECETTE_PROJET_ID === env.RAILWAY_PROJECT_ID,
    'identifiant du projet dédié',
  );
  exiger(
    !!env.RUNAX_RECETTE_ENV_ID && env.RUNAX_RECETTE_ENV_ID === env.RAILWAY_ENVIRONMENT_ID,
    'identifiant de l’environnement dédié',
  );
  const alias = env.RUNAX_RECETTE_ALIAS_HOTE || undefined;
  exiger(!alias || alias === ALIAS, 'alias exact de recette');
  const publicApercu = env.RUNAX_RECETTE_ACCUEIL_PUBLIC === 'true';
  exiger(
    [undefined, '', 'false', 'true'].includes(env.RUNAX_RECETTE_ACCUEIL_PUBLIC) && (!publicApercu || alias === ALIAS),
    'aperçu public réservé à l’alias',
  );
  const domaine = env.RUNAX_RECETTE_DOMAINE_TECHNIQUE ?? env.RAILWAY_PUBLIC_DOMAIN;
  exiger(FORMES.domaine.test(domaine ?? ''), 'domaine temporaire Railway');
  if (alias) exiger(env.RUNAX_RECETTE_DOMAINE_TECHNIQUE === domaine, 'domaine technique explicite');
  exiger(
    env.RAILWAY_PUBLIC_DOMAIN === domaine || (!!alias && env.RAILWAY_PUBLIC_DOMAIN === alias),
    'domaine Railway attendu',
  );
  exiger(
    !env.RUNAX_RECETTE_ORIGINE_PRESENTATION && !env.RUNAX_RECETTE_PORTAIL && !env.RUNAX_RECETTE_PUBLIC_APERCU,
    'marqueurs internes réservés',
  );
  exiger(FORMES.sha.test(buildId) && buildId === env.RUNAX_RECETTE_SHA_ATTENDU, 'SHA construit et SHA attendu');
  if (env.RAILWAY_GIT_COMMIT_SHA) exiger(buildId === env.RAILWAY_GIT_COMMIT_SHA, 'SHA Railway égal au build');
  exiger(FORMES.digest.test(env.RUNAX_RECETTE_ACCES_SHA256 ?? ''), 'empreinte du mot de passe');
  exiger(FORMES.secret.test(env.RUNAX_RECETTE_DB_PASSWORD ?? ''), 'mot de passe dédié à la base fictive');
  exiger(!env.RUNAX_ENVIRONNEMENT || env.RUNAX_ENVIRONNEMENT === 'essai', 'essai seulement');
  exiger(!env.RUNAX_STOCKAGE || env.RUNAX_STOCKAGE === 'postgres', 'PostgreSQL seulement');
  exiger(
    !env.NEXT_PUBLIC_SITE_URL || env.NEXT_PUBLIC_SITE_URL === `https://${domaine}`,
    'adresse de recette seulement',
  );
  exiger(!env.RUNAX_COURRIEL_MODE || env.RUNAX_COURRIEL_MODE === 'console', 'aucun SMTP réel');
  exiger(!env.RUNAX_DATABASE_URL && !env.DATABASE_URL, 'aucune URL de base externe');
  for (const nom of FERMES) exiger(!env[nom] || env[nom] === 'false', nom);
  const port = Number(env.PORT ?? '8080');
  exiger(Number.isInteger(port) && port >= 1024 && port <= 65535 && port !== BACKEND_PORT, 'port du portail');

  // Liste positive : aucune clé Stripe, Shopify, SMTP ou autre compte d'une application ne passe au processus Next.
  const environnement = Object.fromEntries(
    ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TZ'].filter((nom) => env[nom] !== undefined).map((nom) => [nom, env[nom]]),
  );
  Object.assign(environnement, {
    NODE_ENV: 'production',
    RUNAX_ENVIRONNEMENT: 'essai',
    RUNAX_PREPRODUCTION: 'true',
    RUNAX_COMMIT: buildId,
    NEXT_PUBLIC_SITE_URL: `https://${domaine}`,
    NEXT_TELEMETRY_DISABLED: '1',
    RUNAX_LANGUES: 'fr,en',
    RUNAX_STOCKAGE: 'postgres',
    RUNAX_DATABASE_URL: `postgresql://${BASE_USAGER}:${env.RUNAX_RECETTE_DB_PASSWORD}@${BASE_HOTE}:5432/${BASE_NOM}`,
    RUNAX_DATA_DIR: '/tmp/runax-recette',
    RUNAX_ADMIN_EMAILS: 'demo-equipe@example.test',
    RUNAX_COURRIEL_MODE: 'console',
    RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test',
    RUNAX_TACHES_INTERVALLE_S: '0',
    RUNAX_PWA_DESACTIVEE: 'true',
    ...Object.fromEntries(FERMES.map((nom) => [nom, 'false'])),
  });
  if (alias)
    Object.assign(environnement, {
      RUNAX_RECETTE_ORIGINE_PRESENTATION: 'https://' + alias,
      RUNAX_RECETTE_PORTAIL: 'alias-authentifie-v1',
    });
  if (publicApercu) environnement.RUNAX_RECETTE_PUBLIC_APERCU = 'true';
  return {
    domaine,
    alias,
    publicApercu,
    port,
    digest: Buffer.from(env.RUNAX_RECETTE_ACCES_SHA256, 'hex'),
    environnement,
  };
}

function autorise(entete, digest) {
  if (typeof entete !== 'string') return false;
  const motif = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(entete);
  if (!motif || motif[1].length > 512) return false;
  const valeur = Buffer.from(motif[1], 'base64');
  if (valeur.toString('base64') !== motif[1]) return false;
  return timingSafeEqual(createHash('sha256').update(valeur).digest(), digest);
}

function entetesSansSaut(entetes) {
  const connection = String(entetes.connection ?? '')
    .split(',')
    .map((nom) => nom.trim().toLowerCase());
  return Object.fromEntries(Object.entries(entetes).filter(([nom]) => !HOP.includes(nom) && !connection.includes(nom)));
}

const DISCRETS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

function refuser(res, statut, message, extras = {}) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.writeHead(statut, {
    'Content-Type': 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...DISCRETS,
    ...extras,
  });
  res.end(message);
}

/** Testable avec un serveur factice local ; en service, le port de Next est toujours 3000 en boucle locale. */
export function actifsDuBuild() {
  const actifs = new Set();
  for (const nom of readdirSync('.next/static', { recursive: true, encoding: 'utf8' })) {
    if (!/^[a-zA-Z0-9_./-]+$/.test(nom) || !/\.(?:js|css|woff2?|png|svg|webp|ico|avif)$/.test(nom)) continue;
    actifs.add('/_next/static/' + nom);
    if (/^media\/icon\.[a-zA-Z0-9_-]+\.svg$/.test(nom)) actifs.add('/icon.svg?' + nom.slice(6));
    if (/^media\/apple-icon\.[a-zA-Z0-9_-]+\.png$/.test(nom)) actifs.add('/apple-icon.png?' + nom.slice(6));
  }
  return actifs;
}

const PAGES_PUBLIQUES = new Set(['/', '/fr', '/en', '/espaces', '/en/espaces']);
export function creerPortail({
  domaine,
  alias,
  digest,
  backendPort = BACKEND_PORT,
  publicApercu = false,
  actifsPublics,
}) {
  exiger(!alias || alias === ALIAS, 'alias du portail');
  exiger(!publicApercu || alias === ALIAS, 'accueil public réservé à la racine');
  const actifs = publicApercu ? (actifsPublics ?? actifsDuBuild()) : new Set();
  const hote = alias || domaine;
  const originePublique = 'https://' + hote;
  const origineTechnique = 'https://' + domaine;
  const serveur = createServer({ headersTimeout: 15_000, requestTimeout: 30_000 }, (req, res) => {
    const chemin = typeof req.url === 'string' ? req.url.split('?')[0] : '';
    const autorisations = req.rawHeaders.filter((valeur, i) => i % 2 === 0 && valeur.toLowerCase() === 'authorization');
    // Santé lisible sans mot de passe : Railway interroge healthcheck.railway.app, parfois sans TLS interne.
    const santeAnonyme =
      autorisations.length === 0 &&
      ['GET', 'HEAD'].includes(req.method ?? '') &&
      chemin === '/api/sante' &&
      Number(req.headers['content-length'] || 0) === 0 &&
      !req.headers['transfer-encoding'];
    const hoteSonde = req.headers.host === 'healthcheck.railway.app';
    if (hoteSonde) {
      if (!santeAnonyme) return refuser(res, 421, 'Adresse de recette HTTPS attendue.');
    } else if (req.headers.host !== hote || req.headers['x-forwarded-proto'] !== 'https') {
      return refuser(res, 421, 'Adresse de recette HTTPS attendue.');
    }
    const anonyme =
      santeAnonyme ||
      (publicApercu &&
        autorisations.length === 0 &&
        ['GET', 'HEAD'].includes(req.method) &&
        (PAGES_PUBLIQUES.has(req.url) || actifs.has(req.url)));
    if (!anonyme && (autorisations.length !== 1 || !autorise(req.headers.authorization, digest))) {
      return refuser(res, 401, 'Espace privé RUNAX / Private RUNAX preview.', {
        'WWW-Authenticate': 'Basic realm="Recette RUNAX"',
      });
    }
    if (
      anonyme &&
      (Number(req.headers['content-length'] || 0) !== 0 ||
        req.headers['transfer-encoding'] ||
        Object.keys(req.headers).some(
          (nom) =>
            ['rsc', 'next-action', 'next-url', 'x-nextjs-data'].includes(nom) ||
            nom.startsWith('next-router-') ||
            nom.startsWith('x-middleware-'),
        ))
    ) {
      return refuser(res, 403, 'Navigation publique complète uniquement.');
    }
    if (!['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'].includes(req.method)) {
      return refuser(res, 405, 'Méthode non admise.');
    }
    if (!req.url?.startsWith('/') || req.url.startsWith('//') || req.url.includes('\\')) {
      return refuser(res, 400, 'Chemin non admis.');
    }
    const origine = req.headers.origin;
    const ecriture = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    if (alias && ((origine !== undefined && origine !== originePublique) || (ecriture && origine !== originePublique)))
      return refuser(res, 403, 'Origine de recette refusée.');
    if (alias && (req.url.split('?')[0] === '/sw.js' || req.headers['service-worker'] !== undefined))
      return refuser(res, 404, 'Application installable fermée.');
    const entetes = anonyme
      ? Object.fromEntries(
          Object.entries(req.headers).filter(([nom]) =>
            ['accept', 'accept-language', 'accept-encoding', 'user-agent'].includes(nom),
          ),
        )
      : entetesSansSaut(req.headers);
    for (const nom of Object.keys(entetes)) {
      if (
        nom === 'authorization' ||
        nom === 'x-runax-recette-public' ||
        (alias && ['origin', 'referer'].includes(nom)) ||
        nom === 'forwarded' ||
        nom.startsWith('x-forwarded-') ||
        nom.startsWith('x-middleware-')
      )
        delete entetes[nom];
    }
    if (anonyme) entetes['x-runax-recette-public'] = '1';
    if (!anonyme && alias && origine === originePublique) entetes.origin = origineTechnique;
    if (!anonyme && alias && typeof req.headers.referer === 'string') {
      try {
        const referent = new URL(req.headers.referer);
        if (referent.origin === originePublique)
          entetes.referer = origineTechnique + referent.pathname + referent.search;
      } catch {
        /* pas de référent non reconnu */
      }
    }
    Object.assign(entetes, {
      host: domaine,
      'x-forwarded-host': domaine,
      // TLS est terminé par Railway et vérifié au portail. Le saut vers Next est réellement HTTP
      // en boucle locale : l’annoncer en HTTPS ferait échouer ses réécritures internes (/en).
      'x-forwarded-proto': 'http',
      // Le client ne choisit jamais une adresse pour contourner la limitation.
      // L'IP est celle du répartiteur (limitation partagée en recette).
      'x-forwarded-for': req.socket.remoteAddress ?? '',
    });
    const amont = request(
      { hostname: '127.0.0.1', port: backendPort, method: req.method, path: req.url, headers: entetes },
      (reponse) => {
        const renvoyees = entetesSansSaut(reponse.headers);
        delete renvoyees['cache-control'];
        delete renvoyees['x-robots-tag'];
        if (anonyme) delete renvoyees['set-cookie'];
        if (alias) delete renvoyees['strict-transport-security'];
        function redirection(valeur) {
          const destination = new URL(valeur, new URL(req.url, originePublique));
          const publique = /^https?:$/.test(destination.protocol) && [domaine, hote].includes(destination.host);
          const locale =
            destination.protocol === 'http:' &&
            ['localhost', '127.0.0.1'].includes(destination.hostname) &&
            destination.port === String(backendPort);
          if ((!publique && !locale) || destination.username || destination.password) throw new Error();
          return originePublique + destination.pathname + destination.search + destination.hash;
        }
        try {
          for (const nom of ['location', 'x-nextjs-redirect']) {
            if (renvoyees[nom] !== undefined) renvoyees[nom] = redirection(renvoyees[nom]);
          }
          if (renvoyees['x-action-redirect'] !== undefined) {
            const valeur = renvoyees['x-action-redirect'];
            const separateur = valeur.lastIndexOf(';');
            const geste = valeur.slice(separateur + 1);
            if (separateur < 1 || !['push', 'replace'].includes(geste)) throw new Error();
            renvoyees['x-action-redirect'] = redirection(valeur.slice(0, separateur)) + ';' + geste;
          }
          if (alias && renvoyees['set-cookie']) {
            for (const cookie of renvoyees['set-cookie']) {
              if (/;\s*domain\s*=/i.test(cookie)) throw new Error();
              const session = /^(?:runax-session|runax-second-facteur)=([^;]*)/i.exec(cookie);
              if (
                session?.[1] &&
                (!/;\s*secure(?:;|$)/i.test(cookie) ||
                  !/;\s*httponly(?:;|$)/i.test(cookie) ||
                  !/;\s*samesite=lax(?:;|$)/i.test(cookie))
              )
                throw new Error();
            }
          }
        } catch {
          reponse.resume();
          return refuser(res, 502, 'Réponse de recette refusée.');
        }
        res.writeHead(reponse.statusCode ?? 502, { ...renvoyees, ...DISCRETS });
        reponse.on('error', () => res.destroy());
        reponse.pipe(res);
      },
    );
    amont.setTimeout(120_000, () => amont.destroy());
    amont.on('error', (erreur) => {
      // Visiteur encore là et réponse pas commencée : vraie panne. Son code seul va au journal, jamais la demande.
      if (!res.destroyed && !res.headersSent)
        console.error(`[portail] application injoignable : ${erreur.code ?? '?'}`);
      refuser(res, 502, 'Recette indisponible.');
    });
    req.on('aborted', () => amont.destroy());
    res.on('close', () => amont.destroy());
    req.pipe(amont);
  });
  // Aucun tunnel, même avec de bons identifiants.
  for (const evenement of ['connect', 'upgrade']) serveur.on(evenement, (_req, socket) => socket.destroy());
  return serveur;
}

function commande(args, env) {
  return new Promise((resolve, reject) => {
    const processus = spawn('npm', args, { env, stdio: 'inherit' });
    processus.once('error', () => reject(new Error('Commande de préparation indisponible.')));
    processus.once('exit', (code) => (code === 0 ? resolve() : reject(new Error('Préparation non terminée.'))));
  });
}

async function etatBase(client) {
  const [
    {
      rows: [etat],
    },
    {
      rows: [tables],
    },
  ] = await Promise.all([
    client.query(`SELECT current_database() AS base, current_user AS usager, current_schema() AS schema,
        current_setting('server_version_num')::int AS version,
        shobj_description((SELECT oid FROM pg_database WHERE datname=current_database()), 'pg_database') AS marque`),
    client.query(`SELECT count(*)::int AS n, bool_or(tablename='usagers') AS comptes
        FROM pg_catalog.pg_tables WHERE schemaname='public'`),
  ]);
  exiger(etat.base === BASE_NOM && etat.usager === BASE_USAGER && etat.schema === 'public', 'base dédiée');
  exiger(etat.version >= 160000 && etat.version < 170000, 'PostgreSQL 16');
  return { marque: etat.marque, tables: tables.n, comptes: tables.comptes === true };
}

async function verifierComptes(client) {
  const {
    rows: [etat],
  } = await client.query(`SELECT count(*)::int AS total,
    count(*) FILTER (WHERE lower(courriel) NOT LIKE '%@example.test'
      OR (courriel_en_attente IS NOT NULL AND lower(courriel_en_attente) NOT LIKE '%@example.test'))::int AS reels
    FROM public.usagers`);
  exiger(etat.reels === 0, 'comptes fictifs seulement');
  return etat.total;
}

// Export réservé au banc local PostgreSQL. Le lanceur principal ne le reçoit
// qu'après configurerRecette ; aucune requête HTTP ne peut appeler cette fonction.
export async function preparerBase(env) {
  exiger(env.RUNAX_ENVIRONNEMENT === 'essai' && env.RUNAX_PREPRODUCTION === 'true', 'initialisation hors production');
  exiger(env.RUNAX_COURRIEL_MODE === 'console' && env.RUNAX_TACHES_INTERVALLE_S === '0', 'aucun envoi de courriel');
  // Seul l'appel principal charge pg. Les tests du portail ne nécessitent pas node_modules ni une base.
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: env.RUNAX_DATABASE_URL, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    const {
      rows: [verrou],
    } = await client.query("SELECT pg_try_advisory_lock(hashtext('runax-recette-bootstrap-v1')) AS acquis");
    exiger(verrou.acquis === true, 'une seule préparation à la fois');
    const etat = await etatBase(client);
    const nouvelle = etat.tables === 0 && etat.marque === null;
    exiger(nouvelle || (etat.marque === MARQUE_BASE && etat.comptes), 'base neuve ou recette déjà préparée');
    if (!nouvelle) await verifierComptes(client);
    await commande(['run', '-s', 'db:migrer', '--', '--sans-sauvegarde'], env);
    if (nouvelle) {
      await commande(['run', '-s', 'demonstration'], env);
      exiger((await verifierComptes(client)) > 0, 'démonstration générée');
      // Une préparation interrompue ne portera pas ce repère ; aucun redémarrage automatique ne sert ses données.
      await client.query("COMMENT ON DATABASE runax_preprod IS 'runax-recette-synthetique-v1'");
    } else await verifierComptes(client);
  } finally {
    await client.end();
  }
}

/**
 * Next en boucle locale, sous le nom « localhost » et non « 127.0.0.1 » : il écrit lui-même « localhost » dans les adresses
 * que proxy.ts réécrit. Sous l'autre nom, il prenait « /en » pour un autre serveur, se rappelait par le réseau sans la
 * langue, et servait tout le site anglais en français. IPv4 d'abord : le portail appelle 127.0.0.1, et rien d'autre.
 */
export function commandeNext(port) {
  const reglages = ['--hostname', 'localhost', '--port', String(port), '--keepAliveTimeout', '100000'];
  return ['--dns-result-order=ipv4first', 'node_modules/next/dist/bin/next', 'start', ...reglages];
}

async function verifierDemarrage(next) {
  for (let i = 0; i < 60; i++) {
    if (next.exitCode !== null || next.signalCode !== null) break;
    try {
      if ((await fetch(`http://127.0.0.1:${BACKEND_PORT}/api/sante`, { signal: AbortSignal.timeout(1500) })).ok) return;
    } catch {
      /* L'application n'écoute pas encore. */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('Le serveur local de recette ne répond pas.');
}

async function principal() {
  const buildId = readFileSync('.next/BUILD_ID', 'utf8').trim();
  const recette = configurerRecette(process.env, buildId);
  await preparerBase(recette.environnement);
  const next = spawn(process.execPath, commandeNext(BACKEND_PORT), { env: recette.environnement, stdio: 'inherit' });
  try {
    let enArret = false;
    const serveur = creerPortail(recette);
    const arreter = () => {
      if (enArret) return;
      enArret = true;
      serveur.close();
      next.kill('SIGTERM');
    };
    next.once('error', () => {
      process.exitCode = 1;
      arreter();
    });
    next.once('exit', () => {
      if (!enArret) process.exitCode = 1;
      arreter();
    });
    process.once('SIGTERM', arreter);
    process.once('SIGINT', arreter);
    await verifierDemarrage(next);
    exiger(!enArret, 'démarrage encore actif');
    // Le portail est le seul point d'entrée HTTP. Next écoute exclusivement 127.0.0.1.
    await new Promise((resolve, reject) => {
      serveur.once('error', reject);
      serveur.listen(recette.port, '0.0.0.0', resolve);
    });
    console.log(`Recette prête, SHA ${buildId}. Comptes protégés, aucun courriel réel.`);
  } catch (erreur) {
    next.kill('SIGTERM');
    throw erreur;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().catch((erreur) => {
    // Ne jamais journaliser une URL de connexion, des secrets ou un message brut du pilote.
    console.error(
      erreur instanceof RefusRecette
        ? erreur.message
        : 'Démarrage de la recette refusé. Vérifier le projet, le SHA, les accès et la base fictive.',
    );
    process.exitCode = 1;
  });
}
