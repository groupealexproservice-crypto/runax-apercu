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
import { estAccorde, choisir } from './consentements.mjs';
import { connecterFc } from './capteurs-fc.mjs';

export const E = {
  phase: 'inactif', // inactif | preparation | enregistrement | interrompue | termine
  sport: 'course', avecGps: true, seance: null, trace: null, guidage: null,
  position: null, erreurGps: null, gpsActif: false,
  voix: { active: false, etapes: true, km: true, vibrations: true },
  series: [],
  kmAnnonce: 0, sauveLe: 0, cacheLe: null, utilisateurId: null, resume: null,
};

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
// activerGps n'est appelé que par un geste de l'athlète (« Autoriser la position », « Démarrer », « Reprendre ») :
// ce geste vaut consentement exprès « position précise », journalisé sur le serveur s'il ne l'était pas déjà.
export function activerGps() {
  if (arretGps || !E.avecGps) return;
  E.erreurGps = null;
  if (!estAccorde('gps_precis')) choisir('gps_precis', true, { source: 'bouton-autoriser' }).catch(() => {});
  arretGps = gps.suivre((p) => {
    E.position = p;
    E.erreurGps = null;
    if (E.phase === 'enregistrement') essai.position(p);
    if (E.phase === 'enregistrement' && E.trace) {
      const avant = T.etatArret(E.trace).auto;
      const r = T.ajouterPosition(E.trace, p);
      if (r === 'lacune') annoncer('Signal GPS retrouvé.', 'etape');
      const apres = T.etatArret(E.trace).auto;
      if (!avant && apres) annoncer('Pause automatique.', 'etape');
      if (avant && !apres) annoncer('Reprise.', 'etape');
    }
    emettre();
  }, (err) => {
    E.erreurGps = err;
    if (err.code === 'refusee' || err.code === 'non-securise' || err.code === 'aucune-source') { arretGps?.(); arretGps = null; }
    emettre();
  }, { arrierePlan: !!app.moi?.consentements?.gps_arriere_plan?.accorde });
  E.gpsActif = true;
  emettre();
}

function couperGps() {
  arretGps?.(); arretGps = null; E.gpsActif = false;
}

// --- Fréquence cardiaque (capteur Bluetooth) ----------------------------------------
// Les mesures ne sont gardées dans la sortie qu'avec le consentement « frequence_cardiaque ».
let capteur = null;
export async function brancherCapteurFc() {
  if (!estAccorde('frequence_cardiaque')) throw new Error('Accepte d’abord l’enregistrement de ta fréquence cardiaque (donnée de santé).');
  if (capteur) return capteur;
  E.fc = { etat: 'recherche', bpm: null, t: 0, nom: null };
  emettre();
  try {
    capteur = await connecterFc({
      surMesure: (m) => {
        if (!m.bpm) return;
        E.fc = { ...E.fc, bpm: m.bpm, t: m.t };
        if (E.phase === 'enregistrement' && E.trace && estAccorde('frequence_cardiaque')) T.ajouterFc(E.trace, m.t, m.bpm);
        emettre();
      },
      surEtat: (s) => { E.fc = { ...(E.fc || {}), etat: s.etat, message: s.message || null, batterie: s.batterie ?? E.fc?.batterie ?? null }; if (s.etat === 'deconnecte') capteur = null; emettre(); },
    });
    E.fc.nom = capteur.nom;
    emettre();
    return capteur;
  } catch (e) {
    E.fc = null; capteur = null; emettre();
    throw e;
  }
}
export async function debrancherCapteurFc() { await capteur?.deconnecter(); capteur = null; E.fc = null; emettre(); }

