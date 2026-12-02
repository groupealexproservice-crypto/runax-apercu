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
  if (type === 'etape' && E.voix.vibrations && typeof navigator !== 'undefined' && navigator.vibrate) { try { navigator.vibrate([180, 90, 180]); } catch { /* non pris en charge */ } }
  if (!E.voix.active) return;
  if (type === 'etape' && !E.voix.etapes) return;
  if (type === 'km' && !E.voix.km) return;
  dire(texte);
}

// --- GPS -------------------------------------------------------------------
export function activerGps() {
  if (arretGps || !E.avecGps) return;
  E.erreurGps = null;
  arretGps = gps.suivre((p) => {
    E.position = p;
    E.erreurGps = null;
    if (E.phase === 'enregistrement' && E.trace) {
      const r = T.ajouterPosition(E.trace, p);
      if (r === 'lacune' || r === 'nouveau-segment') annoncer('Signal GPS retrouvé.', 'etape');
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

function couperGps() {
  arretGps?.(); arretGps = null; E.gpsActif = false;
}

// --- Écran allumé ------------------------------------------------------------
async function garderEcran() {
  try { if ('wakeLock' in navigator && !verrou) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch { /* refusé par le système */ }
}
function libererEcran() { verrou?.release?.(); verrou = null; }

document.addEventListener('visibilitychange', () => {
  if (E.phase !== 'enregistrement') return;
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
  E.trace = T.creerTrace(E.sport, t, { gps: E.avecGps });
  E.guidage = E.seance?.etapes?.length ? creerGuidage(E.seance.etapes) : null;
  E.kmAnnonce = 0;
  E.phase = 'enregistrement';
  E.utilisateurId = app.moi?.id || null;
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
  emettre();
}

const parle = (s) => s.replace(' /km', ' par kilomètre').replace(/(\d+):(\d+)/g, (_, a, b) => `${a} minutes ${b}`);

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
  T.terminer(E.trace, Date.now());
  clearInterval(minuteur);
  couperGps();
  libererEcran();
  E.phase = 'termine';
  E.resume = T.resumer(E.trace);
  sauver();
  emettre();
}

/**
 * Garde la sortie sur l'appareil puis tente l'envoi. Elle est enregistrée en PRIVÉ :
 * la publier est une action séparée, faite ensuite par le membre. Renvoie l'identifiant.
 */
export async function enregistrer({ titre, legende, photos = [], seanceId }) {
  const id = crypto.randomUUID();
  const { candidats, dernierBonT, dernierFix, ...trace } = E.trace;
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
    lacunes: E.trace.lacunes.length,
  };
}
