// Connexions OAuth vérifiées contre de faux services Strava et Google locaux (aucun vrai compte).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { creerApp } from '../server/app.mjs';
import { chiffrer, dechiffrer, lireCle } from '../server/chiffrement.mjs';
import { tempsLibre } from '../server/routes-connexions.mjs';
import { statutSeance } from '../shared/plan.mjs';

const CLE = Buffer.alloc(32, 7).toString('base64');
let app, base, dossier, maintenant, faux, fauxUrl, appels = [];
const etatFaux = { activites: [], occupe: [], refreshRefuse: false };

before(async () => {
  faux = http.createServer((req, res) => {
    let b = ''; req.on('data', (m) => { b += m; });
    req.on('end', () => {
      const u = new URL(req.url, 'http://x');
      appels.push({ methode: req.method, chemin: u.pathname, auth: req.headers.authorization || null, corps: b, q: Object.fromEntries(u.searchParams) });
      const json = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      const f = new URLSearchParams(b);
      if (u.pathname === '/strava/oauth/token') {
        if (f.get('grant_type') === 'refresh_token') return etatFaux.refreshRefuse ? json(400, { message: 'Bad Request' }) : json(200, { access_token: 'acces-2', refresh_token: 'rafraichir-2', expires_at: Math.floor(maintenant / 1000) + 21600 });
        if (f.get('code') !== 'code-ok' || f.get('client_secret') !== 'secret-test') return json(400, { message: 'Bad Request' });
        return json(200, { access_token: 'acces-1', refresh_token: 'rafraichir-1', expires_at: Math.floor(maintenant / 1000) + 21600, athlete: { firstname: 'Léa', lastname: 'Testeur' } });
      }
      if (u.pathname === '/strava/oauth/deauthorize') return json(200, {});
      if (u.pathname === '/strava/api/v3/athlete/activities') return json(200, Number(u.searchParams.get('page')) === 1 ? etatFaux.activites : []);
      if (u.pathname === '/google/token') {
        if (f.get('grant_type') === 'refresh_token') return json(200, { access_token: 'g-acces-2', expires_in: 3600 });
        return json(200, { access_token: 'g-acces-1', refresh_token: 'g-rafraichir', expires_in: 3600, scope: 'https://www.googleapis.com/auth/calendar.freebusy' });
      }
      if (u.pathname === '/google/revoke') return json(200, {});
      if (u.pathname === '/google/calendar/v3/freeBusy') return json(200, { calendars: { primary: { busy: etatFaux.occupe } } });
      if (u.pathname === '/microsoft/oauth2/v2.0/token') return json(200, { access_token: 'm-acces-1', refresh_token: 'm-rafraichir', expires_in: 3600, scope: 'Calendars.ReadBasic offline_access' });
      if (u.pathname === '/microsoft/v1.0/me/calendarView') return json(200, { value: [
        { start: { dateTime: '2026-12-03T11:15:00.0000000', timeZone: 'UTC' }, end: { dateTime: '2026-12-04T02:45:00.0000000', timeZone: 'UTC' }, showAs: 'busy', subject: 'NE DOIT PAS ÊTRE LU' },
        { start: { dateTime: '2026-12-02T12:00:00.0000000', timeZone: 'UTC' }, end: { dateTime: '2026-12-02T23:00:00.0000000', timeZone: 'UTC' }, showAs: 'free' },
      ] });
      json(404, {});
    });
  });
  await new Promise((ok) => faux.listen(0, '127.0.0.1', ok));
  fauxUrl = `http://127.0.0.1:${faux.address().port}`;
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-connexions-'));
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  app = creerApp({
    env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_CLE_CHIFFREMENT: CLE,
      STRAVA_CLIENT_ID: '1234', STRAVA_CLIENT_SECRET: 'secret-test', RUNAX_STRAVA_BASE: `${fauxUrl}/strava`,
      GOOGLE_CLIENT_ID: 'g-id', GOOGLE_CLIENT_SECRET: 'g-secret', RUNAX_GOOGLE_BASE: `${fauxUrl}/google`,
      MICROSOFT_CLIENT_ID: 'm-id', MICROSOFT_CLIENT_SECRET: 'm-secret', RUNAX_MICROSOFT_BASE: `${fauxUrl}/microsoft` },
    journal: { log: () => {}, error: () => {} }, horloge: () => maintenant,
  });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); faux.closeAllConnections(); faux.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps), redirect: 'manual' });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    const t = await r.text();
    return { statut: r.status, corps: t && r.headers.get('content-type')?.includes('json') ? JSON.parse(t) : null, location: r.headers.get('location') };
  };
  return { req, get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), put: (c, b) => req('PUT', c, b) };
}
async function compte(nom, courriel) {
  const c = client();
  await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true });
  await c.put('/api/profil', { profil: { fuseau: 'America/Toronto' } });
  return c;
}
/** Simule l'aller-retour chez le service : récupère l'état, puis revient avec un code. */
async function connecter(c, id, { code = 'code-ok', scope, etat } = {}) {
  const d = await c.post(`/api/connexions/${id}/debut`);
  const url = new URL(d.corps.url);
  const q = new URLSearchParams({ state: etat ?? url.searchParams.get('state'), code, ...(scope ? { scope } : {}) });
  return { url, retour: await c.get(`/api/connexions/${id}/retour?${q}`) };
}

