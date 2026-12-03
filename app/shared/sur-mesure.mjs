// Plan sur mesure : ce que la personne a réellement fait, comparé à ce qui était prévu.
// - assiduité semaine par semaine ;
// - effort ressenti comparé à l'effort visé de chaque type de séance ;
// - jours réellement utilisés, et changement de jour d'entraînement proposé ;
// - performance récente mesurée par GPS qui dépasse les repères d'allure du plan.
// Tout part des sorties enregistrées ; rien n'est estimé quand la donnée manque. Ce sont des
// repères d'information : jamais un diagnostic, jamais une allure « validée » sans Alex.

import { statutSeance, toutesSeances, jourSemaine, evaluerObjectifPlan } from './plan.mjs';
import { typeSeance } from './seances.mjs';
import { lundiDe, ajouterJours, joursEntre, JOURS } from './dates.mjs';
import { indiceForme, profilForme, verifierPerformance } from './forme.mjs';
import { LIBELLES_EFFORTS } from './track.mjs';
import { tendanceCharge } from './charge.mjs';
import { alluresParType } from './fractions.mjs';

export const MENTION_SUIVI = 'Repères calculés à partir de tes sorties enregistrées et de ton effort ressenti : de l’information, pas un diagnostic.';
const ENDURANCE = new Set(['facile', 'longue', 'recuperation', 'trail']);
const COURSE = new Set(['course', 'piste', 'trail']);
const duree = (a) => a.dureeMs ?? a.dureeMouvementMs ?? 0;
// Sorties prises en compte : ni doublons possibles, ni Strava (exclue du calcul du plan).
const utiles = (acts) => acts.filter((a) => !a.aVerifier && a.source !== 'strava');

/** Écart entre l'effort ressenti d'une sortie et l'effort visé de la séance (ressenti de la séance entière). */
export function ecartRessenti(type, effort) {
  const vise = typeSeance(type)?.effortVise;
  if (!vise || !Number.isInteger(effort)) return null;
  const [a, b] = vise;
  return { vise, effort, ecart: effort >= b + 2 ? 'plus-dur' : effort <= a - 2 ? 'plus-facile' : 'conforme' };
}

/** Séances passées du plan (hors courses et séances retirées) avec leur statut et la sortie liée. */
function seancesPassees(plan, acts, auj, depuis) {
  return toutesSeances(plan)
    .filter((s) => s.type !== 'competition' && !s.retiree && s.date < auj && (!depuis || s.date >= depuis))
    .map((s) => ({ s, st: statutSeance(s, acts, auj) }));
}

/** Assiduité des `nb` dernières semaines du plan (semaine en cours comprise, jusqu'à hier). */
export function assiduiteSemaines(plan, toutes, auj, nb = 6) {
  const acts = utiles(toutes);
  const lundi = lundiDe(auj);
  const out = [];
  for (let i = nb - 1; i >= 0; i--) {
    const debut = ajouterJours(lundi, -7 * i);
    const fin = ajouterJours(debut, 6);
    if (fin < plan.debut || debut > plan.fin) continue;
    const liste = seancesPassees(plan, acts, auj).filter(({ s }) => s.date >= debut && s.date <= fin);
    const faites = liste.filter((x) => x.st.statut === 'realisee');
    out.push({
      debut, enCours: i === 0, prevues: liste.length, faites: faites.length, manquees: liste.length - faites.length,
      minutesPrevues: liste.reduce((t, x) => t + (x.s.dureeMin || 0), 0),
      minutesFaites: Math.round(faites.reduce((t, x) => t + duree(x.st.activite), 0) / 60000),
    });
  }
  const prevues = out.reduce((t, w) => t + w.prevues, 0);
  const faites = out.reduce((t, w) => t + w.faites, 0);
  return { semaines: out, prevues, faites, assiduite: prevues ? faites / prevues : null };
}

/** Effort ressenti par type de séance réalisée, comparé à l'effort visé. */
export function ressentiParType(plan, toutes, auj, { jours = 42 } = {}) {
  const acts = utiles(toutes);
  const groupes = new Map();
  for (const { s, st } of seancesPassees(plan, acts, auj, ajouterJours(auj, -jours))) {
    if (st.statut !== 'realisee') continue;
    const e = ecartRessenti(s.type, st.activite?.effort);
    if (!e) continue;
    const g = groupes.get(s.type) || { type: s.type, libelle: typeSeance(s.type).libelle, vise: e.vise, notees: 0, somme: 0, plusDur: 0, plusFacile: 0 };
    g.notees++; g.somme += e.effort;
    if (e.ecart === 'plus-dur') g.plusDur++;
    if (e.ecart === 'plus-facile') g.plusFacile++;
    groupes.set(s.type, g);
  }
  return [...groupes.values()].map((g) => {
    const moyenne = Math.round((g.somme / g.notees) * 10) / 10;
    const [a, b] = g.vise;
    let constat = 'conforme';
    if (g.notees >= 2 && (g.plusDur >= 2 || moyenne >= b + 1.5)) constat = 'plus-dur';
    else if (g.notees >= 2 && (g.plusFacile >= 2 || moyenne <= a - 1.5)) constat = 'plus-facile';
    const { somme, ...reste } = g;
    return { ...reste, moyenne, constat, message: messageRessenti({ ...reste, moyenne, constat }) };
  }).sort((x, y) => y.notees - x.notees);
}

