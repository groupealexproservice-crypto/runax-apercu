// Enregistreur de sortie : position réelle → trace (shared/track.mjs) → sauvegarde sur l'appareil.
// Il continue quand on change d'écran dans l'application. Il est sauvegardé toutes les 5 secondes :
// après un rechargement ou une fermeture, la sortie peut être reprise ou terminée.

import * as T from '../../shared/track.mjs';
import { creerGuidage, avancerGuidage, passerEtape, etatGuidage, phraseEtape } from '../../shared/seances.mjs';
import { sport as sportDe } from '../../shared/sports.mjs';
import { allure as fAllure, duree as fDuree } from '../../shared/format.mjs';
import { isoLocal } from '../../shared/dates.mjs';
import * as gps from './gps.mjs';
import * as stock from './stockage.mjs';
import { dire } from './voix.mjs';
import { etat as app } from './etat.mjs';
import { mettreEnFile, envoyerFile } from './sync.mjs';
import { api } from './api.mjs';
import * as essai from './essai-terrain.mjs';
import { detecterArret, detecterReprise, glisser } from '../../shared/auto-pause.mjs';
import { planAllure, ecartPlan, phraseEcart } from '../../shared/strategie.mjs';
import { creerSuivi, avancerSuivi, etatSuivi } from '../../shared/suivi-parcours.mjs';

export const E = {
  phase: 'inactif', // inactif | preparation | enregistrement | interrompue | termine
  sport: 'course', avecGps: true, seance: null, trace: null, guidage: null,
  position: null, erreurGps: null, gpsActif: false,
  voix: { active: false, etapes: true, km: true, vibrations: true },
  series: [],
  kmAnnonce: 0, sauveLe: 0, cacheLe: null, utilisateurId: null, resume: null,
  // Plan d'allure (temps visé + stratégie), pause automatique, parcours suivi.
  allure: null, allureFinie: false,
  autoPause: false, pauseAuto: false, autoPauseGrace: 0,
  parcours: null, suivi: null,
};

const CLE_AUTO_PAUSE = 'runax:auto-pause';
function autoPauseMemorisee() { try { return localStorage.getItem(CLE_AUTO_PAUSE) === '1'; } catch { return false; } }

let fenetre = []; // positions des 30 dernières secondes (pause automatique), jamais sauvegardées
let dernierTic = null; // dernière mesure {dureeMs, distanceM} du minuteur : bornes exactes des étapes
let planCache = { cle: null, plan: null };
/** Plan d'allure calculé (gardé tant que le temps, la distance et la stratégie ne changent pas). */
export function planCourant() {
  if (!E.allure) return null;
  const cle = JSON.stringify(E.allure);
  if (planCache.cle !== cle) {
    try { planCache = { cle, plan: planAllure(E.allure) }; } catch { planCache = { cle, plan: null }; }
  }
  return planCache.plan;
}

const abonnes = new Set();
export const abonner = (fn) => (abonnes.add(fn), () => abonnes.delete(fn));
const emettre = () => abonnes.forEach((f) => { try { f(E); } catch (e) { console.error(e); } });

let arretGps = null, minuteur = null, verrou = null;

function annoncer(texte, type) {
  // Vibrations aux changements d'étape (mode silencieux : ni voix ni vibrations, texte seul à l'écran).
  if (type === 'etape' && E.voix.vibrations && typeof navigator !== 'undefined' && navigator.vibrate) { try { navigator.vibrate([180, 90, 180]); essai.annonce({ vibration: true }); } catch { /* non pris en charge */ } }
  if (!E.voix.active) return;
  if (type === 'etape' && !E.voix.etapes) return;
  if (type === 'km' && !E.voix.km) return;
  if (dire(texte)) essai.annonce({ voix: true });
}

