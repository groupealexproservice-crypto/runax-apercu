/**
 * Banc manuel : serveur Next déjà construit et PostgreSQL 16 vierge, uniquement en boucle locale.
 * Crée runax_preprod s'il n'existe pas ; ne supprime jamais de base. Aucune connexion Railway.
 * Les journaux de démonstration contiennent le mot de passe fictif : conserver la sortie en privé.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import pg from 'pg';
import { commandeNext, configurerRecette, preparerBase, creerPortail } from './recette.mjs';

const brut = process.env.RUNAX_TEST_PG_LOCAL_URL ?? '';
const adresse = new URL(brut);
assert.equal(adresse.protocol, 'postgresql:');
assert.equal(adresse.hostname, '127.0.0.1');
assert.equal(adresse.username, 'runax');
assert.equal(adresse.pathname, '/postgres');
assert.match(adresse.password, /^[A-Za-z0-9_-]{32,128}$/);
assert.match(adresse.port, /^\d{4,5}$/);
assert.equal(adresse.search, '');
assert.equal(adresse.hash, '');
const sha = process.env.RUNAX_TEST_SHA ?? '';
assert.match(sha, /^[0-9a-f]{40}$/);
assert.equal(readFileSync('.next/BUILD_ID', 'utf8').trim(), sha);
const url = (base) => `postgresql://runax:${adresse.password}@127.0.0.1:${adresse.port}/${base}`;
const root = new pg.Client({ connectionString: url('postgres') });
await root.connect();
try {
  const {
    rows: [etat],
  } = await root.query(
    "SELECT host(inet_server_addr()) AS hote, current_database() AS base, current_user AS usager, current_setting('server_version_num')::int AS version",
  );
  assert.equal(etat.hote, '127.0.0.1');
  assert.equal(etat.base, 'postgres');
  assert.equal(etat.usager, 'runax');
  assert.ok(etat.version >= 160000 && etat.version < 170000);
  const {
    rows: [existe],
  } = await root.query("SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = 'runax_preprod') AS existe");
  assert.equal(existe.existe, false, 'Utiliser un PostgreSQL vierge ; aucune base existante n’est modifiée.');
  await root.query('CREATE DATABASE runax_preprod OWNER runax');
} finally {
  await root.end();
}
const domaine = 'recette-fictive.up.railway.app';
const alias = process.argv.includes('--alias-racine') ? 'runax.ca' : undefined;
const publicApercu = process.argv.includes('--public');
const hote = alias || domaine;
const cle = 'runax:preuve-locale-uniquement';
const digest = createHash('sha256').update(cle).digest();
const recette = configurerRecette(
  {
    RAILWAY_PROJECT_NAME: 'BENEX ATHLETIC - Preproduction',
    RAILWAY_ENVIRONMENT_NAME: 'staging',
    RAILWAY_SERVICE_NAME: 'runax-recette-app',
    RAILWAY_PROJECT_ID: 'test',
    RUNAX_RECETTE_PROJET_ID: 'test',
    RAILWAY_ENVIRONMENT_ID: 'test',
    RUNAX_RECETTE_ENV_ID: 'test',
    RAILWAY_PUBLIC_DOMAIN: alias || domaine,
    ...(alias ? { RUNAX_RECETTE_ALIAS_HOTE: alias, RUNAX_RECETTE_DOMAINE_TECHNIQUE: domaine } : {}),
    RUNAX_RECETTE_ACCUEIL_PUBLIC: String(publicApercu),
    RUNAX_RECETTE_SHA_ATTENDU: sha,
    RUNAX_RECETTE_ACCES_SHA256: digest.toString('hex'),
    RUNAX_RECETTE_DB_PASSWORD: adresse.password,
    PATH: process.env.PATH,
    HOME: process.env.HOME,
  },
  sha,
);
// Seulement le banc manuel remplace le DNS interne par sa base locale délibérément vierge.
// Le lanceur principal n'offre pas cette possibilité et ne peut servir ce banc.
const env = { ...recette.environnement, RUNAX_DATABASE_URL: url('runax_preprod') };
const client = new pg.Client({ connectionString: env.RUNAX_DATABASE_URL });
await client.connect();
try {
  await preparerBase(env);
  const lireComptes = async () =>
    (
      await client.query(
        "SELECT count(*)::int AS n, count(*) FILTER (WHERE courriel LIKE '%@example.test')::int AS demo FROM usagers",
      )
    ).rows[0];
  const avant = await lireComptes();
  assert.equal(avant.n, 10);
  assert.equal(avant.demo, 10);
  const schema = (await client.query('SELECT count(*)::int AS n FROM schema_migrations')).rows[0].n;
  assert.equal(schema, 42);
  assert.equal((await client.query('SHOW fsync')).rows[0].fsync, 'on');
  assert.equal((await client.query('SHOW full_page_writes')).rows[0].full_page_writes, 'on');
  await preparerBase(env);
  assert.deepEqual(await lireComptes(), avant);
  await client.query('COMMENT ON DATABASE runax_preprod IS NULL');
  await assert.rejects(() => preparerBase(env), /base neuve ou recette/);
  await client.query("COMMENT ON DATABASE runax_preprod IS 'runax-recette-synthetique-v1'");
  await client.query(
    "UPDATE usagers SET courriel='adresse-fictive@example.invalid' WHERE courriel='demo-ana@example.test'",
  );
  await assert.rejects(() => preparerBase(env), /comptes fictifs seulement/);
  await client.query(
    "UPDATE usagers SET courriel='demo-ana@example.test' WHERE courriel='adresse-fictive@example.invalid'",
  );
  console.log(
    'PREUVE: PG 16, 42 migrations, 10 comptes fictifs, reprise idempotente, marque et adresse non permises refusées, fsync/full_page_writes on.',
  );
} finally {
  await client.end();
}

const probe = createServer();
probe.listen(0, '127.0.0.1');
await once(probe, 'listening');
const backendPort = probe.address().port;
await new Promise((resolve) => probe.close(resolve));
// La même commande que le lanceur : c'est elle qui décide de la langue servie.
const next = spawn(process.execPath, commandeNext(backendPort), { env, stdio: 'inherit' });
let gate;
try {
  let ready = false;
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${backendPort}/api/sante`, { signal: AbortSignal.timeout(1500) })).ok) {
        ready = true;
        break;
      }
    } catch {
      /* démarrage local */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  assert.equal(ready, true);
  gate = creerPortail({ domaine, alias, publicApercu, digest, backendPort });
  gate.listen(0, '127.0.0.1');
  await once(gate, 'listening');
  const gatePort = gate.address().port;
  function appel(chemin, authentifie, { methode = 'GET', entetes = {} } = {}) {
    return new Promise((resolve, reject) => {
      const req = request(
        {
          hostname: '127.0.0.1',
          port: gatePort,
          path: chemin,
          method: methode,
          headers: {
            Host: hote,
            'x-forwarded-proto': 'https',
            ...(authentifie ? { Authorization: 'Basic ' + Buffer.from(cle).toString('base64') } : {}),
            ...entetes,
          },
        },
        (res) => {
          const blocs = [];
          res.on('data', (x) => blocs.push(x));
          res.on('end', () =>
            resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(blocs).toString() }),
          );
        },
      );
      req.on('error', reject);
      req.end();
    });
  }
  // Un site anglais entier peut répondre 200 en français : la langue servie se lit, elle ne se suppose pas.
  function verifierLangue(corps, chemin) {
    const langue = /^\/en(?:\/|$)/.test(chemin) ? 'en-CA' : 'fr-CA';
    assert.equal(/<html lang="([^"]+)"/.exec(corps)?.[1], langue, `langue de ${chemin}`);
  }
  for (const chemin of [
    '/',
    '/en',
    '/api/sante',
    '/compte/connexion',
    '/en/compte/inscription',
    '/mon-espace',
    '/robots.txt',
    '/favicon.ico',
  ]) {
    const reponse = await appel(chemin, false);
    assert.equal(
      reponse.status,
      chemin === '/api/sante' || (publicApercu && ['/', '/en'].includes(chemin)) ? 200 : 401,
      chemin,
    );
    assert.equal(reponse.headers['x-robots-tag'], 'noindex, nofollow');
    assert.equal(reponse.headers['cache-control'], 'private, no-store');
  }
  if (publicApercu) {
    const actifs = new Set();
    for (const chemin of ['/', '/en', '/espaces', '/en/espaces']) {
      const page = await appel(chemin, false, {
        entetes: { Cookie: 'runax-session=faux', 'x-runax-recette-public': 'forged' },
      });
      assert.equal(page.status, 200, chemin);
      assert.match(page.body, /RUNAX/);
      verifierLangue(page.body, chemin);
      assert.match(page.body, /Aperçu public RUNAX|Public RUNAX preview/);
      assert.ok(!page.body.includes(domaine));
      assert.equal(page.headers['set-cookie'], undefined);
      for (const m of page.body.matchAll(
        /(?:src|href)="(\/_next\/static\/[^"]+|\/(?:apple-icon\.png|icon\.svg)\?[^"]+)"/g,
      ))
        actifs.add(m[1]);
    }
    assert.ok(actifs.size > 10);
    for (const chemin of actifs) {
      const r = await appel(chemin, false);
      assert.equal(r.status, 200, chemin);
      assert.equal(r.headers['set-cookie'], undefined);
    }
    assert.equal((await appel('/api/sante', false)).status, 200);
    for (const chemin of ['/mon-espace', '/compte/inscription', '/?x=1', '/en?_rsc=x', '/_next/static/inconnu.js'])
      assert.equal((await appel(chemin, false)).status, 401, chemin);
    assert.equal((await appel('/', false, { methode: 'POST', entetes: { origin: 'https://' + hote } })).status, 401);
    assert.equal((await appel('/', false, { entetes: { rsc: '1' } })).status, 403);
    console.log(
      'PREUVE: accueil/espaces FR/EN publics 4/4, ' +
        actifs.size +
        ' actifs réels, cookies isolés, API/compte/actions/RSC fermés.',
    );
  }
  for (const chemin of ['/', '/en', '/api/sante', '/compte/connexion', '/en/compte/inscription']) {
    const reponse = await appel(chemin, true);
    assert.equal(reponse.status, 200, chemin);
    assert.equal(reponse.headers['x-robots-tag'], 'noindex, nofollow');
    assert.equal(reponse.headers['cache-control'], 'private, no-store');
    if (chemin === '/api/sante') {
      const corps = JSON.parse(reponse.body);
      assert.equal(corps.etat, 'ok');
      assert.equal(corps.commit, sha);
      continue;
    }
    assert.match(reponse.body, /RUNAX/);
    verifierLangue(reponse.body, chemin);
  }
  const membre = await appel('/mon-espace', true);
  assert.ok([302, 303, 307, 308].includes(membre.status));
  assert.ok(membre.headers.location.startsWith(`https://${hote}/`));
  console.log(
    `PREUVE: Next réel au SHA ${sha} sur PG 16, surfaces privées refusées, 5 réponses 200 FR/EN/API, espace membre encore protégé.`,
  );
} finally {
  if (gate) {
    gate.closeAllConnections();
    gate.close();
  }
  next.kill('SIGTERM');
}
