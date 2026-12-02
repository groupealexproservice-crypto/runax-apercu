// Matériel (chaussures) et objectif de volume : kilométrage réel, alertes à la limite choisie, droits.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';
import { niveauUsure, avancementVolume, validerObjectifVolume, bornesPeriode } from '../shared/materiel.mjs';

test('usure et objectif de volume : calculs purs', () => {
  assert.deepEqual(niveauUsure(500e3, null), { niveau: 0, ratio: null });
  assert.equal(niveauUsure(559e3, 700e3).niveau, 0);
  assert.equal(niveauUsure(560e3, 700e3).niveau, 1);
  assert.equal(niveauUsure(700e3, 700e3).niveau, 2);
  assert.equal(validerObjectifVolume({ periode: 'semaine', distanceM: 600e3 }), null, 'au-delà de 500 km par semaine');
  assert.deepEqual(validerObjectifVolume({ periode: 'mois', distanceM: 120e3, portee: 'x' }), { periode: 'mois', distanceM: 120000, portee: 'course' });
  assert.deepEqual(bornesPeriode('mois', '2026-02-11'), { debut: '2026-02-01', fin: '2026-02-28' });
  assert.deepEqual(bornesPeriode('annee', '2026-02-11'), { debut: '2026-01-01', fin: '2026-12-31' });
  const acts = [
    { id: 'a', jour: '2026-11-30', sport: 'course', distanceM: 8000 },
    { id: 'b', jour: '2026-12-01', sport: 'velo', distanceM: 30000 },
    { id: 'c', jour: '2026-12-02', sport: 'course', distanceM: 6000, aVerifier: true },
    { id: 'd', jour: '2026-11-29', sport: 'course', distanceM: 10000 },
  ];
  const av = avancementVolume(acts, { periode: 'semaine', distanceM: 20000, portee: 'course' }, '2026-12-02');
  assert.equal(av.distanceM, 8000, 'vélo, doublon possible et semaine précédente exclus');
  assert.equal(av.cibleM, 20000);
  assert.equal(av.resteM, 12000);
  assert.equal(av.joursRestants, 4);
  assert.equal(avancementVolume(acts, { periode: 'semaine', distanceM: 20000, portee: 'tous' }, '2026-12-02').distanceM, 38000);
});

let app, base, dossier;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-materiel-'));
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_SAUVEGARDES: '0' }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const r = await fetch(base + chemin, { method: methode, headers: { 'X-Runax': '1', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  return { get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), patch: (c, b) => req('PATCH', c, b), put: (c, b) => req('PUT', c, b), del: (c) => req('DELETE', c) };
}
async function compte(nom, courriel) { const c = client(); await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true }); return c; }
let jour = 0;
async function sortie(c, extra = {}, { sport = 'course', secondes = 1000, debut } = {}) {
  const { candidats, dernierBonT, dernierFix, ...trace } = courseFictive({ secondes, vitesse: 3, sport, debut: debut ?? Date.UTC(2026, 9, 1, 12) + (jour += 1) * 86400e3 });
  const r = await c.post('/api/activites', { id: crypto.randomUUID(), trace, titre: 'Sortie fictive (test)', ...extra });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  return r.corps.activite;
}