// --- GPS -------------------------------------------------------------------
export function activerGps() {
  if (arretGps || !E.avecGps) return;
  E.erreurGps = null;
  arretGps = gps.suivre((p) => {
    E.position = p;
    E.erreurGps = null;
    if (E.phase === 'enregistrement') essai.position(p);
    if (E.phase === 'enregistrement' && E.trace) {
      fenetre = glisser(fenetre, p);
      const r = T.ajouterPosition(E.trace, p);
      if (r === 'lacune' || r === 'nouveau-segment') annoncer('Signal GPS retrouvé.', 'etape');
      pauseAutomatique(p);
      suivreParcours(p);
    }
    emettre();
  }, (err) => {
    E.erreurGps = err;
    if (err.code === 'refusee' || err.code === 'non-securise' || err.code === 'aucune-source') { arretGps?.(); arretGps = null; }
    emettre();
  });
  E.gpsActif = true;
  emettre();
}

/** Pause et reprise automatiques (réglage de l'appareil, désactivé par défaut). */
function pauseAutomatique(p) {
  if (!E.autoPause || !E.avecGps) return;
  if (E.trace.etat === 'enregistrement' && p.t > E.autoPauseGrace) {
    const debut = detecterArret(fenetre, p.t, { sport: E.sport });
    if (debut != null && T.pauseAuto(E.trace, debut, p.t)) { E.pauseAuto = true; annoncer('Pause automatique.', 'etape'); sauver(); }
  } else if (E.trace.etat === 'pause' && E.pauseAuto) {
    const debut = detecterReprise(fenetre, p.t);
    if (debut != null && T.reprendre(E.trace, debut)) {
      // Les positions du mouvement qui a déclenché la reprise sont gardées.
      for (const q of fenetre) if (q.t >= debut) T.ajouterPosition(E.trace, q);
      E.pauseAuto = false;
      annoncer('Reprise.', 'etape'); sauver();
    }
  }
}

const ANNONCES_PARCOURS = { hors: 'Attention : tu t’écartes du parcours.', retour: 'De retour sur le parcours.', arrivee: 'Fin du parcours.' };
function suivreParcours(p) {
  if (!E.parcours || !E.suivi) return;
  for (const ev of avancerSuivi(E.suivi, E.parcours, p)) {
    if (ANNONCES_PARCOURS[ev]) annoncer(ANNONCES_PARCOURS[ev], 'etape');
  }
}

function couperGps() {
  arretGps?.(); arretGps = null; E.gpsActif = false;
}

// --- Écran allumé ------------------------------------------------------------
async function garderEcran() {
  try { if ('wakeLock' in navigator && !verrou) { verrou = await navigator.wakeLock.request('screen'); essai.ecranGarde(true); verrou.addEventListener('release', () => { verrou = null; }); } } catch { /* refusé par le système */ }
}
function libererEcran() { verrou?.release?.(); verrou = null; }

document.addEventListener('visibilitychange', () => {
  if (E.phase !== 'enregistrement') return;
  essai.visibilite(document.visibilityState);
  if (document.visibilityState === 'hidden') { E.cacheLe = Date.now(); sauver(); return; }
  garderEcran();
  if (E.cacheLe) {
    // Interruption seulement si aucune position n'est arrivée pendant que l'application était cachée.
    const dernier = E.trace?.dernierFix?.t || 0;
    if (E.avecGps && dernier < Date.now() - 8000) T.noterInterruption(E.trace, E.cacheLe, Date.now(), 'arriere-plan');
    E.cacheLe = null;
    sauver(); emettre();
  }
});

// --- Cycle de vie ---------------------------------------------------------------
export function preparer({ sport, seance = null, avecGps, allure = null, parcours = null }) {
  if (E.phase === 'enregistrement') return;
  E.phase = 'preparation';
  E.sport = sport;
  E.avecGps = avecGps ?? !!sportDe(sport)?.gps;
  E.seance = seance;
  E.allure = allure;
  E.parcours = parcours;
  E.autoPause = autoPauseMemorisee();
  E.voix = { active: false, etapes: true, km: true, vibrations: true, ...(app.moi?.profil?.voix || {}) };
  E.resume = null;
  E.series = [];
  if (!E.avecGps) couperGps();
  emettre();
}