const virgule = (n) => String(n).replace('.', ',');
function messageRessenti(g) {
  const fourchette = `visé : ${g.vise[0]} à ${g.vise[1]}`;
  const nom = g.libelle.toLowerCase();
  if (g.constat === 'plus-dur' && ENDURANCE.has(g.type)) return `Tes séances « ${nom} » sont ressenties plus dures que prévu (${virgule(g.moyenne)}/10, ${fourchette}). Les ralentir laisse de l’énergie pour les séances clés.`;
  if (g.constat === 'plus-dur') return `Tes séances « ${nom} » sont ressenties plus dures que prévu (${virgule(g.moyenne)}/10, ${fourchette}). Vise le bas de la fourchette d’allure et parles-en à Alex si cela continue.`;
  if (g.constat === 'plus-facile' && !ENDURANCE.has(g.type)) return `Tes séances « ${nom} » sont ressenties plus faciles que prévu (${virgule(g.moyenne)}/10, ${fourchette}). Une performance récente peut mettre tes repères d’allure à jour.`;
  if (g.constat === 'plus-facile') return `Tes séances « ${nom} » sont bien faciles (${virgule(g.moyenne)}/10, ${fourchette}) : c’est le but.`;
  return `Ressenti dans la cible (${virgule(g.moyenne)}/10, ${fourchette}).`;
}

/**
 * Signaux pour le recalcul hebdomadaire : séances ressenties nettement plus dures que visé
 * sur les deux dernières semaines, et tendance de la charge.
 */
export function signauxRessenti(plan, toutes, auj) {
  const acts = utiles(toutes);
  let notees = 0, plusDur = 0;
  for (const { s, st } of seancesPassees(plan, acts, auj, ajouterJours(lundiDe(auj), -14))) {
    if (st.statut !== 'realisee') continue;
    const e = ecartRessenti(s.type, st.activite?.effort);
    if (!e) continue;
    notees++;
    if (e.ecart === 'plus-dur') plusDur++;
  }
  const charge = tendanceCharge(acts, auj);
  return { notees, plusDur, tropDur: plusDur >= 2 && plusDur / notees >= 0.5, chargeForte: charge.niveau === 'hausse-forte', ratio: charge.ratio };
}

/**
 * Jours réellement utilisés sur les `jours` derniers jours : par jour prévu, séances faites ce jour-là,
 * faites un autre jour, manquées ; par jour libre, sorties de course hors plan.
 * Propose un changement de jour quand un jour prévu est souvent manqué et qu'un jour libre est souvent couru.
 */
export function joursReels(plan, toutes, auj, { jours = 42 } = {}) {
  const acts = utiles(toutes);
  const prevus = (plan.questionnaire?.jours || []).map(Number);
  const parJour = JOURS.map((nom, i) => ({ jour: i, nom, prevu: prevus.includes(i), prevues: 0, faitesLeJour: 0, faitesAutreJour: 0, manquees: 0, sortiesLibres: 0, deplacees: 0 }));
  const depuis = ajouterJours(auj, -jours);
  const liees = new Set();
  for (const { s, st } of seancesPassees(plan, acts, auj, depuis)) {
    const j = parJour[jourSemaine(s.deplaceeDe || s.date)];
    j.prevues++;
    if (st.statut === 'realisee') {
      liees.add(st.activite.id);
      if (st.activite.jour === s.date && !s.deplaceeDe) j.faitesLeJour++;
      else { j.faitesAutreJour++; parJour[jourSemaine(st.activite.jour)].deplacees++; }
    } else j.manquees++;
  }
  for (const a of acts) {
    if (liees.has(a.id) || a.seanceId || !COURSE.has(a.sport) || a.jour < depuis || a.jour >= auj) continue;
    parJour[jourSemaine(a.jour)].sortiesLibres++;
  }
  const de = parJour.filter((j) => j.prevu && j.prevues >= 3 && (j.manquees + j.faitesAutreJour) / j.prevues >= 0.5)
    .sort((x, y) => (y.manquees + y.faitesAutreJour) / y.prevues - (x.manquees + x.faitesAutreJour) / x.prevues)[0];
  const vers = parJour.filter((j) => !j.prevu && j.sortiesLibres + j.deplacees >= 2)
    .sort((x, y) => (y.sortiesLibres + y.deplacees) - (x.sortiesLibres + x.deplacees))[0];
  const suggestion = de && vers ? {
    de: de.jour, vers: vers.jour,
    raison: `Le ${de.nom}, ${de.manquees + de.faitesAutreJour} séance${de.manquees + de.faitesAutreJour > 1 ? 's' : ''} sur ${de.prevues} ont été manquées ou faites un autre jour ; tu as couru ${vers.sortiesLibres + vers.deplacees} fois le ${vers.nom}.`,
  } : null;
  return { parJour, suggestion };
}

