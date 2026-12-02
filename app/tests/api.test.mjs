// Tests d'intégration : le vrai serveur, une base temporaire, des comptes de test fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive, jpegAvecExif } from './aides.mjs';
import { isoLocal } from '../shared/dates.mjs';

let app, base, dossier, shopify, journalCourriels = [];
const silencieux = { log: (m) => journalCourriels.push(String(m)), error: () => {} };

class Client {
  constructor() { this.cookie = ''; }
  async req(methode, chemin, corps, { brut, type, sansEntete } = {}) {
    const h = sansEntete ? {} : { 'X-Runax': '1' };
    if (this.cookie) h.Cookie = this.cookie;
    let body;
    if (brut) { body = brut; h['Content-Type'] = type; } else if (corps !== undefined) { body = JSON.stringify(corps); h['Content-Type'] = 'application/json'; }
    const r = await fetch(base + chemin, { method: methode, headers: h, body, redirect: 'manual' });
    const sc = r.headers.get('set-cookie');
    if (sc) this.cookie = sc.split(';')[0];
    const t = (r.headers.get('content-type') || '').includes('json') ? await r.json() : await r.arrayBuffer();
    return { statut: r.status, corps: t, entetes: r.headers };
  }
  get(c) { return this.req('GET', c); }
  post(c, b) { return this.req('POST', c, b ?? {}); }
}

async function compte(nom, courriel) {
  const c = new Client();
  const r = await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  return c;
}

/** Enregistre une sortie fictive (toujours privée), puis la publie si une visibilité est demandée. */
// Chaque sortie fictive a son propre départ : deux traces identiques seraient une seule sortie.
let jourFictif = 0;
async function sortie(c, { visibilite = 'prive', secondes = 600, debut } = {}) {
  const tr = courseFictive({ secondes, debut: debut ?? Date.UTC(2026, 10, 30, 12) - (jourFictif += 1) * 86400000 });
  const { candidats, dernierBonT, dernierFix, ...trace } = tr;
  const r = await c.post('/api/activites', { id: crypto.randomUUID(), trace, titre: 'Sortie fictive de test', masquage: 200 });
  assert.equal(r.corps.activite.visibilite, 'prive');
  if (visibilite === 'prive') return r;
  const p = await c.post(`/api/activites/${r.corps.activite.id}/publication`, { visibilite });
  assert.equal(p.statut, 200, JSON.stringify(p.corps));
  return p;
}
const rendrePublic = (c) => c.req('PUT', '/api/profil', { profil: { profilPublic: true } });
const idDe = async (c) => (await c.get('/api/moi')).corps.id;

before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-test-'));
  shopify = createServer((req, res) => {
    let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => {
      const q = JSON.parse(b);
      res.setHeader('Content-Type', 'application/json');
      if (req.headers['x-shopify-storefront-access-token'] !== 'jeton-essai') { res.statusCode = 401; return res.end('{}'); }
      if (q.query.includes('cartCreate')) return res.end(JSON.stringify({ data: { cartCreate: { cart: { checkoutUrl: 'https://boutique.exemple.test/checkouts/essai' }, userErrors: [] } } }));
      res.end(JSON.stringify({ data: { products: { nodes: [{ id: 'gid://shopify/Product/1', title: 'Produit fictif', handle: 'produit-fictif', description: '', availableForSale: true, onlineStoreUrl: null, featuredImage: null,
        priceRange: { minVariantPrice: { amount: '10.0', currencyCode: 'CAD' }, maxVariantPrice: { amount: '10.0', currencyCode: 'CAD' } },
        variants: { nodes: [{ id: 'gid://shopify/ProductVariant/11', title: 'Default Title', availableForSale: true, price: { amount: '10.0', currencyCode: 'CAD' } }] } }] } } }));
    });
  }).listen(0);
  await new Promise((ok) => shopify.on('listening', ok));
  app = creerApp({
    env: {
      RUNAX_DONNEES: dossier, RUNAX_ADMINS: 'admin@exemple.test,equipe@exemple.test', RUNAX_COACHS: 'coach@exemple.test', RUNAX_DOMAINE_TEST: 'exemple.test',
      RUNAX_SHOPIFY_DOMAINE: 'boutique.exemple.test', RUNAX_SHOPIFY_JETON_STOREFRONT: 'jeton-essai', RUNAX_SHOPIFY_API_URL: `http://127.0.0.1:${shopify.address().port}/graphql`,
    },
    journal: silencieux,
  });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});

after(async () => { await app.fermer(); shopify.close(); rmSync(dossier, { recursive: true, force: true }); });