export function choisirSport(sport) {
  E.sport = sport;
  if (!sportDe(sport)?.gps) { E.avecGps = false; couperGps(); }
  emettre();
}

export function sansGps(valeur) {
  E.avecGps = !valeur;
  if (valeur) couperGps();
  emettre();
}

export function regler(voix) { E.voix = { ...E.voix, ...voix }; sauver(); emettre(); }

/** Plan d'allure : { distanceM, tempsS, strategie, pasM, statut, libelle, mention } ou null. */
export function choisirAllure(a) { E.allure = a || null; emettre(); }
/** Parcours préparé (shared/suivi-parcours.mjs) ou null. */
export function choisirParcours(p) { E.parcours = p || null; emettre(); }
/** Pause automatique : réglage gardé sur cet appareil. */
export function reglerAutoPause(actif) {
  E.autoPause = !!actif;
  try { localStorage.setItem(CLE_AUTO_PAUSE, actif ? '1' : '0'); } catch { /* stockage indisponible */ }
  sauver(); emettre();
}

/** Carnet de séries (musculation) : gardé avec la sortie en cours, sauvegardé sur l'appareil. */
export function ajouterSerie({ exercice, repetitions, chargeKg }) {
  const r = Number(repetitions);
  if (!String(exercice || '').trim() || !Number.isInteger(r) || r < 1 || r > 500) throw new Error('Indique l’exercice et le nombre de répétitions (1 à 500).');
  const c = chargeKg === '' || chargeKg == null ? null : Number(String(chargeKg).replace(',', '.'));
  if (c != null && !(c >= 0 && c <= 500)) throw new Error('Charge entre 0 et 500 kg.');
  E.series = [...(E.series || []), { exercice: String(exercice).trim().slice(0, 60), repetitions: r, chargeKg: c }];
  sauver(); emettre();
}
export function retirerSerie(i) { E.series = (E.series || []).filter((_, k) => k !== i); sauver(); emettre(); }
export function vibrer(motif = [300, 120, 300]) { try { navigator.vibrate?.(motif); } catch { /* non pris en charge */ } }

export function demarrer() {
  const t = Date.now();
  E.trace = T.creerTrace(E.sport, t, { gps: E.avecGps });
  E.guidage = E.seance?.etapes?.length ? creerGuidage(E.seance.etapes) : null;
  dernierTic = null;
  if (E.guidage) T.marquerEtape(E.trace, t, 0, E.guidage.etapes[0], { dureeMs: 0, distanceM: E.avecGps ? 0 : null });
  E.kmAnnonce = 0;
  E.allureFinie = false;
  E.pauseAuto = false; E.autoPauseGrace = 0;
  E.suivi = E.parcours ? creerSuivi() : null;
  fenetre = [];
  E.phase = 'enregistrement';
  E.utilisateurId = app.moi?.id || null;
  essai.debutSortie({ sport: E.sport, avecGps: E.avecGps });
  if (E.avecGps) activerGps();
  if (E.position && E.avecGps && t - E.position.t < 5000) { T.ajouterPosition(E.trace, { ...E.position, t }); suivreParcours({ ...E.position, t }); }
  garderEcran();
  if (E.guidage) annoncer(`C’est parti. ${phraseEtape(E.guidage.etapes[0])}`, 'etape');
  else annoncer('C’est parti.', 'etape');
  lancerMinuteur();
  sauver();
  emettre();
}

function lancerMinuteur() {
  clearInterval(minuteur);
  minuteur = setInterval(tic, 1000);
}

/**
 * Note le début d'une étape (ou la fin du guidage) dans la trace. Passage automatique : instant exact
 * de la fin de l'étape précédente, interpolé entre deux secondes ; passage à la main : instant présent.
 */