test('chiffrement des jetons : aller-retour, falsification détectée, clé de 32 octets exigée', () => {
  const cle = lireCle(CLE);
  const t = chiffrer(cle, { access: 'a', refresh: 'r' });
  assert.equal(t.includes('"a"'), false);
  assert.deepEqual(dechiffrer(cle, t), { access: 'a', refresh: 'r' });
  const [v, iv, tag, d] = t.split('.');
  assert.throws(() => dechiffrer(cle, [v, iv, tag, `A${d.slice(1)}`].join('.')));
  assert.throws(() => lireCle('trop-court'));
});

test('temps libre : plus long créneau entre 6 h et 22 h, heure de Montréal', () => {
  const occupe = [{ debut: Date.parse('2026-12-03T13:00:00Z'), fin: Date.parse('2026-12-03T22:00:00Z') }, { debut: Date.parse('2026-12-03T23:00:00Z'), fin: Date.parse('2026-12-04T02:30:00Z') }];
  // Libre de 6 h à 8 h (2 h), 17 h-18 h (1 h), 21 h 30-22 h (30 min).
  assert.equal(tempsLibre('2026-12-03', occupe, 'America/Toronto').plusLong, 2 * 3600e3);
});

test('Strava : état anti-falsification, jetons chiffrés, import privé, exclu du plan et de l’IA, déconnexion', async () => {
  const lea = await compte('Léa Test', 'lea-strava@exemple.test');
  const autre = await compte('Autre Test', 'autre-strava@exemple.test');
  // Configuration exposée, sans aucun secret.
  const conf = (await lea.get('/api/config')).corps;
  assert.deepEqual(conf.connexions, { strava: true, google: true, microsoft: true });
  assert.equal(JSON.stringify(conf).includes('secret-test'), false);
  // Lien d'autorisation : portée lecture des activités, retour vers RUNAX, état aléatoire.
  const d = await lea.post('/api/connexions/strava/debut');
  const url = new URL(d.corps.url);
  assert.equal(url.pathname, '/strava/oauth/authorize');
  assert.equal(url.searchParams.get('scope'), 'read,activity:read_all');
  assert.match(url.searchParams.get('redirect_uri'), /\/api\/connexions\/strava\/retour$/);
  // État d'un autre compte, état inventé, refus de l'athlète, portée retirée : rien n'est connecté.
  assert.match((await autre.get(`/api/connexions/strava/retour?state=${url.searchParams.get('state')}&code=code-ok`)).location, /strava-invalide/);
  assert.match((await connecter(lea, 'strava', { etat: 'invente' })).retour.location, /strava-invalide/);
  assert.match((await lea.get(`/api/connexions/strava/retour?${new URLSearchParams({ state: new URL((await lea.post('/api/connexions/strava/debut')).corps.url).searchParams.get('state'), error: 'access_denied' })}`)).location, /strava-refus/);
  assert.match((await connecter(lea, 'strava', { scope: 'read' })).retour.location, /strava-portee/);
  // Connexion réussie.
  const { retour } = await connecter(lea, 'strava', { scope: 'read,activity:read_all' });
  assert.equal(retour.location, '/#/appareils?connexion=strava-ok');
  const st = (await lea.get('/api/connexions')).corps.find((x) => x.id === 'strava');
  assert.deepEqual([st.connecte, st.compte, st.etat], [true, 'Léa T.', 'actif']);
  // Jetons chiffrés en base.
  const db = new DatabaseSync(path.join(dossier, 'runax.sqlite'));
  const brut = db.prepare("SELECT jetons FROM connexions WHERE fournisseur = 'strava'").get().jetons;
  assert.equal(brut.includes('acces-1'), false);
  db.close();

  // Import : une course, une sortie vélo, un type inconnu ; un rejeu n'ajoute rien.
  etatFaux.activites = [
    { id: 9001, name: 'Footing du matin', sport_type: 'Run', start_date: '2026-11-30T12:00:00Z', moving_time: 2700, elapsed_time: 2800, distance: 7200, total_elevation_gain: 40 },
    { id: 9002, name: 'Vélo', sport_type: 'Ride', start_date: '2026-11-29T15:00:00Z', moving_time: 3600, distance: 25000 },
    { id: 9003, name: 'Yoga', sport_type: 'Yoga', start_date: '2026-11-28T15:00:00Z', moving_time: 1800, distance: 0 },
  ];
  appels = [];
  const imp = await lea.post('/api/connexions/strava/importer');
  assert.equal(imp.statut, 200, JSON.stringify(imp.corps));
  assert.deepEqual([imp.corps.importees, imp.corps.ignorees], [2, 1]);
  assert.equal(appels.find((a) => a.chemin.endsWith('/athlete/activities')).auth, 'Bearer acces-1');
  assert.equal((await lea.post('/api/connexions/strava/importer')).corps.deja, 2);
  const acts = (await lea.get('/api/activites')).corps;
  const run = acts.find((a) => a.id === 'strava-9001');
  assert.deepEqual([run.source, run.visibilite, run.sport, run.jour], ['strava', 'prive', 'course', '2026-11-30']);
  // Privée pour toujours, invisible des autres, hors plan.
  assert.equal((await lea.post('/api/activites/strava-9001/publication', { visibilite: 'abonnes' })).statut, 403);
  assert.equal((await autre.get('/api/activites/strava-9001')).statut >= 400, true);
  const seance = { id: 's1', type: 'facile', date: '2026-11-30' };
  assert.equal(statutSeance(seance, acts, '2026-12-01').statut !== 'realisee', true, 'une sortie Strava ne valide pas une séance');
  // Jeton expiré : rafraîchi automatiquement ; refus du rafraîchissement : « à reconnecter ».
  maintenant += 7 * 3600e3;
  appels = [];
  await lea.post('/api/connexions/strava/importer');
  assert.ok(appels.some((a) => a.chemin === '/strava/oauth/token' && a.corps.includes('grant_type=refresh_token')));
  assert.equal(appels.find((a) => a.chemin.endsWith('/athlete/activities')).auth, 'Bearer acces-2');
  maintenant += 7 * 3600e3;
  etatFaux.refreshRefuse = true;
  assert.equal((await lea.post('/api/connexions/strava/importer')).statut, 409);
  assert.equal((await lea.get('/api/connexions')).corps.find((x) => x.id === 'strava').etat, 'a_reconnecter');
  etatFaux.refreshRefuse = false;
  // Déconnexion : révocation chez Strava, jetons effacés, sorties importées supprimées.
  appels = [];
  const dec = await lea.req('DELETE', '/api/connexions/strava');
  assert.deepEqual(dec.corps, { ok: true, supprimees: 2 });
  assert.ok(appels.some((a) => a.chemin === '/strava/oauth/deauthorize'));
  assert.equal((await lea.get('/api/activites')).corps.some((a) => a.source === 'strava'), false);
  assert.equal((await lea.get('/api/connexions')).corps.find((x) => x.id === 'strava').connecte, false);
});