test('configuration publique sans secret', async () => {
  const r = await new Client().get('/api/config');
  assert.equal(r.statut, 200);
  assert.equal(r.corps.boutique.produits, true);
  assert.equal(JSON.stringify(r.corps).includes('jeton-essai'), false);
  assert.equal(r.entetes.get('x-content-type-options'), 'nosniff');
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /img-src [^;]*tile\.openstreetmap\.org/);
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
});

test('écriture refusée sans en-tête X-Runax', async () => {
  const r = await new Client().req('POST', '/api/inscription', { nom: 'x' }, { sansEntete: true });
  assert.equal(r.statut, 403);
});

test('inscription, vérification, connexion, limitation des essais', async () => {
  const c = await compte('Alpha Test', 'alpha@exemple.test');
  const moi = (await c.get('/api/moi')).corps;
  assert.equal(moi.courrielVerifie, false);
  assert.equal(moi.test, true);
  assert.equal((await new Client().post('/api/inscription', { nom: 'Alpha', courriel: 'alpha@exemple.test', motDePasse: 'motdepasse1', conditions: true })).statut, 409);
  assert.equal((await new Client().post('/api/inscription', { nom: 'A', courriel: 'x', motDePasse: '1', conditions: false })).corps.erreur, 'champs_invalides');
  const lien = journalCourriels.join('\n').match(/jeton=([\w-]+)/)[1];
  const v = await new Client().get(`/api/compte/verifier?jeton=${lien}`);
  assert.equal(v.statut, 302);
  assert.equal((await c.get('/api/moi')).corps.courrielVerifie, true);
  const d = new Client();
  for (let i = 0; i < 5; i++) assert.equal((await d.post('/api/connexion', { courriel: 'alpha@exemple.test', motDePasse: 'faux' })).statut, 401);
  assert.equal((await d.post('/api/connexion', { courriel: 'alpha@exemple.test', motDePasse: 'motdepasse1' })).statut, 429);
});

test('mot de passe oublié : lien à usage unique qui ferme les sessions', async () => {
  const c = await compte('Bravo Test', 'bravo@exemple.test');
  journalCourriels = [];
  assert.equal((await new Client().post('/api/mot-de-passe-oublie', { courriel: 'inconnu@exemple.test' })).statut, 200);
  assert.equal(journalCourriels.length, 0);
  await new Client().post('/api/mot-de-passe-oublie', { courriel: 'bravo@exemple.test' });
  const jeton = journalCourriels.join('\n').match(/reinitialiser\/([\w-]+)/)[1];
  assert.equal((await new Client().post('/api/reinitialiser', { jeton, motDePasse: 'nouveaumdp1' })).statut, 200);
  assert.equal((await new Client().post('/api/reinitialiser', { jeton, motDePasse: 'nouveaumdp2' })).statut, 400);
  assert.equal((await c.get('/api/moi')).statut, 401);
  assert.equal((await new Client().post('/api/connexion', { courriel: 'bravo@exemple.test', motDePasse: 'nouveaumdp1' })).statut, 200);
});

test('activités : enregistrement idempotent, conflit, calcul par le serveur', async () => {
  const c = await compte('Charlie Test', 'charlie@exemple.test');
  const tr = courseFictive({ secondes: 600 });
  const { candidats, ...trace } = tr;
  const id = crypto.randomUUID();
  const corps = { id, trace, titre: 'Fictive', visibilite: 'prive' };
  const r1 = await c.post('/api/activites', corps);
  assert.equal(r1.statut, 201);
  assert.ok(Math.abs(r1.corps.activite.distanceM - 1800) < 15);
  const r2 = await c.post('/api/activites', corps);
  assert.equal(r2.statut, 200);
  assert.equal(r2.corps.deja, true);
  const r3 = await c.post('/api/activites', { ...corps, trace: { ...trace, fin: trace.fin + 1000 } });
  assert.equal(r3.statut, 409);
  const memeTrace = await c.post('/api/activites', { ...corps, id: crypto.randomUUID() });
  assert.equal(memeTrace.corps.deja, true, 'la même trace sous un autre identifiant reste une seule sortie');
  assert.equal(memeTrace.corps.activite.id, id);
  const { candidats: _c, ...trace2 } = courseFictive({ secondes: 600, debut: Date.UTC(2026, 10, 20, 12) });
  const autre = await c.post('/api/activites', { ...corps, trace: trace2, id: crypto.randomUUID(), visibilite: 'membres' });
  assert.equal(autre.corps.activite.visibilite, 'prive', 'enregistrer n’est jamais publier');
  await c.req('DELETE', `/api/activites/${autre.corps.activite.id}`);
  assert.equal((await c.post('/api/activites', { ...corps, id: crypto.randomUUID(), trace: { ...trace, sport: 'nage' } })).statut, 400);
  const liste = (await c.get('/api/activites')).corps;
  assert.equal(liste.length, 1);
  const gpx = await c.get(`/api/activites/${id}/gpx`);
  assert.match(Buffer.from(gpx.corps).toString(), /<trkpt/);
  assert.equal((await c.req('PATCH', `/api/activites/${id}`, { titre: 'Renommée', visibilite: 'membres' })).statut, 200);
  assert.equal((await c.get(`/api/activites/${id}`)).corps.titre, 'Renommée');
  assert.equal((await c.get(`/api/activites/${id}`)).corps.visibilite, 'prive', 'PATCH ne publie pas');
  assert.equal((await c.post(`/api/activites/${id}/publication`, { visibilite: 'membres' })).corps.erreur, 'profil_prive');
  assert.equal((await c.post(`/api/activites/${id}/publication`, { visibilite: 'abonnes', legende: 'Description' })).statut, 200);
  assert.equal((await c.req('DELETE', `/api/activites/${id}/publication`)).statut, 200);
  assert.equal((await c.get(`/api/activites/${id}`)).corps.publieLe, null);
  assert.equal((await c.req('DELETE', `/api/activites/${id}`)).statut, 200);
  assert.equal((await c.get(`/api/activites/${id}`)).statut, 404);
});