function noterEtape(ev, m, manuel = false) {
  const marques = E.trace.etapes || [];
  const finie = marques.length && !marques[marques.length - 1].fin ? marques[marques.length - 1] : null;
  let borne = null;
  if (!manuel && finie) {
    const cible = finie.mesure === 'duree' ? { dureeMs: finie.dureeMs + finie.valeur * 1000 }
      : finie.distanceM != null ? { distanceM: finie.distanceM + finie.valeur } : null;
    if (cible) borne = T.interpolerBorne(dernierTic, m, cible);
  }
  if (ev.type === 'etape') T.marquerEtape(E.trace, Date.now(), ev.index, ev.etape, borne);
  else if (ev.type === 'fin') T.marquerEtape(E.trace, Date.now(), E.guidage.etapes.length, null, borne);
}

function tic() {
  if (E.phase !== 'enregistrement') return;
  const m = T.mesures(E.trace, Date.now());
  if (E.trace.etat === 'enregistrement') {
    if (E.guidage) {
      for (const ev of avancerGuidage(E.guidage, m.dureeMs, m.distanceM)) {
        noterEtape(ev, m);
        if (ev.type === 'etape') annoncer(phraseEtape(ev.etape), 'etape');
        if (ev.type === 'fin') annoncer('Séance terminée. Tu peux arrêter l’enregistrement quand tu veux.', 'etape');
      }
    }
    const plan = planCourant();
    if (m.distanceM != null && Math.floor(m.distanceM / 1000) > E.kmAnnonce) {
      E.kmAnnonce = Math.floor(m.distanceM / 1000);
      const al = m.distanceM ? m.dureeMs / 1000 / (m.distanceM / 1000) : null;
      const ecart = plan && m.distanceM < plan.distanceM ? ` ${phraseEcart(ecartPlan(plan, m.distanceM, m.dureeMs / 1000))}` : '';
      annoncer(`${E.kmAnnonce} kilomètre${E.kmAnnonce > 1 ? 's' : ''}. Temps ${parle(fDuree(m.dureeMs))}. Allure moyenne ${parle(fAllure(al))}.${ecart}`, 'km');
    }
    if (plan && !E.allureFinie && m.distanceM >= plan.distanceM) {
      E.allureFinie = true;
      const e = ecartPlan(plan, plan.distanceM, m.dureeMs / 1000);
      annoncer(`Distance de ton plan atteinte en ${parle(fDuree(m.dureeMs))}. ${phraseEcart(e)}`, 'etape');
    }
    dernierTic = { dureeMs: m.dureeMs, distanceM: m.distanceM };
  }
  if (Date.now() - E.sauveLe > 5000) sauver();
  envoyerDirect(m);
  emettre();
}

// --- Suivi en direct (partagé par l'athlète, révocable) -----------------------------------
/** Active le partage : lien temporaire à envoyer à des proches. Position approximative par défaut. */
export async function partagerEnDirect({ dureeH = 2, precis = false } = {}) {
  const r = await api('/api/direct', { methode: 'POST', corps: { dureeH, precis, sport: E.sport } });
  E.direct = { id: r.id, url: r.url, expireLe: r.expireLe, precis: r.precis, envoyeLe: 0, erreur: null };
  sauver(); emettre();
  envoyerDirect(T.mesures(E.trace, Date.now()), true);
  return E.direct;
}
export async function arreterDirect() {
  const d = E.direct;
  E.direct = null;
  sauver(); emettre();
  if (d?.id) await api(`/api/direct/${d.id}`, { methode: 'DELETE' }).catch(() => {});
}
function envoyerDirect(m, forcer = false) {
  const d = E.direct;
  if (!d || !E.position || (!forcer && Date.now() - d.envoyeLe < 30000)) return;
  if (d.expireLe && Date.now() > d.expireLe) { E.direct = null; return; }
  d.envoyeLe = Date.now();
  api(`/api/direct/${d.id}/position`, { methode: 'PUT', corps: { lat: E.position.lat, lon: E.position.lon, acc: E.position.acc, t: E.position.t, distanceM: m.distanceM, dureeMs: m.dureeMs, etat: E.trace?.etat === 'pause' ? 'pause' : 'en_cours' } })
    .then(() => { d.erreur = null; }).catch((e) => { d.erreur = e.message; if (e.statut === 410) E.direct = null; });
}