test('chaussures : association par défaut, kilométrage, alertes à 80 % puis 100 %, doublon non compté, droits', async () => {
  const a = await compte('Matériel A', 'materiel-a@exemple.test');
  const b = await compte('Matériel B', 'materiel-b@exemple.test');
  assert.equal((await a.post('/api/materiel', { nom: '' })).statut, 400);
  assert.equal((await a.post('/api/materiel', { nom: 'X', limiteM: 10 })).corps.details.limite, 'Limite entre 50 et 5 000 km, ou vide.');
  // Paire déjà utilisée 46 km avant RUNAX, alerte fixée à 60 km (ce qui est déclaré à l'ajout n'alerte pas).
  const cree = await a.post('/api/materiel', { nom: 'Chaussures de route (test)', marque: 'Modèle fictif', sports: ['course'], distanceInitialeM: 46000, limiteM: 60000 });
  assert.equal(cree.statut, 201, JSON.stringify(cree.corps));
  const id = cree.corps.materiel.id;
  assert.equal(cree.corps.materiel.distanceM, 46000);
  // Une deuxième paire « par défaut pour la course » reprend ce rôle à la première.
  const trail = await a.post('/api/materiel', { nom: 'Chaussures de trail (test)', sports: ['trail', 'course'] });
  assert.equal(trail.corps.materiel.limiteM, 700000, 'limite par défaut pour des chaussures');
  let liste = (await a.get('/api/materiel')).corps.materiel;
  assert.deepEqual(liste.find((m) => m.id === id).sports, []);
  await a.patch(`/api/materiel/${id}`, { sports: ['course'] });
  liste = (await a.get('/api/materiel')).corps.materiel;
  assert.deepEqual(liste.find((m) => m.id === trail.corps.materiel.id).sports, ['trail']);

  const notifs = async () => (await a.get('/api/notifications')).corps.filter((n) => n.type === 'materiel');
  const s1 = await sortie(a); // ≈ 3 km → 49 km : plus de 80 % de 60 km → première alerte
  let det = (await a.get(`/api/activites/${s1.id}`)).corps;
  assert.equal(det.materiel.id, id, 'chaussures par défaut pour la course');
  let n = await notifs();
  assert.equal(n.length, 1);
  assert.match(n[0].texte, /80 % de la limite que tu as fixée \(60[\d,]* km\)/);
  await sortie(a); // ≈ 52 km : pas de nouvelle alerte
  assert.equal((await notifs()).length, 1);
  await sortie(a, {}, { secondes: 3000 }); // ≈ 61 km : limite atteinte
  n = await notifs();
  assert.equal(n.length, 2);
  assert.match(n[0].texte, /la limite que tu as fixée \(60[\d,]* km\) est atteinte/);
  assert.equal(n[0].lien, `#/materiel/${id}`);
  await sortie(a); // déjà alerté : rien
  assert.equal((await notifs()).length, 2);
  // Doublon possible (même séance d'une autre source) : pas compté.
  const avant = (await a.get(`/api/materiel/${id}`)).corps.materiel.distanceM;
  const debutDouble = Date.UTC(2026, 9, 1, 12) + jour * 86400e3 + 30e3;
  await sortie(a, {}, { debut: debutDouble, secondes: 900 });
  const fiche = (await a.get(`/api/materiel/${id}`)).corps;
  assert.equal(fiche.materiel.distanceM, avant);
  assert.equal(fiche.sorties.filter((x) => x.aVerifier).length, 1);
  // Sortie sans chaussures, puis choix explicite sur la page de la sortie.
  const s5 = await sortie(a, { materielId: null });
  assert.equal((await a.get(`/api/activites/${s5.id}`)).corps.materiel, null);
  assert.equal((await a.patch(`/api/activites/${s5.id}`, { materielId: trail.corps.materiel.id })).statut, 200);
  assert.equal((await a.get(`/api/activites/${s5.id}`)).corps.materiel.nom, 'Chaussures de trail (test)');
  // Vélo : aucune paire par défaut.
  assert.equal((await a.get(`/api/activites/${(await sortie(a, {}, { sport: 'velo' })).id}`)).corps.materiel, null);
  // Le matériel d'une autre personne : ni visible, ni modifiable, ni associable.
  assert.equal((await b.get(`/api/materiel/${id}`)).statut, 404);
  assert.equal((await b.patch(`/api/materiel/${id}`, { nom: 'Volé' })).statut, 404);
  assert.equal((await b.post('/api/activites', { id: crypto.randomUUID(), trace: (({ candidats, dernierBonT, dernierFix, ...t }) => t)(courseFictive({ debut: Date.UTC(2026, 9, 25, 12) })), materielId: id })).statut, 404);
  assert.deepEqual((await b.get('/api/materiel')).corps.materiel, []);
  // Limite relevée : l'alerte pourra revenir plus tard ; retirer enlève le rôle par défaut.
  const relevee = await a.patch(`/api/materiel/${id}`, { limiteM: 800000 });
  assert.equal(relevee.corps.materiel.usure.niveau, 0);
  const retire = await a.patch(`/api/materiel/${id}`, { retire: true });
  assert.equal(retire.corps.materiel.retire, true);
  assert.deepEqual(retire.corps.materiel.sports, []);
  // Export des données : le matériel en fait partie.
  assert.equal((await a.get('/api/mes-donnees')).corps.materiel.length, 2);
  // Suppression : les sorties restent, sans matériel.
  assert.equal((await a.del(`/api/materiel/${id}`)).statut, 200);
  assert.equal((await a.get(`/api/activites/${s1.id}`)).corps.materiel, null);
});

test('objectif de volume enregistré dans le profil, refusé hors limites, retiré par null', async () => {
  const c = await compte('Objectif Volume', 'objectif-volume@exemple.test');
  const ok = await c.put('/api/profil', { profil: { objectifVolume: { periode: 'mois', distanceM: 150000, portee: 'course' } } });
  assert.deepEqual(ok.corps.profil.objectifVolume, { periode: 'mois', distanceM: 150000, portee: 'course' });
  const ko = await c.put('/api/profil', { profil: { objectifVolume: { periode: 'semaine', distanceM: 900000 } } });
  assert.equal(ko.statut, 400);
  assert.equal(ko.corps.erreur, 'objectif_invalide');
  assert.equal((await c.put('/api/profil', { profil: { objectifVolume: null } })).corps.profil.objectifVolume, null);
});