// --- Écran allumé ------------------------------------------------------------
async function garderEcran() {
  try { if ('wakeLock' in navigator && !verrou) { verrou = await navigator.wakeLock.request('screen'); essai.ecranGarde(true); verrou.addEventListener('release', () => {
    verrou = null;
    // Libéré par le système (économie d'énergie) alors que l'écran est visible : on redemande.
    if (E.phase === 'enregistrement' && document.visibilityState === 'visible') setTimeout(garderEcran, 1000);
  }); } } catch { /* refusé ou non pris en charge (Safari ancien) : l'écran peut se verrouiller, la sortie le signale */ }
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
export function preparer({ sport, seance = null, avecGps }) {
  if (E.phase === 'enregistrement') return;
  E.phase = 'preparation';
  E.sport = sport;
  E.avecGps = avecGps ?? !!sportDe(sport)?.gps;
  E.seance = seance;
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
  // Filtre GPS toujours actif ; pause automatique selon le réglage de l'athlète (désactivée par défaut).
  E.trace = T.creerTrace(E.sport, t, { gps: E.avecGps, filtre: true, autoPause: app.moi?.profil?.autoPause === true });
  E.guidage = E.seance?.etapes?.length ? creerGuidage(E.seance.etapes) : null;
  E.kmAnnonce = 0;
  E.phase = 'enregistrement';
  E.utilisateurId = app.moi?.id || null;
  essai.debutSortie({ sport: E.sport, avecGps: E.avecGps });
  if (E.avecGps) activerGps();
  if (E.position && E.avecGps && t - E.position.t < 5000) T.ajouterPosition(E.trace, { ...E.position, t });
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

function tic() {
  if (E.phase !== 'enregistrement') return;
  const m = T.mesures(E.trace, Date.now());
  if (E.trace.etat === 'enregistrement') {
    if (E.guidage) {
      for (const ev of avancerGuidage(E.guidage, m.dureeMs, m.distanceM)) {
        if (ev.type === 'etape') annoncer(phraseEtape(ev.etape), 'etape');
        if (ev.type === 'fin') annoncer('Séance terminée. Tu peux arrêter l’enregistrement quand tu veux.', 'etape');
      }
    }
    if (m.distanceM != null && Math.floor(m.distanceM / 1000) > E.kmAnnonce) {
      E.kmAnnonce = Math.floor(m.distanceM / 1000);
      const al = m.distanceM ? m.dureeMs / 1000 / (m.distanceM / 1000) : null;
      annoncer(`${E.kmAnnonce} kilomètre${E.kmAnnonce > 1 ? 's' : ''}. Temps ${parle(fDuree(m.dureeMs))}. Allure moyenne ${parle(fAllure(al))}.`, 'km');
    }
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

/** Active ou coupe la pause automatique pendant la sortie. */
export function reglerAutoPause(actif) { if (E.trace && T.reglerAutoPause(E.trace, actif, Date.now())) { sauver(); emettre(); } }

export function pause() { if (T.pause(E.trace, Date.now())) { annoncer('Pause.', 'etape'); sauver(); emettre(); } }
export function reprendre() { if (T.reprendre(E.trace, Date.now())) { annoncer('Reprise.', 'etape'); sauver(); emettre(); } }
export function tour() {
  const t = T.tour(E.trace, Date.now());
  if (t) { annoncer(`Tour ${E.trace.tours.length}.`, 'etape'); sauver(); emettre(); }
  return t;
}
export function etapeSuivante() {
  if (!E.guidage) return;
  const m = T.mesures(E.trace, Date.now());
  for (const ev of passerEtape(E.guidage, m.dureeMs, m.distanceM)) if (ev.type === 'etape') annoncer(phraseEtape(ev.etape), 'etape');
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
export async function enregistrer({ titre, legende, photos = [], seanceId }) {
  const id = crypto.randomUUID();
  // L'état interne du filtre (et la vitesse Doppler) reste sur l'appareil : seules les mesures partent.
  const { candidats, dernierBonT, dernierFix, filtre, arret, lentDepuis, doppler, autoPause, ...trace } = E.trace;
  const corps = {
    id, trace, titre, legende: legende || null,
    // Rattachement explicite choisi dans le résumé ; sinon la séance du plan lancée.
    seanceId: seanceId !== undefined ? (seanceId || null) : E.seance?.source === 'plan' ? E.seance.id : null,
    series: E.series?.length ? E.series : undefined,
    source: E.avecGps ? 'gps' : 'sans-gps', jour: isoLocal(trace.debut),
  };
  const r = E.resume;
  const liste = {
    id, titre, sport: trace.sport, debut: trace.debut, jour: corps.jour, visibilite: 'prive', source: corps.source,
    distanceM: r.distanceM, dureeMs: r.dureeMs, allureSecKm: r.allureSecKm, complet: r.complet, efforts: r.efforts,
    seanceId: corps.seanceId, medias: [], photo: photos.length > 0, legende: corps.legende,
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
  Object.assign(E, { phase: 'inactif', trace: null, guidage: null, seance: null, resume: null, erreurGps: null, cacheLe: null, position: null, series: [] });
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
  Object.assign(E, s, { position: null, erreurGps: null, gpsActif: false, fc: null });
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
    // Arrêt détecté (feu rouge…) et pause automatique en cours.
    arret: T.etatArret(E.trace).arret, pauseAuto: T.etatArret(E.trace).auto, autoPauseActive: !!E.trace.autoPause,
    allureInstantanee: T.allureInstantanee(E.trace, now),
    allureTour: (() => { const d = m.distanceM == null ? null : m.distanceM - (dernierTour?.distanceM || 0); return d >= 50 ? (m.dureeMs - (dernierTour?.dureeMs || 0)) / 1000 / (d / 1000) : null; })(),
    fc: E.fc?.bpm && now - E.fc.t < 5000 ? E.fc.bpm : null, capteurFc: E.fc ? { etat: E.fc.etat, nom: E.fc.nom } : null,
    lacunes: E.trace.lacunes.length,
  };
}