test('visibilité : privé, membres (tracé masqué), club, comptes de test séparés', async () => {
  const a = await compte('Delta Test', 'delta@exemple.test');
  const b = await compte('Echo Test', 'echo@exemple.test');
  const reel = await compte('Foxtrot', 'foxtrot@courriel-reel.invalid');
  await rendrePublic(a);
  const prive = (await sortie(a, { visibilite: 'prive' })).corps.activite;
  const membres = (await sortie(a, { visibilite: 'membres' })).corps.activite;
  const club = (await sortie(a, { visibilite: 'abonnes' })).corps.activite; // b ne suit pas a
  assert.equal((await b.get(`/api/activites/${prive.id}`)).statut, 404);
  const vu = (await b.get(`/api/activites/${membres.id}`)).corps;
  assert.equal(vu.masquee, true);
  const complet = (await a.get(`/api/activites/${membres.id}`)).corps;
  assert.ok(vu.trace.segments.flat().length < complet.trace.segments.flat().length);
  assert.equal(vu.trace.interruptions.length, 0);
  assert.equal((await b.get(`/api/activites/${club.id}`)).statut, 404);
  assert.equal((await reel.get(`/api/activites/${membres.id}`)).statut, 404, 'un compte réel ne voit pas les comptes de test');
  const fil = (await b.get('/api/fil')).corps.elements.map((x) => x.id);
  assert.ok(fil.includes(membres.id));
  assert.ok(!fil.includes(prive.id) && !fil.includes(club.id));
  assert.equal((await b.req('PATCH', `/api/activites/${membres.id}`, { titre: 'piraté' })).statut, 403);
  assert.equal((await b.req('DELETE', `/api/activites/${membres.id}`)).statut, 403);
});

test('réactions, commentaires, réponses, suppression, notifications, signalement', async () => {
  const a = await compte('Golf Test', 'golf@exemple.test');
  const b = await compte('Hotel Test', 'hotel@exemple.test');
  const c = await compte('India Test', 'india@exemple.test');
  await rendrePublic(a);
  const act = (await sortie(a, { visibilite: 'membres' })).corps.activite;
  assert.equal((await a.post(`/api/activites/${act.id}/bravo`)).statut, 400);
  assert.equal((await b.post(`/api/activites/${act.id}/bravo`)).statut, 200);
  assert.equal((await b.get(`/api/activites/${act.id}/bravos`)).corps.length, 1);
  const com = (await b.post(`/api/activites/${act.id}/commentaires`, { texte: 'Commentaire de test' })).corps.id;
  const rep = (await c.post(`/api/activites/${act.id}/commentaires`, { texte: 'Réponse de test', parentId: com })).corps.id;
  const liste = (await a.get(`/api/activites/${act.id}/commentaires`)).corps;
  assert.equal(liste.find((x) => x.id === rep).parentId, com);
  assert.equal((await c.req('DELETE', `/api/commentaires/${com}`)).statut, 403);
  const notifsA = (await a.get('/api/notifications')).corps;
  assert.ok(notifsA.some((n) => n.type === 'bravo') && notifsA.some((n) => n.type === 'commentaire'));
  assert.ok((await b.get('/api/notifications')).corps.some((n) => n.type === 'reponse'));
  assert.equal((await a.req('DELETE', `/api/commentaires/${com}`)).statut, 200, 'l’auteur de la sortie modère ses commentaires');
  assert.equal((await a.get(`/api/activites/${act.id}/commentaires`)).corps.length, 0, 'les réponses partent avec le commentaire');
  assert.equal((await c.post('/api/signalements', { type: 'activite', id: act.id, motif: 'Essai de signalement' })).statut, 200);
});