const parle = (s) => s.replace(' /km', ' par kilomètre').replace(/(\d+):(\d+)/g, (_, a, b) => `${a} minutes ${b}`);

export function pause() { if (T.pause(E.trace, Date.now())) { E.pauseAuto = false; annoncer('Pause.', 'etape'); sauver(); emettre(); } }
export function reprendre() {
  const etaitAuto = E.pauseAuto;
  if (T.reprendre(E.trace, Date.now())) {
    // Reprise à la main d'une pause automatique : pas de nouvelle pause automatique pendant 1 min.
    if (etaitAuto) E.autoPauseGrace = Date.now() + 60000;
    E.pauseAuto = false;
    annoncer('Reprise.', 'etape'); sauver(); emettre();
  }
}
export function tour() {
  const t = T.tour(E.trace, Date.now());
  if (t) { annoncer(`Tour ${E.trace.tours.length}.`, 'etape'); sauver(); emettre(); }
  return t;
}
export function etapeSuivante() {
  if (!E.guidage) return;
  const m = T.mesures(E.trace, Date.now());
  for (const ev of passerEtape(E.guidage, m.dureeMs, m.distanceM)) {
    noterEtape(ev, m, true);
    if (ev.type === 'etape') annoncer(phraseEtape(ev.etape), 'etape');
  }
  sauver(); emettre();
}

export function terminer() {
  if (E.direct) arreterDirect();
  T.terminer(E.trace, Date.now());
  clearInterval(minuteur);
  couperGps();
  libererEcran();
  E.phase = 'termine';
  E.resume = T.resumer(E.trace);
  essai.finSortie().then((r) => { E.essai = r ? r.id : null; emettre(); }).catch(() => {});
  sauver();
  emettre();
}

/**
 * Garde la sortie sur l'appareil puis tente l'envoi. Elle est enregistrée en PRIVÉ :
 * la publier est une action séparée, faite ensuite par le membre. Renvoie l'identifiant.
 */
export async function enregistrer({ titre, legende, effort = null, photos = [], seanceId }) {
  const id = crypto.randomUUID();
  const { candidats, dernierBonT, dernierFix, ...trace } = E.trace;
  const corps = {
    id, trace, titre, legende: legende || null, effort: effort || null,
    // Rattachement explicite choisi dans le résumé ; sinon la séance du plan lancée.
    seanceId: seanceId !== undefined ? (seanceId || null) : E.seance?.source === 'plan' ? E.seance.id : null,
    series: E.series?.length ? E.series : undefined,
    source: E.avecGps ? 'gps' : 'sans-gps', jour: isoLocal(trace.debut),
  };
  const r = E.resume;
  const liste = {
    id, titre, sport: trace.sport, debut: trace.debut, jour: corps.jour, visibilite: 'prive', source: corps.source,
    distanceM: r.distanceM, dureeMs: r.dureeMs, allureSecKm: r.allureSecKm, complet: r.complet, efforts: r.efforts,
    seanceId: corps.seanceId, medias: [], photo: photos.length > 0, legende: corps.legende, effort: corps.effort,
    apercu: trace.segments.map((s) => s.filter((_, i) => i % Math.max(1, Math.ceil(s.length / 60)) === 0 || i === s.length - 1).map((p) => [p.lat, p.lon])),
  };
  await mettreEnFile({ id, utilisateurId: app.moi?.id, corps, photos, liste });
  await effacerEnCours();
  envoyerFile();
  return id;
}

