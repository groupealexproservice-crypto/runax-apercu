// Consentements séparés (GPS précis, arrière-plan, fréquence cardiaque), données de santé jamais montrées
// aux autres, masquage du départ et de l'arrivée pour tout tiers (lot S6a : lacunes, pauses et séries
// ne contiennent aucune coordonnée), journaux sans position ni santé. Comptes et traces fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';
import { masquer } from '../shared/confidentialite.mjs';
import { distanceM } from '../shared/geo.mjs';
import * as T from '../shared/track.mjs';

let app, base, dossier;
const journal = [];
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-consent-'));
  const note = (...a) => journal.push(a.map((x) => (x instanceof Error ? `${x.message} ${x.stack}` : typeof x === 'string' ? x : JSON.stringify(x))).join(' '));
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test' }, journal: { log: note, error: note, warn: note } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json().catch(() => null) };
  };
  return { req, get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), put: (c, b) => req('PUT', c, b ?? {}) };
}
let n = 0;
async function compte(nom) {
  const c = client();
  assert.equal((await c.post('/api/inscription', { nom, courriel: `${nom.toLowerCase().replace(/\W/g, '')}${n++}@exemple.test`, motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  c.id = (await c.get('/api/moi')).corps.id;
  return c;
}
let jour = 0;
/** Trace fictive avec FC et une perte de signal tout près du départ. */
function traceAvecFc() {
  const debut = Date.UTC(2026, 10, 20, 12) - (jour += 1) * 86400e3;
  const tr = courseFictive({ secondes: 900, debut, sauter: (s) => s > 20 && s < 50, actions: { 300: (t, ts) => T.pause(t, ts), 330: (t, ts) => T.reprendre(t, ts) } });
  tr.fc = Array.from({ length: 800 }, (_, i) => [debut + (i + 1) * 1000, 120 + (i % 40)]).filter(([t]) => t < debut + 300000 || t > debut + 330000);
  const { candidats, dernierBonT, dernierFix, ...envoi } = tr;
  return envoi;
}

test('à l’inscription, aucun consentement n’est accordé (rien de précoché)', async () => {
  const a = await compte('Consent Un');
  const moi = (await a.get('/api/moi')).corps;
  assert.deepEqual(moi.consentements, { gps_precis: null, gps_arriere_plan: null, frequence_cardiaque: null });
  const c = (await a.get('/api/consentements')).corps;
  assert.equal(c.journal.length, 0);
  assert.ok(c.textes.frequence_cardiaque.texte.includes('santé'));
});

test('accord explicite seulement, journalisé avec version et source, révocable', async () => {
  const a = await compte('Consent Deux');
  assert.equal((await a.put('/api/consentements/frequence_cardiaque', { accorde: 'oui' })).statut, 400);
  assert.equal((await a.put('/api/consentements/frequence_cardiaque', {})).statut, 400);
  assert.equal((await a.put('/api/consentements/inconnu', { accorde: true })).statut, 404);
  assert.equal((await a.put('/api/consentements/gps_precis', { accorde: true, source: 'bouton-autoriser' })).corps.etat.gps_precis.accorde, true);
  await a.put('/api/consentements/gps_arriere_plan', { accorde: true });
  const r = await a.put('/api/consentements/gps_arriere_plan', { accorde: false });
  assert.equal(r.corps.etat.gps_arriere_plan.accorde, false);
  assert.equal(r.corps.etat.gps_precis.accorde, true, 'choix séparés');
  const j = (await a.get('/api/consentements')).corps.journal;
  assert.equal(j.length, 3);
  assert.ok(j.every((l) => l.version && l.le && typeof l.accorde === 'boolean'));
  assert.equal(j.find((l) => l.type === 'gps_precis').source, 'bouton-autoriser');
  const exp = (await a.get('/api/mes-donnees')).corps;
  assert.equal(exp.consentements.length, 3, 'le journal fait partie de l’export des données');
});

test('FC sans consentement : retirée à l’enregistrement ; avec consentement : gardée pour soi seul', async () => {
  const a = await compte('Consent Trois');
  const b = await compte('Consent Quatre');
  await a.req('PUT', '/api/profil', { profil: { profilPublic: true } });
  const sans = await a.post('/api/activites', { id: crypto.randomUUID(), trace: traceAvecFc(), masquage: 200 });
  assert.equal(sans.statut, 201);
  assert.equal(sans.corps.fcRetiree, true);
  assert.equal((await a.get(`/api/activites/${sans.corps.activite.id}`)).corps.resume.fc, null);

  await a.put('/api/consentements/frequence_cardiaque', { accorde: true, source: 'capteur' });
  const avec = await a.post('/api/activites', { id: crypto.randomUUID(), trace: traceAvecFc(), masquage: 200 });
  assert.equal(avec.corps.fcRetiree, false);
  const id = avec.corps.activite.id;
  assert.ok((await a.get(`/api/activites/${id}`)).corps.resume.fc.moy > 0);
  assert.equal((await a.post(`/api/activites/${id}/publication`, { visibilite: 'membres' })).statut, 200);
  const vu = (await b.get(`/api/activites/${id}`)).corps;
  assert.equal(vu.resume.fc, undefined, 'jamais de FC pour un autre membre');
  assert.equal(JSON.stringify(vu).includes('"fc"'), false);
  const fil = (await b.get('/api/fil')).corps.elements.find((x) => x.id === id);
  assert.ok(fil && JSON.stringify(fil).includes('"fc"') === false);

  // Retrait avec effacement : les mesures déjà gardées disparaissent.
  const r = await a.put('/api/consentements/frequence_cardiaque', { accorde: false, effacer: true });
  assert.equal(r.corps.effacees, 1);
  assert.equal((await a.get(`/api/activites/${id}`)).corps.resume.fc, null);
});

test('S6a : pour un tiers, aucun point près du départ ou de l’arrivée ; lacunes, pauses et séries sans coordonnées', async () => {
  const a = await compte('Consent Cinq');
  const b = await compte('Consent Six');
  await a.req('PUT', '/api/profil', { profil: { profilPublic: true } });
  const tr = traceAvecFc();
  tr.fc = [];
  const r = await a.post('/api/activites', { id: crypto.randomUUID(), trace: tr, masquage: 200, series: [{ exercice: 'Fentes', repetitions: 10 }] });
  const id = r.corps.activite.id;
  await a.post(`/api/activites/${id}/publication`, { visibilite: 'membres' });
  const vu = (await b.get(`/api/activites/${id}`)).corps;
  const depart = tr.segments[0][0], der = tr.segments.at(-1).at(-1);
  const points = vu.trace.segments.flat();
  assert.ok(points.length > 0);
  for (const p of points) {
    assert.ok(distanceM(p, depart) > 200 && distanceM(p, der) > 200, 'aucun point dans la zone masquée');
    assert.equal(p.acc, undefined, 'pas de précision GPS pour un tiers');
  }
  // Décision serveur S6a (branche communauté) : pauses et pertes de signal sont réservées au propriétaire.
  assert.equal(vu.trace.lacunes.length, 0, 'pertes de signal réservées au propriétaire');
  assert.equal(vu.trace.pauses.length, 0, 'pauses réservées au propriétaire');
  assert.ok((await a.get(`/api/activites/${id}`)).corps.trace.lacunes.length >= 1, 'la perte de signal près du départ existe bien pour le propriétaire');
  const cles = new Set([...vu.trace.lacunes, ...vu.trace.pauses].flatMap((x) => Object.keys(x)));
  for (const k of cles) assert.ok(['debut', 'fin', 'raison', 'ecartM', 'auto'].includes(k), `clé inattendue ${k}`);
  assert.equal(JSON.stringify(vu.series).match(/-?\d+\.\d{4,}/), null, 'séries sans coordonnées');
  for (const seg of (await b.get('/api/fil')).corps.elements.find((x) => x.id === id).apercu) {
    for (const [lat, lon] of seg) assert.ok(distanceM({ lat, lon }, depart) > 200, 'aperçu du fil masqué aussi');
  }
  // Le propriétaire voit tout.
  assert.equal((await a.get(`/api/activites/${id}`)).corps.trace.segments.flat().length, tr.segments.flat().length);
});

test('masquage à centre décalé : retrouver le départ par le bord de la zone devient imprécis', () => {
  // Attaque : partir du premier point visible et reculer d'un rayon dans l'axe de la course.
  const erreurs = (graine) => {
    const out = [];
    for (let i = 0; i < 40; i++) {
      const tr = courseFictive({ secondes: 400, debut: Date.UTC(2026, 10, 1) + i * 86400e3 });
      const vis = masquer(tr.segments, 200, graine?.(i)).flat();
      const depart = tr.segments[0][0];
      const devine = { lat: vis[0].lat - 200 / 111320, lon: vis[0].lon };
      out.push(distanceM(devine, depart));
    }
    return out.reduce((s, x) => s + x, 0) / out.length;
  };
  const sansGraine = erreurs(null);
  const avecGraine = erreurs((i) => createHash('sha256').update(`graine-${i}`).digest('hex').slice(0, 32));
  assert.ok(sansGraine < 5, `ancien masquage : départ retrouvé à ${sansGraine.toFixed(1)} m près`);
  assert.ok(avecGraine > 30, `nouveau masquage : erreur moyenne ${avecGraine.toFixed(1)} m`);
});

test('journaux du serveur : aucune coordonnée ni fréquence cardiaque', async () => {
  const a = await compte('Consent Sept');
  const tr = traceAvecFc();
  await a.post('/api/activites', { id: crypto.randomUUID(), trace: tr });
  await a.post('/api/activites', { id: 'pas-un-uuid', trace: tr });
  await a.post('/api/activites', { id: crypto.randomUUID(), trace: { ...tr, segments: [[{ t: 1, lat: 45.5123, lon: -73.6123, acc: 5 }]] } });
  const d = await a.post('/api/direct', { dureeH: 1 });
  if (d.statut === 201 || d.statut === 200) await a.put(`/api/direct/${d.corps.id}/position`, { lat: 45.5123, lon: -73.6123, acc: 5, t: Date.now() });
  const texte = journal.join('\n');
  assert.equal(/45\.5\d{2,}|-73\.6\d{2,}/.test(texte), false, 'aucune coordonnée dans les journaux');
  assert.equal(/"fc"|bpm/i.test(texte), false, 'aucune donnée cardiaque dans les journaux');
});

test('suppression du compte : le journal des consentements part avec lui', async () => {
  const a = await compte('Consent Huit');
  await a.put('/api/consentements/frequence_cardiaque', { accorde: true });
  assert.equal(app.base.get('SELECT COUNT(*) n FROM consentements WHERE utilisateur_id = ?', a.id).n, 1);
  assert.equal((await a.req('DELETE', '/api/compte', { motDePasse: 'motdepasse1' })).statut, 200);
  assert.equal(app.base.get('SELECT COUNT(*) n FROM consentements WHERE utilisateur_id = ?', a.id).n, 0);
});