test('Club : demande, validation par l’équipe, accès aux sorties du Club', async () => {
  const admin = await compte('Admin Test', 'admin@exemple.test');
  const a = await compte('Juliet Test', 'juliet@exemple.test');
  const b = await compte('Kilo Test', 'kilo@exemple.test');
  assert.equal((await a.post('/api/club/demande', { message: 'Bonjour' })).corps.statut, 'en_attente');
  await b.post('/api/club/demande', {});
  assert.equal((await a.post(`/api/club/demandes/${(await b.get('/api/moi')).corps.id}`, { decision: 'accepter' })).statut, 403);
  const demandes = (await admin.get('/api/club')).corps.demandes;
  assert.equal(demandes.length, 2);
  const avant = (await sortie(a)).corps.activite;
  assert.equal((await a.post(`/api/activites/${avant.id}/publication`, { visibilite: 'club' })).corps.erreur, 'hors_club');
  for (const d of demandes) assert.equal((await admin.post(`/api/club/demandes/${d.utilisateur.id}`, { decision: 'accepter' })).corps.statut, 'membre');
  const act = (await sortie(a, { visibilite: 'club' })).corps.activite;
  assert.equal((await b.get('/api/espaces/club/discussions')).statut, 200);
  assert.equal((await b.post('/api/espaces/club/discussions', { texte: 'Message de test au Club' })).statut, 201);
  assert.equal((await new Client().get('/api/espaces/club/discussions')).statut, 401);
  assert.equal((await b.get(`/api/activites/${act.id}`)).statut, 200);
  assert.equal((await admin.get(`/api/activites/${act.id}`)).statut, 404, 'non-membre du Club');
  assert.ok((await a.get('/api/notifications')).corps.some((n) => n.type === 'club'));
});

test('événements : création réservée à l’équipe, places, réservé au Club', async () => {
  const admin = new Client();
  await admin.post('/api/connexion', { courriel: 'admin@exemple.test', motDePasse: 'motdepasse1' });
  const m = await compte('Lima Test', 'lima@exemple.test');
  const corps = { type: 'sortie', titre: 'Sortie de test', debut: Date.now() + 864e5, lieu: 'Lieu de test', places: 1, reserveClub: false };
  assert.equal((await m.post('/api/evenements', corps)).statut, 403);
  const id = (await admin.post('/api/evenements', corps)).corps.id;
  assert.equal((await m.post(`/api/evenements/${id}/inscription`, { statut: 'inscrit' })).statut, 200);
  const autre = await compte('Mike Test', 'mike@exemple.test');
  // Complet : la personne passe en liste d'attente (plus de refus sec).
  assert.equal((await autre.post(`/api/evenements/${id}/inscription`, { statut: 'inscrit' })).corps.statut, 'attente');
  assert.equal((await autre.post(`/api/evenements/${id}/inscription`, { statut: 'interesse' })).statut, 200);
  const res = (await admin.post('/api/evenements', { ...corps, places: null, reserveClub: true })).corps.id;
  assert.equal((await m.post(`/api/evenements/${res}/inscription`, { statut: 'inscrit' })).statut, 403);
  await admin.req('PATCH', `/api/evenements/${id}`, { annule: true });
  assert.ok((await m.get('/api/notifications')).corps.some((n) => n.type === 'evenement'));
});

test('défis : progression réelle, classement sans les participants cachés', async () => {
  const admin = new Client();
  await admin.post('/api/connexion', { courriel: 'admin@exemple.test', motDePasse: 'motdepasse1' });
  const a = await compte('November Test', 'november@exemple.test');
  const b = await compte('Oscar Test', 'oscar@exemple.test');
  const auj = isoLocal();
  const id = (await admin.post('/api/defis', { titre: 'Défi de test', mode: 'collectif', mesure: 'distance', cible: 10, sports: ['course'], debut: auj, fin: auj })).corps.id;
  await sortie(a, { visibilite: 'prive', debut: Date.now() - 900e3 });
  await a.post(`/api/defis/${id}/participation`, { visible: true });
  await b.post(`/api/defis/${id}/participation`, { visible: false });
  const d = (await b.get('/api/defis')).corps.find((x) => x.id === id);
  assert.ok(d.totalCollectif > 1.7 && d.totalCollectif < 1.9);
  assert.equal(d.classement.length, 1);
  assert.equal(d.participants, 2);
});