/**
 * Change un jour d'entraînement pour les semaines à venir : chaque séance future prévue ce jour-là
 * passe au nouveau jour de la même semaine. Aucune séance ajoutée ni retirée ; les semaines de course
 * (7 jours avant une compétition) restent telles quelles. Renvoie { plan, changements, alertes, motif }.
 */
export function changerJours(plan, de, vers, auj) {
  de = Number(de); vers = Number(vers);
  const q = plan.questionnaire || {};
  const jours = (q.jours || []).map(Number);
  if (!Number.isInteger(de) || !Number.isInteger(vers) || de < 0 || de > 6 || vers < 0 || vers > 6) throw Object.assign(new Error('Jours invalides.'), { code: 'jours_invalides' });
  if (!jours.includes(de)) throw Object.assign(new Error(`Le ${JOURS[de]} ne fait pas partie de tes jours d’entraînement.`), { code: 'jours_invalides' });
  if (jours.includes(vers)) throw Object.assign(new Error(`Le ${JOURS[vers]} fait déjà partie de tes jours d’entraînement.`), { code: 'jours_invalides' });
  const copie = structuredClone(plan);
  const toutes = toutesSeances(copie);
  const courses = toutes.filter((s) => s.type === 'competition');
  const changements = [];
  const alertes = [];
  let gardees = 0;
  for (const sem of copie.semaines) {
    for (const s of sem.seances) {
      if (s.type === 'competition' || s.retiree || s.date <= auj || jourSemaine(s.date) !== de) continue;
      const cible = ajouterJours(s.date, vers - de);
      const semaineDeCourse = courses.some((c) => joursEntre(s.date, c.date) >= 0 && joursEntre(s.date, c.date) <= 7) || courses.some((c) => joursEntre(cible, c.date) >= 0 && joursEntre(cible, c.date) <= 7);
      const occupe = toutes.some((x) => x !== s && x.date === cible);
      if (semaineDeCourse || occupe || cible <= auj || cible > copie.fin) { gardees++; continue; }
      const libelle = s.libelle || typeSeance(s.type)?.libelle || s.type;
      changements.push({ seanceId: s.id, date: cible, ancienne: s.date, libelle, avant: `${libelle} · ${s.date}`, apres: `${libelle} · ${cible}`, motif: `Jour d’entraînement : ${JOURS[de]} → ${JOURS[vers]}` });
      s.date = cible;
    }
    sem.seances.sort((a, b) => a.date.localeCompare(b.date));
  }
  if (gardees) alertes.push(`${gardees} séance${gardees > 1 ? 's restent' : ' reste'} à sa date d’origine (semaine de course ou jour déjà occupé).`);
  // Deux séances exigeantes collées : on le signale, sans rien déplacer de plus.
  const exigeantes = toutesSeances(copie).filter((s) => s.date > auj && !s.retiree && ['tempo', 'intervalles', 'cotes', 'piste', 'longue', 'competition'].includes(s.type)).sort((a, b) => a.date.localeCompare(b.date));
  const collees = exigeantes.filter((s, i) => i > 0 && joursEntre(exigeantes[i - 1].date, s.date) === 1 && changements.some((c) => c.seanceId === s.id || c.seanceId === exigeantes[i - 1].id));
  if (collees.length) alertes.push(`${collees.length} fois, deux séances exigeantes se suivent (par exemple le ${collees[0].date}) : garde un jour facile entre elles si tu peux.`);
  const nouveaux = [...jours.filter((j) => j !== de), vers].sort((a, b) => a - b);
  copie.questionnaire = { ...q, jours: nouveaux };
  if (Number(q.jourLong) === de) copie.questionnaire.jourLong = vers;
  for (const cle of ['creneaux', 'distanceMax']) {
    if (q[cle] && q[cle][de] != null) {
      const m = { ...q[cle], [vers]: q[cle][de] };
      delete m[de];
      copie.questionnaire[cle] = m;
    }
  }
  return { plan: copie, changements, alertes, motif: `Jours d’entraînement : ${JOURS[de]} remplacé par ${JOURS[vers]} pour les semaines à venir (${changements.length} séance${changements.length > 1 ? 's' : ''} déplacée${changements.length > 1 ? 's' : ''}).` };
}