test('agenda Google : portée libre/occupé, aucun titre lu, séances en conflit signalées', async () => {
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  const c = await compte('Agenda Test', 'agenda@exemple.test');
  const q = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-11-30', duree: 'annee', objectifTemps: 1680, performance: { distanceM: 10000, tempsS: 3600 } };
  await c.post('/api/plan', { questionnaire: q, cle: `p-${crypto.randomUUID()}` });
  assert.equal((await c.get('/api/connexions/google/occupe')).statut, 404, 'pas connecté');
  const { url, retour } = await connecter(c, 'google');
  assert.equal(url.searchParams.get('scope'), 'https://www.googleapis.com/auth/calendar.freebusy');
  assert.equal(url.searchParams.get('access_type'), 'offline');
  assert.equal(retour.location, '/#/appareils?connexion=google-ok');
  // Jeudi 3 décembre (séance de 25 min) : agenda plein de 6 h 15 à 21 h 45, heure de Montréal.
  etatFaux.occupe = [{ start: '2026-12-03T11:15:00Z', end: '2026-12-04T02:45:00Z' }];
  appels = [];
  const o = await c.get('/api/connexions/google/occupe');
  assert.equal(o.statut, 200, JSON.stringify(o.corps));
  const appel = appels.find((a) => a.chemin === '/google/calendar/v3/freeBusy');
  assert.deepEqual(JSON.parse(appel.corps).items, [{ id: 'primary' }]);
  assert.deepEqual(o.corps.occupe, [{ debut: Date.parse('2026-12-03T11:15:00Z'), fin: Date.parse('2026-12-04T02:45:00Z') }]);
  assert.deepEqual(o.corps.conflits.map((x) => x.date), ['2026-12-03']);
  assert.equal(o.corps.conflits[0].plusLongLibreMin, 15);
  // Déconnexion : révocation, plus d'accès.
  await c.req('DELETE', '/api/connexions/google');
  assert.equal((await c.get('/api/connexions/google/occupe')).statut, 404);
});