test('plan : refus si incomplet, création, déplacement, validation par un coach', async () => {
  const a = await compte('Papa Test', 'papa@exemple.test');
  const coach = await compte('Coach Test', 'coach@exemple.test');
  const debut = isoLocal();
  const inc = await a.post('/api/plan', { questionnaire: { objectif: '10k', debut } });
  assert.equal(inc.statut, 400);
  assert.equal(inc.corps.erreur, 'questionnaire_incomplet');
  const q = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [0, 2, 4, 5], debut };
  const ap = await a.post('/api/plan', { questionnaire: q, apercu: true });
  assert.equal((await a.get('/api/plan')).corps.plan, null, 'l’aperçu n’active rien');
  const plan = (await a.post('/api/plan', { questionnaire: q })).corps.plan;
  assert.equal(plan.validation.statut, 'en_attente');
  assert.equal(ap.corps.plan.semaines.length, plan.semaines.length);
  const s = plan.semaines[1].seances[0];
  const libre = plan.semaines[1].debut.replace(/\d\d$/, (j) => String(Number(j) + 1).padStart(2, '0'));
  const dep = await a.post('/api/plan/deplacer', { seanceId: s.id, date: libre, aujourdhui: debut });
  assert.equal(dep.statut, 200, JSON.stringify(dep.corps));
  assert.equal((await a.post('/api/coach/plans/x/validation', {})).statut, 404);
  // Hors dossier : le coach ne voit pas le plan et ne peut pas le valider.
  assert.equal((await coach.get('/api/coach/plans')).corps.length, 0);
  assert.equal((await coach.post(`/api/coach/plans/${plan.id}/validation`, {})).statut, 403);
  assert.equal((await coach.get(`/api/coach/athletes/${await idDe(a)}/plan`)).statut, 403);
  const equipe = await compte('Equipe Test', 'equipe@exemple.test');
  assert.equal((await equipe.post('/api/admin/dossiers', { athlete: 'papa@exemple.test', coach: 'coach@exemple.test', formule: 'formule1' })).statut, 200);
  const liste = (await coach.get('/api/coach/plans')).corps;
  const pid = liste.find((p) => p.athlete.nom === 'Papa Test').id;
  assert.equal((await coach.post(`/api/coach/plans/${pid}/validation`, { cibles: { facile: { minSecKm: 900, maxSecKm: 100 } } })).statut, 400);
  assert.equal((await coach.post(`/api/coach/plans/${pid}/validation`, { cibles: { facile: { minSecKm: 330, maxSecKm: 360 } }, commentaire: 'Validation de test' })).statut, 200);
  const final = (await a.get('/api/plan')).corps.plan;
  assert.equal(final.validation.statut, 'validee');
  assert.equal(final.validation.par, 'Coach Test');
  assert.deepEqual(final.cibles.facile, { minSecKm: 330, maxSecKm: 360 });
  assert.equal(final.validation.version, final.version);
  // Fin du suivi : le coach perd l'accès, l'athlète garde son plan et son historique.
  await equipe.post('/api/admin/dossiers', { athlete: 'papa@exemple.test', statut: 'termine' });
  assert.equal((await coach.get(`/api/coach/athletes/${await idDe(a)}/plan`)).statut, 403);
  assert.equal((await a.get('/api/plan')).corps.plan.validation.statut, 'validee');
  assert.ok((await a.get('/api/plan/historique')).corps.changements.length >= 3);
});

test('ressentis : consentement obligatoire, données privées', async () => {
  const a = await compte('Quebec Test', 'quebec@exemple.test');
  assert.equal((await a.get('/api/ressentis')).statut, 403);
  await a.req('PUT', '/api/profil', { profil: { consentementSante: true } });
  assert.equal((await a.post('/api/ressentis', { zone: 'Genou', cote: 'gauche', intensite: 4, jour: isoLocal() })).statut, 201);
  assert.equal((await a.post('/api/ressentis', { zone: 'Genou', intensite: 11, jour: isoLocal() })).statut, 400);
  assert.equal((await a.get('/api/ressentis')).corps.entrees.length, 1);
});

test('parcours : distance calculée, dénivelé seulement avec altitudes', async () => {
  const a = await compte('Romeo Test', 'romeo@exemple.test');
  const r = await a.post('/api/parcours', { nom: 'Parcours de test', origine: 'dessin', segments: [[{ lat: 45.5, lon: -73.6 }, { lat: 45.51, lon: -73.6 }]] });
  assert.equal(r.statut, 201);
  assert.ok(Math.abs(r.corps.distanceM - 1112) < 5);
  assert.equal(r.corps.deniveleM, null);
  assert.equal((await a.post('/api/parcours', { nom: 'x', origine: 'dessin', segments: [] })).statut, 400);
});