/**
 * Meilleure performance récente (8 semaines) mesurée par le GPS RUNAX ou une montre, qui dépasse les
 * repères du plan d'au moins un point d'indice. Les sorties Strava ne comptent pas. null sinon.
 */
export function performanceRecente(plan, toutes, auj, { jours = 56 } = {}) {
  const depuis = ajouterJours(auj, -jours);
  let best = null;
  for (const a of utiles(toutes)) {
    if (!a.complet || !['course', 'piste'].includes(a.sport) || a.jour < depuis || a.jour > auj || !a.efforts) continue;
    for (const [cle, ms] of Object.entries(a.efforts)) {
      const distanceM = Number(cle);
      const tempsS = Math.round(ms / 1000);
      if (distanceM < 1500 || !Number.isFinite(tempsS) || verifierPerformance({ distanceM, tempsS })) continue;
      const indice = indiceForme(distanceM, tempsS);
      if (!best || indice > best.indice) best = { activiteId: a.id, titre: a.titre || null, jour: a.jour, distanceM, tempsS, libelle: LIBELLES_EFFORTS[distanceM] || `${distanceM} m`, indice };
    }
  }
  if (!best) return null;
  const ancien = plan.forme?.indice ?? null;
  const deja = plan.reperes?.observee?.activiteId === best.activiteId && Number(plan.reperes?.observee?.distanceM) === best.distanceM;
  if (deja || (ancien != null && best.indice < ancien + 1)) return null;
  // Un bond de plus de 8 points (environ 20 % plus rapide) est rare : sortie partiellement en transport, GPS faussé… à vérifier avant d'y croire.
  return { ...best, indice: Math.round(best.indice * 10) / 10, ancienIndice: ancien, inhabituel: ancien != null && best.indice - ancien > 8 };
}

/** Plan avec repères d'allure recalculés depuis une performance mesurée (estimation non validée). */
export function appliquerPerformance(plan, perf, auj) {
  const forme = profilForme({ distanceM: perf.distanceM, tempsS: perf.tempsS });
  const copie = structuredClone(plan);
  const performance = { distanceM: perf.distanceM, tempsS: perf.tempsS, date: perf.jour, source: 'gps', activiteId: perf.activiteId };
  copie.questionnaire = { ...copie.questionnaire, performance };
  copie.forme = forme;
  const observee = {
    distanceM: perf.distanceM, tempsS: perf.tempsS, allureSecKm: Math.round(perf.tempsS / (perf.distanceM / 1000)),
    vitesseKmh: Math.round((perf.distanceM / perf.tempsS) * 3.6 * 10) / 10, date: perf.jour, contexte: 'Meilleur effort mesuré par GPS pendant une sortie', source: 'gps', activiteId: perf.activiteId,
  };
  copie.reperes = { ...copie.reperes, observee, indicative: { zones: forme.zones, indice: forme.indice } };
  const evaluation = evaluerObjectifPlan(copie, auj);
  if (evaluation) copie.evaluation = evaluation;
  const ancien = plan.forme?.indice;
  const motif = ancien != null
    ? `Repères d’allure mis à jour : ${perf.libelle} en ${formatTemps(perf.tempsS)} le ${perf.jour} (indice ${virgule(ancien)} → ${virgule(forme.indice)}). Estimation non validée par un coach.`
    : `Repères d’allure calculés : ${perf.libelle} en ${formatTemps(perf.tempsS)} le ${perf.jour} (indice ${virgule(forme.indice)}). Estimation non validée par un coach.`;
  return { plan: copie, changements: [], motif, extra: { forme, ancienne: plan.forme || null } };
}

function formatTemps(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')} min ${String(x).padStart(2, '0')}` : `${m} min ${String(x).padStart(2, '0')}`;
}

/** Vue d'ensemble pour l'écran « Mon suivi » et pour le coach (si la personne le partage). */
export function suiviPlan(plan, toutes, auj) {
  return {
    assiduite: assiduiteSemaines(plan, toutes, auj),
    ressenti: ressentiParType(plan, toutes, auj),
    jours: joursReels(plan, toutes, auj),
    performance: performanceRecente(plan, toutes, auj),
    signaux: signauxRessenti(plan, toutes, auj),
    allures: alluresParType(plan, utiles(toutes), auj),
    effortsNotes: utiles(toutes).filter((a) => a.jour >= ajouterJours(auj, -42) && Number.isInteger(a.effort)).length,
  };
}
