// Démarrage, routage et navigation de l'application RUNAX.

import { etat, chargerConfig, chargerMoi, surChangement } from './etat.mjs';
import { icone, toast, erreurBloc, chargement } from './ui.mjs';
import { E, abonner, restaurer } from './enregistreur.mjs';
import { envoyerFile } from './sync.mjs';
import { duree } from '../../shared/format.mjs';
import './apparence-module.mjs';
import { mesures } from '../../shared/track.mjs';

const ROUTES = [
  ['bienvenue', () => import('./vues/compte.mjs'), { public: true }],
  ['compte/:action', () => import('./vues/compte.mjs'), { public: true }],
  ['compte/:action/:jeton', () => import('./vues/compte.mjs'), { public: true }],
  ['configuration', () => import('./vues/configuration.mjs')],
  ['accueil', () => import('./vues/accueil.mjs')],
  ['entrainement', () => import('./vues/entrainement.mjs')],
  ['entrainement/seance/:id', () => import('./vues/seance.mjs')],
  ['entrainement/course', () => import('./vues/course.mjs')],
  ['entrainement/course/:id', () => import('./vues/course.mjs')],
  ['assistant', () => import('./vues/assistant.mjs')],
  ['coaching', () => import('./vues/coaching.mjs')],
  ['objectif', () => import('./vues/objectif.mjs')],
  ['seances', () => import('./vues/seances.mjs')],
  ['seances/:type', () => import('./vues/seances.mjs')],
  ['seances/perso/:id', () => import('./vues/seance-perso.mjs')],
  ['recuperation', () => import('./vues/recuperation.mjs')],
  ['enregistrer', () => import('./vues/enregistrer.mjs')],
  ['activite/:id', () => import('./vues/activite.mjs')],
  ['vous', () => import('./vues/vous.mjs')],
  ['progression', () => import('./vues/progression.mjs')],
  ['bilan', () => import('./vues/bilan.mjs')],
  ['bilan/:annee', () => import('./vues/bilan.mjs')],
  ['historique', () => import('./vues/historique.mjs')],
  ['cartes', () => import('./vues/cartes.mjs')],
  ['cartes/:id', () => import('./vues/cartes.mjs')],
  ['club', () => import('./vues/club.mjs')],
  ['club/:onglet', () => import('./vues/club.mjs')],
  ['evenement/:id', () => import('./vues/evenement.mjs')],
  ['notifications', () => import('./vues/notifications.mjs')],
  ['publier/:id', () => import('./vues/publier.mjs')],
  ['membre/:id', () => import('./vues/membre.mjs')],
  ['relations/:onglet', () => import('./vues/relations.mjs')],
  ['relations/:onglet/:id', () => import('./vues/relations.mjs')],
  ['messages', () => import('./vues/messages.mjs')],
  ['messages/:id', () => import('./vues/messages.mjs')],
  ['messages/nouveau/:uid', () => import('./vues/messages.mjs')],
  ['groupe/:id', () => import('./vues/groupe.mjs')],
  ['boutique', () => import('./vues/boutique.mjs')],
  ['reglages', () => import('./vues/reglages.mjs')],
  ['reglages/:page', () => import('./vues/reglages.mjs')],
  ['appareils', () => import('./vues/appareils.mjs')],
  ['aide', () => import('./vues/aide.mjs')],
  ['coach', () => import('./vues/coach.mjs')],
  ['coach/athlete/:id', () => import('./vues/coach-athlete.mjs')],
  ['plan/suivi', () => import('./vues/suivi.mjs')],
  ['plan-course', () => import('./vues/plan-course.mjs')],
  ['plan-course/:id', () => import('./vues/plan-course.mjs')],
  ['decouvrir', () => import('./vues/decouvrir.mjs')],
  ['invitations', () => import('./vues/invitations.mjs')],
  ['partage-profil', () => import('./vues/partage-profil.mjs')],
  ['p/:jeton', () => import('./vues/profil-partage.mjs'), { public: true }],
  ['direct/:jeton', () => import('./vues/direct.mjs'), { public: true }],
  ['competition/:id', () => import('./vues/competition.mjs'), { public: true }],
  ['essai-terrain', () => import('./vues/essai-terrain.mjs')],
  ['segments', () => import('./vues/segments.mjs')],
  ['segment/:id', () => import('./vues/segment.mjs')],
  ['materiel', () => import('./vues/materiel.mjs')],
  ['materiel/:id', () => import('./vues/materiel.mjs')],
  ['legal/:doc', () => import('./vues/legal.mjs'), { public: true }],
  ['evenement/:id/competition', () => import('./vues/competition-organiser.mjs')],
  ['admin', () => import('./vues/admin.mjs')],
];