test('photo de sortie : métadonnées de position retirées, visibilité respectée', async () => {
  const a = await compte('Sierra Test', 'sierra@exemple.test');
  const b = await compte('Tango Test', 'tango@exemple.test');
  const act = (await sortie(a, { visibilite: 'prive' })).corps.activite;
  const up = await a.req('POST', `/api/activites/${act.id}/medias`, undefined, { brut: jpegAvecExif(), type: 'image/jpeg' });
  assert.equal(up.statut, 201);
  const img = Buffer.from((await a.get(`/api/medias/${up.corps.id}`)).corps);
  assert.equal(img.includes('GPSLatitude'), false);
  assert.equal((await b.get(`/api/medias/${up.corps.id}`)).statut, 404, 'sortie privée : photo invisible');
  assert.equal((await a.req('POST', `/api/activites/${act.id}/medias`, undefined, { brut: Buffer.from('pas une image'), type: 'image/jpeg' })).statut, 400);
  for (let i = 0; i < 5; i++) await a.req('POST', `/api/activites/${act.id}/medias`, undefined, { brut: jpegAvecExif(), type: 'image/jpeg' });
  assert.equal((await a.req('POST', `/api/activites/${act.id}/medias`, undefined, { brut: jpegAvecExif(), type: 'image/jpeg' })).corps.erreur, 'album_plein');
  assert.equal((await a.req('DELETE', `/api/activites/${act.id}/medias/${up.corps.id}`)).statut, 200);
});

test('boutique : produits et panier par l’API Storefront (boutique fictive)', async () => {
  const a = await compte('Uniform Test', 'uniform@exemple.test');
  const b = (await a.get('/api/boutique')).corps;
  assert.equal(b.configure, 'complet');
  assert.equal(b.produits[0].titre, 'Produit fictif');
  const p = await a.post('/api/boutique/panier', { lignes: [{ variante: 'gid://shopify/ProductVariant/11', quantite: 2 }] });
  assert.equal(p.corps.checkoutUrl, 'https://boutique.exemple.test/checkouts/essai');
  assert.equal((await a.post('/api/boutique/panier', { lignes: [{ variante: 'n’importe quoi' }] })).statut, 400);
});

test('export des données puis suppression du compte', async () => {
  const a = await compte('Victor Test', 'victor@exemple.test');
  await sortie(a);
  const exp = (await a.get('/api/mes-donnees')).corps;
  assert.equal(exp.format, 'runax-export-1');
  assert.equal(exp.activites.length, 1);
  assert.equal(JSON.stringify(exp).includes('scrypt$'), false, 'aucune empreinte de mot de passe dans l’export');
  assert.equal((await a.req('DELETE', '/api/compte', { motDePasse: 'faux' })).statut, 401);
  assert.equal((await a.req('DELETE', '/api/compte', { motDePasse: 'motdepasse1' })).statut, 200);
  assert.equal((await new Client().post('/api/connexion', { courriel: 'victor@exemple.test', motDePasse: 'motdepasse1' })).statut, 401);
  assert.equal(app.base.get('SELECT COUNT(*) n FROM activites a LEFT JOIN utilisateurs u ON u.id = a.utilisateur_id WHERE u.id IS NULL').n, 0);
});

test('abonnements : profil public immédiat, profil privé sur demande, listes protégées', async () => {
  const pub = await compte('Whiskey Test', 'whiskey@exemple.test');
  const priv = await compte('Xray Test', 'xray@exemple.test');
  const lecteur = await compte('Yankee Test', 'yankee@exemple.test');
  await rendrePublic(pub);
  const [idPub, idPriv, idLect] = [await idDe(pub), await idDe(priv), await idDe(lecteur)];
  assert.equal((await lecteur.post(`/api/membres/${idPub}/suivre`)).corps.statut, 'accepte');
  assert.equal((await lecteur.get(`/api/membres/${idPriv}`)).corps.acces, false);
  assert.equal((await lecteur.get(`/api/membres/${idPriv}/abonnes`)).statut, 403);
  const act = (await sortie(priv, { visibilite: 'abonnes' })).corps.activite;
  assert.equal((await lecteur.get(`/api/activites/${act.id}`)).statut, 404);
  assert.equal((await lecteur.post(`/api/membres/${idPriv}/suivre`)).corps.statut, 'en_attente');
  assert.equal((await lecteur.get(`/api/activites/${act.id}`)).statut, 404, 'demande en attente : rien de visible');
  const dem = (await priv.get('/api/demandes')).corps;
  assert.equal(dem[0].id, idLect);
  await priv.post(`/api/demandes/${idLect}`, { decision: 'accepter' });
  assert.equal((await lecteur.get(`/api/activites/${act.id}`)).statut, 200);
  assert.equal((await lecteur.get(`/api/membres/${idPriv}`)).corps.activites.length, 1);
  const fil = (await lecteur.get('/api/fil?portee=abonnements')).corps.elements.map((x) => x.id);
  assert.ok(fil.includes(act.id));
  await priv.req('DELETE', `/api/abonnes/${idLect}`);
  assert.equal((await lecteur.get(`/api/activites/${act.id}`)).statut, 404, 'abonné retiré');
  const membresPrive = (await sortie(priv)).corps.activite;
  assert.equal((await priv.post(`/api/activites/${membresPrive.id}/publication`, { visibilite: 'membres' })).corps.erreur, 'profil_prive');
  assert.ok((await lecteur.get('/api/membres?q=whis')).corps.some((m) => m.id === idPub));
});