export async function abandonner() {
  essai.annuler();
  if (E.direct) await arreterDirect();
  clearInterval(minuteur);
  couperGps();
  libererEcran();
  await effacerEnCours();
}

async function effacerEnCours() {
  Object.assign(E, { phase: 'inactif', trace: null, guidage: null, seance: null, resume: null, erreurGps: null, cacheLe: null, position: null, series: [], allure: null, allureFinie: false, parcours: null, suivi: null, pauseAuto: false });
  fenetre = [];
  await stock.effacer('enCours', 'courante').catch(() => {});
  emettre();
}

// --- Sauvegarde et reprise -------------------------------------------------------
function sauver() {
  if (!E.trace) return;
  E.sauveLe = Date.now();
  const { position, erreurGps, gpsActif, ...reste } = E;
  stock.ecrire('enCours', 'courante', JSON.parse(JSON.stringify(reste))).catch(() => {});
}

/** Au démarrage : retrouve une sortie interrompue (même compte seulement). */
export async function restaurer() {
  const s = await stock.lire('enCours', 'courante').catch(() => null);
  if (!s || !s.trace || s.utilisateurId !== app.moi?.id) return false;
  Object.assign(E, s, { position: null, erreurGps: null, gpsActif: false });
  if (s.phase === 'enregistrement') E.phase = 'interrompue';
  emettre();
  return true;
}

/** Reprend une sortie interrompue : la durée de l'interruption est notée et non mesurée. */
export function reprendreApresInterruption() {
  T.noterInterruption(E.trace, E.sauveLe || Date.now(), Date.now(), 'rechargement');
  if (E.trace.etat === 'enregistrement' && E.avecGps) {
    // Le prochain point ne doit pas être relié au dernier point d'avant l'interruption.
    if (E.trace.segments[E.trace.segments.length - 1].length) E.trace.segments.push([]);
    E.trace.dernierBonT = null;
  }
  E.phase = 'enregistrement';
  if (E.avecGps) activerGps();
  garderEcran();
  lancerMinuteur();
  sauver(); emettre();
}

export function terminerApresInterruption() {
  T.terminer(E.trace, E.sauveLe || Date.now());
  E.phase = 'termine';
  E.resume = T.resumer(E.trace);
  sauver(); emettre();
}

/** Mesures et état affichés pendant la sortie. */
export function instantane() {
  const now = Date.now();
  if (!E.trace) return null;
  const m = T.mesures(E.trace, now);
  const fix = E.trace.dernierFix || (E.position ? { t: E.position.t, acc: E.position.acc } : null);
  const signal = !E.avecGps ? 'sans' : fix ? T.qualiteSignal(fix.acc, now - fix.t) : 'aucun';
  const tours = E.trace.tours;
  const dernierTour = tours[tours.length - 1];
  return {
    ...m,
    allureMoyenne: m.distanceM >= 50 ? m.dureeMs / 1000 / (m.distanceM / 1000) : null,
    allureRecente: T.allureRecente(E.trace, now),
    signal, precision: fix?.acc ?? null,
    tourCourant: { n: tours.length + 1, dureeMs: m.dureeMs - (dernierTour?.dureeMs || 0), distanceM: m.distanceM == null ? null : m.distanceM - (dernierTour?.distanceM || 0) },
    dernierTour: tours.length >= 1 ? { dureeMs: dernierTour.dureeMs - (tours[tours.length - 2]?.dureeMs || 0) } : null,
    guidage: E.guidage ? etatGuidage(E.guidage, m.dureeMs, m.distanceM) : null,
    enPause: E.trace.etat === 'pause',
    pauseAuto: E.trace.etat === 'pause' && E.pauseAuto,
    lacunes: E.trace.lacunes.length,
    allure: planCourant() ? ecartPlan(planCourant(), m.distanceM, m.dureeMs / 1000) : null,
    parcours: etatSuivi(E.suivi, E.parcours),
  };
}