const ONGLETS = [
  ['accueil', 'Accueil', 'accueil'], ['entrainement', 'Entraînement', 'entrainement'], ['enregistrer', 'Enregistrer', 'enregistrer'],
  ['club', 'Communauté', 'club'], ['vous', 'Vous', 'vous'],
];

function trouver(chemin) {
  const parts = chemin.split('/').filter(Boolean);
  for (const [motif, charger, opts = {}] of ROUTES) {
    const m = motif.split('/');
    if (m.length !== parts.length) continue;
    const params = {};
    if (m.every((s, i) => (s.startsWith(':') ? ((params[s.slice(1)] = decodeURIComponent(parts[i])), true) : s === parts[i]))) return { charger, params, opts, motif };
  }
  return null;
}

let vueCourante = null;
let jeton = 0;
let moiRafraichiLe = Date.now();

/** Met à jour les compteurs (messages, demandes, notifications) sans bloquer l'affichage. */
function rafraichirMoi() {
  if (!etat.moi || Date.now() - moiRafraichiLe < 30000) return;
  moiRafraichiLe = Date.now();
  chargerMoi().then(() => majNav(location.hash.replace(/^#\/?/, ''), !document.getElementById('nav').hidden)).catch(() => {});
}

async function afficher() {
  rafraichirMoi();
  const chemin = location.hash.replace(/^#\/?/, '').split('?')[0] || (etat.moi ? 'accueil' : 'bienvenue');
  const route = trouver(chemin) || trouver('accueil');
  if (!route.opts.public && !etat.moi) { location.replace('#/bienvenue'); return; }
  if (etat.moi && route.motif === 'bienvenue') { location.replace('#/accueil'); return; }
  const racine = document.getElementById('app');
  const n = ++jeton;
  try { vueCourante?.quitter?.(); } catch (e) { console.error(e); }
  vueCourante = null;
  let vue;
  try {
    const mod = await route.charger();
    if (n !== jeton) return;
    vue = await mod.default(route.params, chemin);
  } catch (e) {
    console.error(e);
    if (n !== jeton) return;
    racine.innerHTML = `<div class="contenu" style="padding-top:40px">${erreurBloc(e)}</div>`;
    racine.querySelector('[data-action=recharger]')?.addEventListener('click', afficher);
    majNav(chemin, true);
    return;
  }
  if (n !== jeton) return;
  if (vue.redirection) { location.replace(vue.redirection); return; }
  vueCourante = vue;
  // Chaque écran reçoit son propre conteneur : ses gestionnaires d'événements disparaissent avec lui
  // au changement d'écran (ils ne s'accumulent pas sur #app).
  const conteneur = document.createElement('div');
  conteneur.className = 'vue';
  conteneur.innerHTML = vue.html;
  racine.replaceChildren(conteneur);
  racine.classList.toggle('sans-nav', !!vue.sansNav);
  majNav(chemin, !vue.sansNav && !!etat.moi);
  window.scrollTo(0, 0);
  conteneur.querySelectorAll('[data-action=recharger]').forEach((b) => b.addEventListener('click', afficher));
  try { await vue.apres?.(conteneur); } catch (e) { console.error(e); toast(e.message || 'Erreur', 'erreur'); }
  const titre = conteneur.querySelector('h1')?.textContent?.trim();
  document.title = titre && titre !== 'RUNAX' ? `${titre} · RUNAX` : 'RUNAX';
}

function majNav(chemin, visible) {
  const nav = document.getElementById('nav');
  nav.hidden = !visible;
  if (!visible) { majBandeau(chemin); return; }
  const racine = chemin.split('/')[0];
  const actif = { segments: 'vous', segment: 'vous', materiel: 'vous', progression: 'vous', bilan: 'vous', historique: 'vous', cartes: 'vous', reglages: 'vous', appareils: 'vous', aide: 'vous', boutique: 'vous', activite: 'vous',
    seances: 'entrainement', objectif: 'entrainement', recuperation: 'entrainement', evenement: 'club', notifications: 'accueil',
    publier: 'vous', membre: 'club', relations: 'club', messages: 'club', groupe: 'club', coach: 'vous', admin: 'vous', plan: 'entrainement', 'plan-course': 'entrainement' }[racine] || racine;
  const badge = (id) => {
    const n = id === 'club' ? (etat.moi?.messagesNonLus || 0) + (etat.moi?.demandes || 0) : 0;
    return n ? `<span class="pastille" style="top:2px;right:calc(50% - 22px)">${n}</span>` : '';
  };
  nav.innerHTML = `<ul>${ONGLETS.map(([id, lib, ic]) => id === 'enregistrer'
    ? `<li><a class="rec" href="#/enregistrer" ${actif === id ? 'aria-current="page"' : ''}><span class="enregistrer">${icone(ic)}</span><span>${lib}</span></a></li>`
    : `<li><a href="#/${id}" style="position:relative" ${actif === id ? 'aria-current="page"' : ''}>${icone(ic)}<span>${lib}</span>${badge(id)}</a></li>`).join('')}</ul>`;
  majBandeau(chemin);
}

/** Bandeau « sortie en cours » visible sur les autres écrans. */
function majBandeau(chemin = location.hash.slice(2)) {
  const b = document.getElementById('bandeau');
  const actif = E.trace && ['enregistrement', 'interrompue', 'termine'].includes(E.phase) && !chemin.startsWith('enregistrer');
  if (!actif) { b.innerHTML = ''; return; }
  const m = mesures(E.trace, Date.now());
  const texte = E.phase === 'interrompue' ? 'Sortie interrompue : reprendre ou terminer'
    : E.phase === 'termine' ? 'Sortie terminée : à enregistrer' : `${E.trace.etat === 'pause' ? 'En pause' : 'Sortie en cours'} · ${duree(m.dureeMs)}`;
  b.innerHTML = `<a class="bandeau-sortie" href="#/enregistrer"><span class="point"></span><span class="flex1">${texte}</span>${icone('chevron')}</a>`;
}

async function demarrer() {
  const racine = document.getElementById('app');
  racine.innerHTML = chargement();
  try { await chargerConfig(); } catch (e) {
    const { lire } = await import('./stockage.mjs');
    etat.config = await lire('cache', 'config').catch(() => null);
    if (!etat.config) {
      racine.innerHTML = `<div class="contenu" style="padding-top:60px">${erreurBloc(e)}</div>`;
      racine.querySelector('[data-action=recharger]')?.addEventListener('click', () => location.reload());
      return;
    }
  }
  try { await chargerMoi(); } catch (e) { toast(e.message, 'erreur'); }
  if (etat.moi) {
    await restaurer();
    envoyerFile();
  }
  abonner(() => majBandeau());
  setInterval(() => majBandeau(), 1000);
  surChangement((quoi) => { if (quoi === 'session') afficher(); });
  window.addEventListener('hashchange', afficher);
  if (etat.moi && E.phase === 'interrompue' && !location.hash.startsWith('#/enregistrer')) location.hash = '#/enregistrer';
  else afficher();
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !window.Capacitor) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

demarrer();