test('blocage : profil, sorties, commentaires, abonnements et messages coupés', async () => {
  const a = await compte('Zulu Test', 'zulu@exemple.test');
  const b = await compte('Ambre Test', 'ambre@exemple.test');
  await rendrePublic(a); await rendrePublic(b);
  const [ia, ib] = [await idDe(a), await idDe(b)];
  await b.post(`/api/membres/${ia}/suivre`);
  const act = (await sortie(a, { visibilite: 'membres' })).corps.activite;
  await b.post(`/api/activites/${act.id}/commentaires`, { texte: 'Avant blocage' });
  await a.req('PUT', '/api/profil/photo', undefined, { brut: jpegAvecExif(), type: 'image/jpeg' });
  assert.equal((await b.get(`/api/membres/${ia}/photo`)).statut, 200);
  assert.equal((await a.post(`/api/membres/${ib}/blocage`)).statut, 200);
  assert.equal((await b.get(`/api/membres/${ia}/photo`)).statut, 404, 'photo de profil invisible après blocage');
  assert.equal((await b.get(`/api/membres/${ia}`)).statut, 404);
  assert.equal((await b.get(`/api/activites/${act.id}`)).statut, 404);
  assert.equal((await a.get(`/api/activites/${act.id}/commentaires`)).corps.length, 0, 'commentaires du compte bloqué masqués');
  assert.equal((await b.post(`/api/membres/${ia}/suivre`)).statut, 404);
  assert.equal((await b.post('/api/conversations', { destinataire: ia, texte: 'Bonjour' })).statut, 403);
  assert.ok(!(await b.get('/api/membres?q=zulu')).corps.length);
  assert.equal((await a.get('/api/blocages')).corps[0].id, ib);
  await a.req('DELETE', `/api/membres/${ib}/blocage`);
  assert.equal((await b.get(`/api/membres/${ia}`)).statut, 200);
  assert.equal((await b.get(`/api/membres/${ia}`)).corps.relation.suit, null, 'le blocage a supprimé l’abonnement');
  assert.equal((await b.post('/api/signalements', { type: 'membre', id: ia, motif: 'Signalement de test' })).statut, 200);
});

test('messages privés : réglage du destinataire, lecture, conversation', async () => {
  const a = await compte('Bleu Test', 'bleu@exemple.test');
  const b = await compte('Cyan Test', 'cyan@exemple.test');
  const [ia, ib] = [await idDe(a), await idDe(b)];
  assert.equal((await a.post('/api/conversations', { destinataire: ib, texte: 'Bonjour' })).corps.erreur, 'messages_refuses', 'par défaut : seulement les personnes suivies');
  await rendrePublic(a);
  await b.post(`/api/membres/${ia}/suivre`);
  const c = await a.post('/api/conversations', { destinataire: ib, texte: 'Bonjour, message de test' });
  assert.equal(c.statut, 201);
  assert.equal((await b.get('/api/moi')).corps.messagesNonLus, 1);
  const conv = (await b.get(`/api/conversations/${c.corps.id}`)).corps;
  assert.equal(conv.messages[0].texte, 'Bonjour, message de test');
  assert.equal((await b.get('/api/moi')).corps.messagesNonLus, 0);
  assert.equal((await b.post(`/api/conversations/${c.corps.id}/messages`, { texte: 'Réponse de test' })).statut, 201);
  await b.req('PUT', '/api/profil', { profil: { messages: 'personne' } });
  assert.equal((await a.post(`/api/conversations/${c.corps.id}/messages`, { texte: 'Encore' })).statut, 201, 'une conversation où le destinataire a déjà répondu reste ouverte');
  const intrus = await compte('Dune Test', 'dune@exemple.test');
  assert.equal((await intrus.get(`/api/conversations/${c.corps.id}`)).statut, 404);
});

