/** Vraies requêtes HTTP vers deux serveurs LOOPBACK, aucune connexion Railway ni PostgreSQL. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createServer, request } from 'node:http';
import { test } from 'node:test';
import { configurerRecette, creerPortail } from './recette.mjs';

const sha = 'a'.repeat(40);
const domaine = 'recette-fictive.up.railway.app';
const cred = 'runax:synthetique-test-' + 'b'.repeat(32);
const digest = createHash('sha256').update(cred).digest();
const authentification = 'Basic ' + Buffer.from(cred).toString('base64');
const env = {
  RAILWAY_PROJECT_NAME: 'BENEX ATHLETIC - Preproduction',
  RAILWAY_ENVIRONMENT_NAME: 'staging',
  RAILWAY_SERVICE_NAME: 'runax-recette-app',
  RAILWAY_PROJECT_ID: 'fictif-projet',
  RUNAX_RECETTE_PROJET_ID: 'fictif-projet',
  RAILWAY_ENVIRONMENT_ID: 'fictif-env',
  RUNAX_RECETTE_ENV_ID: 'fictif-env',
  RAILWAY_PUBLIC_DOMAIN: domaine,
  RAILWAY_GIT_COMMIT_SHA: sha,
  RUNAX_RECETTE_SHA_ATTENDU: sha,
  RUNAX_RECETTE_ACCES_SHA256: digest.toString('hex'),
  RUNAX_RECETTE_DB_PASSWORD: 'c'.repeat(32),
  PORT: '8080',
  PATH: '/fictif',
  STRIPE_SECRET_KEY: 'secret-fictif-ne-pas-propager',
  SHOPIFY_API_SECRET: 'secret-fictif-ne-pas-propager',
  RUNAX_SMTP_MOT_DE_PASSE: 'secret-fictif-ne-pas-propager',
};

test('configuration : adresse spécialisée, PostgreSQL 16 privé attendu, drapeaux et tâches fermés, aucun secret tiers', () => {
  const c = configurerRecette(env, sha);
  assert.equal(c.domaine, domaine);
  assert.equal(c.port, 8080);
  assert.deepEqual(c.digest, digest);
  assert.equal(c.environnement.RUNAX_ENVIRONNEMENT, 'essai');
  assert.equal(c.environnement.RUNAX_STOCKAGE, 'postgres');
  assert.match(
    c.environnement.RUNAX_DATABASE_URL,
    /^postgresql:\/\/runax:[c]{32}@runax-recette-pg\.railway\.internal:5432\/runax_preprod$/,
  );
  assert.equal(c.environnement.NEXT_PUBLIC_SITE_URL, 'https://' + domaine);
  assert.equal(c.environnement.RUNAX_COMMIT, sha);
  assert.equal(c.environnement.RUNAX_LANGUES, 'fr,en');
  for (const nom of [
    'STRIPE_PAYMENTS_ENABLED',
    'SHOPIFY_CHECKOUT_ENABLED',
    'SHOPIFY_PRODUIT_PUBLIE',
    'SHOPIFY_PLAN_MENSUEL_VERIFIE',
    'RUNAX_ASSISTANT',
    'RUNAX_CONCOURS_REELS',
    'NEXT_PUBLIC_INDEXABLE',
  ])
    assert.equal(c.environnement[nom], 'false');
  assert.equal(c.environnement.RUNAX_COURRIEL_MODE, 'console');
  assert.equal(c.environnement.RUNAX_COURRIEL_DOMAINES_AUTORISES, 'example.test');
  assert.equal(c.environnement.RUNAX_TACHES_INTERVALLE_S, '0');
  for (const nom of [
    'STRIPE_SECRET_KEY',
    'SHOPIFY_API_SECRET',
    'RUNAX_SMTP_MOT_DE_PASSE',
    'RUNAX_RECETTE_ACCES_SHA256',
    'RUNAX_RECETTE_DB_PASSWORD',
  ])
    assert.equal(c.environnement[nom], undefined);
});

for (const [nom, valeur] of [
  ['RAILWAY_PROJECT_NAME', 'BENEX ATHLETIC'],
  ['RAILWAY_ENVIRONMENT_NAME', 'production'],
  ['RAILWAY_SERVICE_NAME', 'ancien'],
  ['RAILWAY_PROJECT_ID', 'autre'],
  ['RAILWAY_ENVIRONMENT_ID', 'autre'],
  ['RAILWAY_PUBLIC_DOMAIN', 'runax.ca'],
  ['RAILWAY_PUBLIC_DOMAIN', 'runax.up.railway.app.example.test'],
  ['RUNAX_RECETTE_ACCES_SHA256', ''],
  ['RUNAX_RECETTE_DB_PASSWORD', ''],
  ['RUNAX_RECETTE_DB_PASSWORD', 'abc@base.example'],
  ['RUNAX_RECETTE_SHA_ATTENDU', 'b'.repeat(40)],
  ['RUNAX_ENVIRONNEMENT', 'production'],
  ['RUNAX_STOCKAGE', 'json'],
  ['NEXT_PUBLIC_SITE_URL', 'https://runax.ca'],
  ['STRIPE_PAYMENTS_ENABLED', 'true'],
  ['SHOPIFY_CHECKOUT_ENABLED', 'true'],
  ['NEXT_PUBLIC_INDEXABLE', 'true'],
  ['RUNAX_COURRIEL_MODE', 'smtp'],
  ['RUNAX_DATABASE_URL', 'postgres://base.example/production'],
  ['DATABASE_URL', 'postgres://base.example/production'],
  ['PORT', '3000'],
]) {
  test(`configuration refuse ${nom} hors périmètre (${valeur === '' ? 'absent' : 'valeur fictive'})`, () => {
    assert.throws(() => configurerRecette({ ...env, [nom]: valeur }, sha), /refusée/);
  });
}

async function ecouter(serveur) {
  serveur.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  return serveur.address().port;
}

function appel(port, chemin, { entetes = {}, methode = 'GET', corps } = {}) {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        hostname: '127.0.0.1',
        port,
        path: chemin,
        method: methode,
        headers: { host: domaine, 'x-forwarded-proto': 'https', ...entetes },
      },
      (res) => {
        const blocs = [];
        res.on('data', (b) => blocs.push(b));
        res.on('end', () =>
          resolve({ statut: res.statusCode, entetes: res.headers, corps: Buffer.concat(blocs).toString() }),
        );
      },
    );
    req.on('error', reject);
    req.end(corps);
  });
}

test('portail privé : routes, actifs, RSC, API et formulaires refusent sans mot de passe ; amont jamais atteint', async (t) => {
  let lectures = 0;
  const amont = createServer((req, res) => {
    lectures++;
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=3600' });
    res.end('Donnee-fictive-interdite-sans-auth');
  });
  const backendPort = await ecouter(amont);
  const portail = creerPortail({ domaine, digest, backendPort });
  const port = await ecouter(portail);
  t.after(() => {
    portail.closeAllConnections();
    amont.closeAllConnections();
    portail.close();
    amont.close();
  });
  for (const [chemin, methode] of [
    ['/', 'GET'],
    ['/en', 'GET'],
    ['/compte/inscription', 'GET'],
    ['/en/compte/inscription', 'GET'],
    ['/_next/static/fictive.js', 'GET'],
    ['/_next/image?url=%2Fimage.png&w=640&q=75', 'GET'],
    ['/mon-espace/coach?_rsc=fictive', 'GET'],
    ['/api/sante', 'GET'],
    ['/compte/export', 'GET'],
    ['/robots.txt', 'GET'],
    ['/favicon.ico', 'HEAD'],
    ['/mon-espace', 'POST'],
  ]) {
    const r = await appel(port, chemin, { methode, entetes: { 'next-action': 'action-fictive' } });
    assert.equal(r.statut, 401, chemin);
    assert.equal(r.entetes['x-robots-tag'], 'noindex, nofollow');
    assert.equal(r.entetes['cache-control'], 'private, no-store');
    assert.match(r.entetes['www-authenticate'], /^Basic /);
    assert.doesNotMatch(r.corps, /Donnee-fictive/);
  }
  for (const autorisation of [
    'Basic mauvais',
    'Bearer fictif',
    'Basic ' + Buffer.from('runax:faux').toString('base64'),
    authentification + '=',
  ]) {
    assert.equal((await appel(port, '/', { entetes: { authorization: autorisation } })).statut, 401);
  }
  assert.equal(
    (await appel(port, '/', { entetes: { host: 'runax.ca', authorization: authentification } })).statut,
    421,
  );
  assert.equal(
    (await appel(port, '/', { entetes: { 'x-forwarded-proto': 'http', authorization: authentification } })).statut,
    421,
  );
  assert.equal(lectures, 0);
});

test('portail authentifié transmet le corps et les cookies, pas le mot de passe ni les en-têtes réseau forgés ; désactive le cache', async (t) => {
  const amont = createServer(async (req, res) => {
    const contenu = [];
    for await (const b of req) contenu.push(b);
    res.writeHead(200, {
      'Set-Cookie': ['sess=synthetique; Secure; HttpOnly', 'pref=fr'],
      'Cache-Control': 'public, max-age=3600',
      'X-Robots-Tag': 'index',
    });
    res.end(
      JSON.stringify({
        chemin: req.url,
        methode: req.method,
        entetes: req.headers,
        corps: Buffer.concat(contenu).toString(),
      }),
    );
  });
  const backendPort = await ecouter(amont);
  const portail = creerPortail({ domaine, digest, backendPort });
  const port = await ecouter(portail);
  t.after(() => {
    portail.closeAllConnections();
    amont.closeAllConnections();
    portail.close();
    amont.close();
  });
  const r = await appel(port, '/en/mon-espace/coach?_rsc=fictive', {
    methode: 'POST',
    corps: 'contenu-synthetique',
    entetes: {
      authorization: authentification,
      cookie: 'sess=synthetique',
      'next-action': 'fictive',
      'x-forwarded-host': 'runax.ca',
      'x-forwarded-for': '88.88.88.88',
      'x-middleware-subrequest': 'fictive',
    },
  });
  assert.equal(r.statut, 200);
  assert.equal(r.entetes['cache-control'], 'private, no-store');
  assert.equal(r.entetes['x-robots-tag'], 'noindex, nofollow');
  assert.equal(r.entetes['set-cookie'].length, 2);
  const lu = JSON.parse(r.corps);
  assert.equal(lu.chemin, '/en/mon-espace/coach?_rsc=fictive');
  assert.equal(lu.methode, 'POST');
  assert.equal(lu.corps, 'contenu-synthetique');
  assert.equal(lu.entetes.authorization, undefined);
  assert.equal(lu.entetes['x-middleware-subrequest'], undefined);
  assert.equal(lu.entetes['x-forwarded-host'], domaine);
  assert.equal(lu.entetes['x-forwarded-proto'], 'http');
  assert.notEqual(lu.entetes['x-forwarded-for'], '88.88.88.88');
  assert.equal(lu.entetes['next-action'], 'fictive');
  assert.equal(lu.entetes.cookie, 'sess=synthetique');
});

test('si Next s’arrête, erreur générique authentifiée ; aucune donnée brute', async (t) => {
  const amont = createServer();
  const backendPort = await ecouter(amont);
  await new Promise((resolve) => amont.close(resolve));
  const portail = creerPortail({ domaine, digest, backendPort });
  const port = await ecouter(portail);
  t.after(() => {
    portail.closeAllConnections();
    portail.close();
  });
  const r = await appel(port, '/api/sante', { entetes: { authorization: authentification } });
  assert.equal(r.statut, 502);
  assert.equal(r.entetes['x-robots-tag'], 'noindex, nofollow');
  assert.equal(r.entetes['cache-control'], 'private, no-store');
  assert.equal(r.corps, 'Recette indisponible.');
});

test('redirection du vrai saut HTTP : renvoi local réécrit vers HTTPS temporaire', async (t) => {
  let backendPort;
  const amont = createServer((_req, res) => {
    res.writeHead(308, { Location: `http://localhost:${backendPort}/en?essai=1` });
    res.end();
  });
  backendPort = await ecouter(amont);
  const portail = creerPortail({ domaine, digest, backendPort });
  const port = await ecouter(portail);
  t.after(() => {
    portail.closeAllConnections();
    amont.closeAllConnections();
    portail.close();
    amont.close();
  });
  const r = await appel(port, '/fr', { entetes: { authorization: authentification } });
  assert.equal(r.statut, 308);
  assert.equal(r.entetes.location, `https://${domaine}/en?essai=1`);
  assert.equal(r.entetes['cache-control'], 'private, no-store');
});

test('redirection de recette vers un tiers ou runax.ca refusée', async (t) => {
  const amont = createServer((_req, res) => {
    res.writeHead(307, { Location: 'https://runax.ca/' });
    res.end();
  });
  const backendPort = await ecouter(amont);
  const portail = creerPortail({ domaine, digest, backendPort });
  const port = await ecouter(portail);
  t.after(() => {
    portail.closeAllConnections();
    amont.closeAllConnections();
    portail.close();
    amont.close();
  });
  const r = await appel(port, '/', { entetes: { authorization: authentification } });
  assert.equal(r.statut, 502);
  assert.equal(r.entetes.location, undefined);
  assert.equal(r.entetes['x-robots-tag'], 'noindex, nofollow');
});