test('sans identifiants d’application, les connexions sont proposées comme « à configurer »', async () => {
  const d2 = mkdtempSync(path.join(tmpdir(), 'runax-connexions2-'));
  const a2 = creerApp({ env: { RUNAX_DONNEES: d2, RUNAX_DOMAINE_TEST: 'exemple.test' }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => a2.serveur.listen(0, '127.0.0.1', ok));
  const b2 = `http://127.0.0.1:${a2.serveur.address().port}`;
  const conf = await (await fetch(`${b2}/api/config`)).json();
  assert.deepEqual(conf.connexions, { strava: false, google: false, microsoft: false });
  a2.serveur.close(); rmSync(d2, { recursive: true, force: true });
});

test('Apple Santé / Health Connect : import des séances envoyées par l’application native, sans doublon', async () => {
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  const c = await compte('Santé Test', 'sante@exemple.test');
  const corps = { plateforme: 'ios', seances: [
    { workoutType: 'running', startDate: '2026-11-29T13:00:00Z', endDate: '2026-11-29T13:40:00Z', duration: 2350, totalDistance: 6400, platformId: 'HK-UUID-1' },
    { workoutType: 'traditionalStrengthTraining', startDate: '2026-11-28T22:00:00Z', endDate: '2026-11-28T22:45:00Z', duration: 2700, platformId: 'HK-UUID-2' },
    { workoutType: 'yoga', startDate: '2026-11-27T22:00:00Z', endDate: '2026-11-27T22:30:00Z', duration: 1800, platformId: 'HK-UUID-3' },
    { workoutType: 'running', startDate: 'pas une date', duration: 100, platformId: 'HK-UUID-4' },
  ] };
  const r = await c.post('/api/activites/import-sante', corps);
  assert.equal(r.statut, 200, JSON.stringify(r.corps));
  assert.deepEqual([r.corps.importees, r.corps.ignorees], [2, 2]);
  assert.equal((await c.post('/api/activites/import-sante', corps)).corps.deja, 2);
  assert.equal((await c.post('/api/activites/import-sante', { plateforme: 'autre', seances: [] })).statut, 400);
  const acts = (await c.get('/api/activites')).corps.filter((a) => a.source === 'sante');
  assert.deepEqual(acts.map((a) => [a.sport, a.visibilite]).sort(), [['course', 'prive'], ['musculation', 'prive']]);
  // Elles comptent pour le plan (séances de l'athlète), contrairement à Strava.
  const course = acts.find((a) => a.sport === 'course');
  assert.equal(statutSeance({ id: 's', type: 'facile', date: course.jour }, acts, '2026-12-01').statut, 'realisee');
});

test('agenda Microsoft 365 : portée lecture de base, seuls les rendez-vous occupés comptent, aucun titre renvoyé', async () => {
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  const c = await compte('Outlook Test', 'outlook@exemple.test');
  const q = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-11-30', duree: 'annee', objectifTemps: 1680, performance: { distanceM: 10000, tempsS: 3600 } };
  await c.post('/api/plan', { questionnaire: q, cle: `p-${crypto.randomUUID()}` });
  const { url, retour } = await connecter(c, 'microsoft');
  assert.equal(url.searchParams.get('scope'), 'offline_access Calendars.ReadBasic');
  assert.equal(retour.location, '/#/appareils?connexion=microsoft-ok');
  appels = [];
  const o = await c.get('/api/connexions/microsoft/occupe');
  assert.equal(o.statut, 200, JSON.stringify(o.corps));
  const appel = appels.find((a) => a.chemin === '/microsoft/v1.0/me/calendarView');
  assert.equal(appel.q.$select, 'start,end,showAs', 'seuls début, fin et disponibilité sont demandés');
  assert.deepEqual(o.corps.occupe, [{ debut: Date.parse('2026-12-03T11:15:00Z'), fin: Date.parse('2026-12-04T02:45:00Z') }], 'les rendez-vous « libres » ne comptent pas');
  assert.equal(JSON.stringify(o.corps).includes('NE DOIT PAS'), false);
  assert.deepEqual(o.corps.conflits.map((x) => x.date), ['2026-12-03']);
  // Déconnexion : pas de révocation possible chez Microsoft, l'accès est oublié ici.
  appels = [];
  assert.equal((await c.req('DELETE', '/api/connexions/microsoft')).statut, 200);
  assert.equal(appels.length, 0);
  assert.equal((await c.get('/api/connexions/microsoft/occupe')).statut, 404);
});