test('groupes : ouverts, sur demande, discussions réservées aux membres', async () => {
  const a = await compte('Ecru Test', 'ecru@exemple.test');
  const b = await compte('Fauve Test', 'fauve@exemple.test');
  const ib = await idDe(b);
  const ouvert = (await a.post('/api/groupes', { nom: 'Groupe ouvert de test', description: 'Essai' })).corps.id;
  const ferme = (await a.post('/api/groupes', { nom: 'Groupe privé de test', prive: true })).corps.id;
  assert.equal((await b.post(`/api/groupes/${ouvert}/adhesion`)).corps.statut, 'membre');
  assert.equal((await b.post(`/api/espaces/groupe-${ouvert}/discussions`, { texte: 'Salut le groupe' })).statut, 201);
  assert.equal((await b.post(`/api/groupes/${ferme}/adhesion`)).corps.statut, 'en_attente');
  assert.equal((await b.get(`/api/espaces/groupe-${ferme}/discussions`)).statut, 403);
  assert.equal((await b.get(`/api/groupes/${ferme}`)).corps.liste, undefined);
  assert.equal((await a.get(`/api/groupes/${ferme}`)).corps.demandes[0].id, ib);
  await a.post(`/api/groupes/${ferme}/demandes/${ib}`, { decision: 'accepter' });
  assert.equal((await b.get(`/api/espaces/groupe-${ferme}/discussions`)).statut, 200);
  assert.equal((await b.req('DELETE', `/api/groupes/${ferme}`)).statut, 403);
  assert.equal((await a.req('DELETE', `/api/groupes/${ferme}`)).statut, 200);
});

test('photo de couverture : choisie par le membre, sans métadonnées, visible selon la confidentialité', async () => {
  const a = await compte('Couverture Test', 'couverture@exemple.test');
  const b = await compte('Voisin Test', 'voisin-couverture@exemple.test');
  const ia = await idDe(a);
  assert.equal((await a.req('PUT', '/api/profil/couverture', undefined, { brut: Buffer.from('pas une image'), type: 'image/jpeg' })).statut, 400);
  assert.equal((await a.req('PUT', '/api/profil/couverture', undefined, { brut: jpegAvecExif(), type: 'image/jpeg' })).statut, 200);
  const moi = (await a.get('/api/moi')).corps;
  assert.ok(moi.couverture, 'le compte sait qu’il a une couverture');
  const img = Buffer.from((await a.get(`/api/membres/${ia}/couverture`)).corps);
  assert.equal(img.includes('GPSLatitude'), false, 'position retirée');
  // Profil privé : ni la couverture ni son indication ne sont visibles d'un non-abonné.
  assert.equal((await b.get(`/api/membres/${ia}/couverture`)).statut, 404);
  assert.equal((await b.get(`/api/membres/${ia}`)).corps.couverture, undefined);
  await rendrePublic(a);
  assert.equal((await b.get(`/api/membres/${ia}/couverture`)).statut, 200);
  assert.ok((await b.get(`/api/membres/${ia}`)).corps.couverture);
  // Blocage : plus rien.
  await a.post(`/api/membres/${await idDe(b)}/blocage`);
  assert.equal((await b.get(`/api/membres/${ia}/couverture`)).statut, 404);
  // Retrait.
  assert.equal((await a.req('DELETE', '/api/profil/couverture')).statut, 200);
  assert.equal((await a.get(`/api/membres/${ia}/couverture`)).statut, 404);
  assert.equal((await a.get('/api/moi')).corps.couverture, null);
});

test('inscription : la version des conditions acceptées est enregistrée et exportée', async () => {
  const c = new Client();
  const r = await c.post('/api/inscription', { nom: 'Conditions Test', courriel: 'conditions@exemple.test', motDePasse: 'motdepasse1', conditions: true, versionConditions: '2026-12-03' });
  assert.equal(r.statut, 201);
  const moi = (await c.get('/api/moi')).corps;
  assert.equal(moi.profil.conditionsAcceptees.version, '2026-12-03');
  assert.ok(moi.profil.conditionsAcceptees.le > 0);
  const refus = await new Client().post('/api/inscription', { nom: 'Sans Accord', courriel: 'sans-accord@exemple.test', motDePasse: 'motdepasse1', conditions: false });
  assert.equal(refus.statut, 400);
  assert.ok(refus.corps.details.conditions);
});
