// Objectifs, questionnaire et plan d'entraînement par règles (regles-v2).
// Le plan est une proposition de RUNAX : il reste « en attente de validation »
// tant qu'un coach RUNAX ne l'a pas validé. Les allures calculées à partir d'une
// performance sont des ESTIMATIONS ; seules les cibles validées par un coach sont confirmées.

import { isoValide, ajouterJours, jourSemaine, lundiDe, joursEntre, JOURS } from './dates.mjs';
import { construireEtapes, totalEtapes, typeSeance } from './seances.mjs';
import { decouperPhases, plafondVolume, menuPhase, SEANCES_CLES, MODELES, libellePhase, semaineReference5k, NB_SEMAINES_REFERENCE_5K, varianteEnTemps, STATUT_BIBLIOTHEQUE } from './bibliotheque.mjs';
import { profilForme, evaluerObjectif, verifierPerformance } from './forme.mjs';

export const VERSION_REGLES = 'regles-v2';

export const OBJECTIFS = [
  { id: 'reprise', libelle: 'Reprendre la course', resume: 'Revenir progressivement après une pause.', semaines: 6, min: 4, course: false },
  { id: 'premier5k', libelle: 'Mon premier 5 km', resume: 'Courir 5 km sans s’arrêter.', semaines: 8, min: 6, course: true },
  { id: '5k', libelle: '5 km', resume: 'Courir 5 km plus vite.', semaines: 8, min: 6, course: true },
  { id: '10k', libelle: '10 km', resume: 'Préparer un 10 km.', semaines: 10, min: 6, course: true },
  { id: 'semi', libelle: 'Semi-marathon', resume: 'Préparer 21,1 km.', semaines: 12, min: 8, course: true },
  { id: 'marathon', libelle: 'Marathon', resume: 'Préparer 42,2 km.', semaines: 16, min: 12, course: true },
  { id: 'piste', libelle: 'Piste', resume: 'Du 800 m au 5 000 m sur la piste.', semaines: 8, min: 6, course: true },
  { id: 'trail', libelle: 'Trail', resume: 'Sentiers, dénivelé et terrain varié.', semaines: 12, min: 8, course: true },
  { id: 'general', libelle: 'Entraînement général', resume: 'Courir régulièrement, sans course en vue.', semaines: 8, min: 4, course: false },
  { id: 'renfo', libelle: 'Renforcement et mobilité', resume: 'Force et souplesse, sans course à pied.', semaines: 6, min: 4, course: false },
  { id: 'recuperation', libelle: 'Récupération progressive', resume: 'Reprendre doucement après une course ou un arrêt.', semaines: 4, min: 3, course: false },
];
export const objectif = (id) => OBJECTIFS.find((o) => o.id === id) || null;

export const NIVEAUX = [
  { id: 'debutant', libelle: 'Débutant', resume: 'Peu ou pas de course récemment.' },
  { id: 'intermediaire', libelle: 'Intermédiaire', resume: 'Je cours régulièrement.' },
  { id: 'avance', libelle: 'Avancé', resume: 'Je m’entraîne déjà de façon structurée.' },
];
export const FREQUENCES = [
  { id: '0', libelle: 'Aucune' }, { id: '1-2', libelle: '1 à 2' }, { id: '3-4', libelle: '3 à 4' }, { id: '5+', libelle: '5 ou plus' },
];

export const SEMAINES_MAX = 52;
export const DUREES = [{ id: 'auto', libelle: 'Durée conseillée' }, { id: 'annee', libelle: 'Un an (52 semaines)' }];

/** Vérifie les réponses. Renvoie un objet {champ: message} (vide si tout va bien). */
export function validerQuestionnaire(q) {
  const e = {};
  if (!q || typeof q !== 'object') return { general: 'Réponses absentes.' };
  const obj = objectif(q.objectif);
  if (!obj) e.objectif = 'Choisis un objectif.';
  if (!NIVEAUX.some((n) => n.id === q.niveau)) e.niveau = 'Choisis ton niveau.';
  if (!FREQUENCES.some((f) => f.id === q.frequence)) e.frequence = 'Indique tes sorties des quatre dernières semaines.';
  const pl = Number(q.plusLongueMin);
  if (!Number.isInteger(pl) || pl < 0 || pl > 600) e.plusLongueMin = 'Indique ta plus longue sortie récente, en minutes (0 si aucune).';
  const jours = Array.isArray(q.jours) ? [...new Set(q.jours.map(Number))] : [];
  if (jours.some((j) => !Number.isInteger(j) || j < 0 || j > 6)) e.jours = 'Jours invalides.';
  else if (jours.length < 2 || jours.length > 6) e.jours = 'Choisis de 2 à 6 jours d’entraînement.';
  if (q.jourLong != null && !jours.includes(Number(q.jourLong))) e.jourLong = 'Le jour de la sortie longue doit faire partie de tes jours.';
  if (!isoValide(q.debut)) e.debut = 'Date de début invalide.';
  if (q.duree != null && !DUREES.some((d) => d.id === q.duree)) e.duree = 'Durée invalide.';
  if (q.performance != null) {
    const m = verifierPerformance(q.performance);
    if (m) e.performance = m;
  }
  if (q.objectifTemps != null && q.objectifTemps !== '') {
    const d = obj ? distanceObjectif(obj.id) : null;
    if (!d) e.objectifTemps = 'Un temps visé n’a de sens que pour une course sur route (5 km à marathon).';
    else if (verifierPerformance({ distanceM: d, tempsS: Number(q.objectifTemps) })) e.objectifTemps = 'Temps visé invalide pour cette distance.';
  }
  if (q.intention != null && !['finir', 'chrono'].includes(q.intention)) e.intention = 'Intention invalide.';
  if (q.intention === 'chrono' && (q.objectifTemps == null || q.objectifTemps === '')) e.objectifTemps = 'Indique le chrono visé, ou choisis « finir ».';
  if (q.volumeMin != null && q.volumeMin !== '' && !(Number.isInteger(Number(q.volumeMin)) && Number(q.volumeMin) >= 0 && Number(q.volumeMin) <= 1500)) e.volumeMin = 'Volume hebdomadaire entre 0 et 1 500 min.';
  // Créneaux : durée maximale (min) et distance maximale facultative (km) par jour disponible.
  for (const [cle, lim, min, max, msg] of [['creneaux', q.creneaux, 15, 300, 'Durée maximale entre 15 et 300 min.'], ['distanceMax', q.distanceMax, 1, 60, 'Distance maximale entre 1 et 60 km.']]) {
    if (lim == null) continue;
    if (typeof lim !== 'object' || Array.isArray(lim)) { e[cle] = msg; continue; }
    for (const [j, v] of Object.entries(lim)) {
      if (v == null || v === '') continue;
      if (!jours.includes(Number(j))) e[cle] = 'Une limite porte sur un jour non choisi.';
      else if (!(Number(v) >= min && Number(v) <= max)) e[cle] = msg;
    }
  }
  if (q.dateObjectif != null && q.dateObjectif !== '') {
    if (!isoValide(q.dateObjectif)) e.dateObjectif = 'Date invalide.';
    else if (obj && isoValide(q.debut)) {
      const n = Math.floor(joursEntre(lundiDe(q.debut), q.dateObjectif) / 7) + 1;
      if (joursEntre(q.debut, q.dateObjectif) < 0) e.dateObjectif = 'La date est passée.';
      else if (n < obj.min) e.dateObjectif = `Trop proche pour cet objectif : prévois au moins ${obj.min} semaines, ou choisis « sans date ».`;
      else if (n > SEMAINES_MAX) e.dateObjectif = `Plus de ${SEMAINES_MAX} semaines : choisis une date plus proche, ou « sans date ».`;
    }
  }
  return e;
}

const BASE = { debutant: 75, intermediaire: 150, avance: 240 };
const FREQ = { '0': 0.6, '1-2': 0.85, '3-4': 1, '5+': 1.15 };
const FACTEUR_OBJ = { general: 0.95, renfo: 0.5, recuperation: 0.45, reprise: 0.8, premier5k: 0.8, '5k': 1, '10k': 1.05, semi: 1.15, marathon: 1.3, piste: 1, trail: 1.15 };
const LONGUE_MAX = { general: 75, renfo: 0, recuperation: 35, reprise: 45, premier5k: 45, '5k': 75, '10k': 90, semi: 120, marathon: 165, piste: 70, trail: 150 };
const QUALITE = {
  reprise: [], general: ['intervalles', 'tempo', 'cotes'], renfo: [], recuperation: [], premier5k: ['intervalles', 'cotes'], '5k': ['intervalles', 'cotes', 'tempo'], '10k': ['intervalles', 'tempo', 'cotes'],
  semi: ['tempo', 'intervalles', 'cotes'], marathon: ['tempo', 'intervalles', 'tempo'], piste: ['piste', 'intervalles', 'piste'],
  trail: ['cotes', 'tempo', 'cotes'],
};
const PHASES = { base: 'Base', developpement: 'Développement', specifique: 'Spécifique', affutage: 'Affûtage', recuperation: 'Semaine allégée' };
export const LIBELLES_PHASES = PHASES;

const arrondi5 = (m) => Math.max(5, Math.round(m / 5) * 5);

function nombreSeancesQualite(q, semaine) {
  if (['reprise', 'renfo', 'recuperation'].includes(q.objectif)) return 0;
  const nj = q.jours.length;
  if (q.niveau === 'debutant') return semaine >= 3 && nj >= 3 && q.objectif !== 'premier5k' ? 1 : 0;
  if (q.niveau === 'intermediaire') return nj >= 3 ? 1 : 0;
  return nj >= 4 ? 2 : 1;
}

function marcheCourse(semaine, dureeMin) {
  const course = Math.min(10, semaine + 1);
  const bloc = course + 1;
  const n = Math.max(2, Math.floor(dureeMin / bloc));
  const out = [];
  for (let i = 1; i <= n; i++) {
    out.push({ nature: 'effort', libelle: 'Course', mesure: 'duree', valeur: course * 60, consigne: 'Très facile.', repetition: { n: i, total: n } });
    if (i < n) out.push({ nature: 'recuperation', libelle: 'Marche', mesure: 'duree', valeur: 60, consigne: 'Marche active.', repetition: { n: i, total: n } });
  }
  return out;
}

function paramsQualite(type, semaine, nb, niveau) {
  const p = Math.min(1, (semaine - 1) / Math.max(1, nb - 3));
  const plus = niveau === 'avance' ? 2 : 0;
  switch (type) {
    case 'intervalles': return { repetitions: Math.round(4 + p * 4) + plus, effortS: niveau === 'debutant' ? 60 : 120, recupS: 90 };
    case 'cotes': return { repetitions: Math.round(5 + p * 4) + plus, effortS: 45, recupS: 90 };
    case 'tempo': return { dureeMin: arrondi5(10 + p * (niveau === 'avance' ? 25 : 15)) };
    case 'piste': return { repetitions: Math.round(5 + p * 4) + plus, effortM: 400, recupS: 90 };
    default: return {};
  }
}

/** Ordre de placement des séances de qualité : le plus loin possible de la sortie longue. */
function choisirJoursQualite(jours, jourLong, n) {
  const autres = jours.filter((j) => j !== jourLong);
  const ecart = (j) => Math.min(Math.abs(j - jourLong), 7 - Math.abs(j - jourLong));
  const tries = [...autres].sort((a, b) => ecart(b) - ecart(a) || a - b);
  const choisis = [];
  for (const j of tries) {
    if (choisis.length >= n) break;
    if (choisis.every((c) => Math.abs(c - j) > 1)) choisis.push(j);
  }
  for (const j of tries) if (choisis.length < n && !choisis.includes(j)) choisis.push(j);
  return choisis;
}

// --- Allures de référence, durée complète et créneaux ----------------------------------------

/** Allure prudente (s/km) pour estimer une distance quand aucun repère n'existe. */
export const ALLURE_PRUDENTE = { debutant: 450, intermediaire: 375, avance: 315 };

/**
 * Repères d'allure du plan : observée (performance déclarée), objectif (chrono visé) et
 * indicative (estimation par zone). Aucun n'est « validé » : seule une validation d'Alex l'est.
 */
export function reperesAllure(q, forme) {
  const d = distanceObjectif(q.objectif);
  const observee = q.performance ? {
    distanceM: Number(q.performance.distanceM), tempsS: Number(q.performance.tempsS),
    allureSecKm: Math.round(Number(q.performance.tempsS) / (Number(q.performance.distanceM) / 1000)),
    vitesseKmh: Math.round((Number(q.performance.distanceM) / Number(q.performance.tempsS)) * 3.6 * 10) / 10,
    date: q.performance.date || null, contexte: q.performance.contexte || null, source: q.performance.source || 'declaree',
  } : null;
  const objectifAllure = d && q.objectifTemps ? {
    distanceM: d, tempsS: Number(q.objectifTemps), allureSecKm: Math.round(Number(q.objectifTemps) / (d / 1000)),
    vitesseKmh: Math.round((d / Number(q.objectifTemps)) * 3.6 * 10) / 10,
  } : null;
  return { observee, objectif: objectifAllure, indicative: forme ? { zones: forme.zones, indice: forme.indice } : null };
}

/** Évaluation de l'objectif de temps avec la forme du plan et les semaines qui restent, ou null. */
export function evaluerObjectifPlan(plan, aujourdhui) {
  const d = distanceObjectif(plan.questionnaire?.objectif || plan.objectif);
  const t = Number(plan.questionnaire?.objectifTemps);
  if (!plan.forme || !d || !t) return null;
  const fin = plan.questionnaire?.dateObjectif || plan.fin;
  const semaines = Math.max(1, Math.ceil(joursEntre(aujourdhui, fin) / 7));
  try { return evaluerObjectif(plan.forme, { distanceM: d, tempsS: t }, semaines); } catch { return null; }
}

/** Allure (s/km) d'une zone pour estimer la durée d'une fraction en distance, ou null. */
export function allureDeZone(ctx, zone) {
  if (!zone) return null;
  if (zone.startsWith('allure-')) {
    const dist = Number(zone.slice(7));
    if (ctx.objectif && Math.floor(ctx.objectif.distanceM) === dist) return ctx.objectif.allureSecKm;
    const pr = ctx.forme?.predictions.find((x) => Number(x.id) === dist);
    return pr ? pr.allureSecKm : null;
  }
  const z = ctx.forme?.zones.find((x) => x.id === zone);
  return z ? Math.round((z.minSecKm + z.maxSecKm) / 2) : null;
}

/** Durée complète estimée (s) : étapes en temps + étapes en distance à l'allure donnée. */
export function dureeEstimeeS(etapes, allureSecKm) {
  let t = 0;
  for (const e of etapes) t += e.mesure === 'duree' ? e.valeur : (e.valeur / 1000) * allureSecKm;
  return Math.round(t);
}

/** Construit une séance complète (étapes, durée estimée, variante en temps si aucun repère). */
function construireSeance(def, ctx) {
  let params = { ...def.params };
  let libelle = def.libelle || null;
  let variante = null;
  const allure = allureDeZone(ctx, def.zone);
  if (params.effortM && !allure) {
    // Pas de repère exploitable : variante en temps (cahier p. 12).
    params = { ...params, effortS: varianteEnTemps(params.effortM) };
    delete params.effortM;
    variante = 'temps';
    if (libelle) libelle = `${libelle.replace(/\d+ m/, `${Math.round(params.effortS / 60)} min`)} (variante en temps)`;
  }
  if (def.type === 'facile' && ctx.renfo && params.renfo !== false) params.renfo = true;
  const etapes = construireEtapes(def.type, params);
  const allureCalcul = allure || ALLURE_PRUDENTE[ctx.niveau] || 375;
  const s = { type: def.type, params, etapes, libelle, cle: def.cle || null, zone: def.zone || null, variante };
  s.dureeEstimeeS = def.type === 'competition' ? null : dureeEstimeeS(etapes, allureCalcul);
  s.dureeMin = s.dureeEstimeeS == null ? null : Math.round(s.dureeEstimeeS / 60);
  if (etapes.some((e) => e.mesure === 'distance') && def.type !== 'competition') s.allureCalculSecKm = allureCalcul;
  return s;
}

/**
 * Fait entrer une séance dans le créneau du jour (durée max en minutes, distance max en km).
 * Raccourcit en gardant la nature de la séance, et note l'ajustement. Si c'est impossible,
 * marque la séance « depasse » pour demander un créneau.
 */
export function ajusterAuCreneau(s, capMin, distMaxKm, ctx) {
  const allureFacile = allureDeZone(ctx, 'facile') || ALLURE_PRUDENTE[ctx.niveau] || 375;
  let cap = capMin ? Number(capMin) * 60 : Infinity;
  if (distMaxKm && ['facile', 'longue', 'recuperation', 'trail'].includes(s.type)) cap = Math.min(cap, Number(distMaxKm) * allureFacile);
  if (s.type === 'competition' || !Number.isFinite(cap) || s.dureeEstimeeS <= cap) return s;
  const avant = s.dureeEstimeeS;
  const refaire = (params) => {
    const etapes = construireEtapes(s.type, params);
    return { ...s, params, etapes, dureeEstimeeS: dureeEstimeeS(etapes, s.allureCalculSecKm || allureFacile) };
  };
  let n = s;
  if (n.params.renfo) n = refaire({ ...n.params, renfo: false });
  if (n.dureeEstimeeS > cap && n.params.dureeMin && !n.params.blocs) {
    const fixe = n.dureeEstimeeS - n.params.dureeMin * 60;
    n = refaire({ ...n.params, dureeMin: Math.max(10, Math.floor((cap - fixe) / 60)), finMin: n.params.finMin ? Math.min(n.params.finMin, 10) : undefined });
  }
  while (n.dureeEstimeeS > cap && n.params.repetitions > 2) n = refaire({ ...n.params, repetitions: n.params.repetitions - 1 });
  while (n.dureeEstimeeS > cap && n.params.blocs > 1) n = refaire({ ...n.params, blocs: n.params.blocs - 1 });
  if (n.dureeEstimeeS > cap && Array.isArray(n.params.pyramide) && n.params.pyramide.length > 3) {
    const p = n.params.pyramide;
    n = refaire({ ...n.params, pyramide: [...p.slice(0, Math.floor(p.length / 2) - 1), ...p.slice(Math.ceil(p.length / 2) + 1)] });
  }
  if (n.dureeEstimeeS > cap && (n.params.echMin ?? 12) > 10) n = refaire({ ...n.params, echMin: 10, retMin: 5 });
  n.dureeMin = Math.round(n.dureeEstimeeS / 60);
  const raison = distMaxKm && cap < (capMin ? capMin * 60 : Infinity) ? `${distMaxKm} km au plus` : `${capMin} min au plus`;
  if (n.dureeEstimeeS > cap) n.depasse = true;
  n.ajustement = n.depasse
    ? `Ne tient pas dans le créneau (${raison}) même raccourcie : choisis un autre créneau ou une version plus courte.`
    : `Raccourcie de ${Math.round(avant / 60)} à ${n.dureeMin} min pour tenir dans le créneau (${raison}).`;
  if (!n.depasse) {
    if (n.params.repetitions && s.params.repetitions && n.params.repetitions < s.params.repetitions) {
      n.libelle = (n.libelle || '').replace(/^\d+ ×/, `${n.params.repetitions} ×`) || null;
      n.ajustement = `${n.params.repetitions} fractions au lieu de ${s.params.repetitions} pour tenir dans le créneau (${raison}) : environ ${n.dureeMin} min.`;
    } else if (n.params.blocs && s.params.blocs && n.params.blocs < s.params.blocs) {
      n.libelle = (n.libelle || '').replace(/^\d+ ×/, `${n.params.blocs} ×`) || null;
      n.ajustement = `${n.params.blocs} blocs au lieu de ${s.params.blocs} pour tenir dans le créneau (${raison}) : environ ${n.dureeMin} min.`;
    } else if (Array.isArray(s.params.pyramide) && n.params.pyramide.length < s.params.pyramide.length) {
      n.libelle = `Pyramide ${n.params.pyramide.map((x) => x / 60).join('–')} min`;
    }
  }
  return n;
}

/**
 * Garde au plus « quota » sorties dans une semaine, la compétition comprise.
 * Retire d'abord la veille, puis le lendemain de la course, puis la séance facile la plus proche.
 * Renvoie { seances, retirees }.
 */
export function limiterSorties(seances, quota, dateCourse) {
  const liste = [...seances];
  const retirees = [];
  const ordre = (x) => {
    if (x.type === 'competition') return Infinity;
    const j = dateCourse ? joursEntre(x.date, dateCourse) : 0;
    let score = 100 - Math.abs(j) * 10;
    if (j === 1) score += 1000; // veille
    if (j === -1) score += 900; // lendemain
    if (['facile', 'recuperation', 'renforcement', 'mobilite'].includes(x.type)) score += 50;
    return score;
  };
  while (liste.length > quota) {
    const candidats = liste.filter((x) => x.type !== 'competition' && !x.fige);
    if (!candidats.length) break;
    candidats.sort((a, b) => ordre(b) - ordre(a));
    const r = candidats[0];
    liste.splice(liste.indexOf(r), 1);
    retirees.push(r);
  }
  return { seances: liste, retirees };
}

/** Le programme 5 km de référence (cahier p. 12-16) s'applique-t-il ? */
function utiliseReference5k(q, nb) {
  return q.objectif === '5k' && q.jours.length === 3 && nb >= 16 && nb <= NB_SEMAINES_REFERENCE_5K
    && (q.niveau !== 'debutant' || (q.frequence !== '0' && Number(q.plusLongueMin) >= 30));
}

/** Génère le plan. Lève une erreur si le questionnaire n'est pas complet. */
export function genererPlan(q, id = 'plan') {
  const erreurs = validerQuestionnaire(q);
  if (Object.keys(erreurs).length) {
    const err = new Error('questionnaire_incomplet');
    err.erreurs = erreurs;
    throw err;
  }
  const obj = objectif(q.objectif);
  const jours = [...new Set(q.jours.map(Number))].sort((a, b) => a - b);
  const jourLong = q.jourLong != null && q.jourLong !== '' ? Number(q.jourLong) : jours.includes(5) ? 5 : jours.includes(6) ? 6 : jours[jours.length - 1];
  const debut = lundiDe(q.debut);
  const avecDate = !!q.dateObjectif;
  const nb = avecDate ? Math.floor(joursEntre(debut, q.dateObjectif) / 7) + 1 : q.duree === 'annee' ? SEMAINES_MAX : obj.semaines;
  const q2 = { ...q, jours, jourLong };
  const forme = q.performance ? profilForme(q.performance) : null;
  const dObj = distanceObjectif(obj.id);
  const evaluation = forme && q.objectifTemps && dObj ? evaluerObjectif(forme, { distanceM: dObj, tempsS: Number(q.objectifTemps) }, nb) : null;
  const reperes = reperesAllure(q2, forme);
  const ctx = { forme, objectif: reperes.objectif, niveau: q.niveau, renfo: !!q.renfo };
  const cap = (j) => q.creneaux?.[j] ?? q.creneaux?.[String(j)] ?? null;
  const distMax = (j) => q.distanceMax?.[j] ?? q.distanceMax?.[String(j)] ?? null;
  const reference = utiliseReference5k(q2, nb);

  const { semaines, hypotheses } = reference ? planReference5k(q2, id, nb, debut, ctx, cap, distMax) : planParRegles(q2, id, nb, debut, ctx, cap, distMax, obj);

  // Compétition finale : elle compte dans le quota de sorties de sa semaine.
  if (avecDate && obj.course) {
    const sem = semaines.at(-1);
    sem.seances = sem.seances.filter((x) => x.type !== 'competition' && x.date !== q.dateObjectif && x.date <= q.dateObjectif);
    const course = construireSeance({ type: 'competition', params: { distanceM: dObj || 5000 }, libelle: obj.libelle, zone: dObj ? `allure-${Math.floor(dObj)}` : null }, ctx);
    sem.seances.push({ ...course, id: `${id}-course`, date: q.dateObjectif, phase: sem.phase, objectifPrincipal: true });
    // Pas de séance la veille d'une course.
    sem.seances = sem.seances.filter((x) => x.type === 'competition' || joursEntre(x.date, q.dateObjectif) !== 1);
    sem.seances = limiterSorties(sem.seances, jours.length, q.dateObjectif).seances;
  } else if (reference) {
    // Sans date : la course 5 km de la semaine 52 reste l'objectif principal, date à confirmer.
    const c = toutesSeances({ semaines }).find((x) => x.type === 'competition');
    if (c) { c.objectifPrincipal = true; c.dateAConfirmer = true; }
  }
  for (const sem of semaines) {
    sem.seances.sort((a, b) => a.date.localeCompare(b.date));
    sem.volumeMin = sem.seances.reduce((t, x) => t + (x.dureeMin || 0), 0);
  }
  if (forme) hypotheses.push(`Repère indicatif : indice de forme ${String(forme.indice).replace('.', ',')} d’après ta performance déclarée. Les allures d’entraînement sont des estimations tant qu’Alex ne les a pas validées.`);
  else hypotheses.push('Sans chrono de référence : séances en durée et en effort perçu.');
  if (evaluation) hypotheses.push(`Chrono visé : ${evaluation.message}`);
  if (Object.values(q.creneaux || {}).some(Boolean)) hypotheses.push('Chaque séance complète (échauffement, fractions, récupérations, retour au calme) est vérifiée contre ta durée maximale du jour.');
  if (semaines.some((s) => s.seances.some((x) => x.depasse))) hypotheses.push('Certaines séances ne tiennent pas dans le créneau : elles sont signalées pour choisir un autre créneau.');

  return {
    id, regles: VERSION_REGLES, objectif: obj.id, modele: reference ? '5k-52-3' : MODELES[obj.id] ? obj.id : null,
    bibliotheque: STATUT_BIBLIOTHEQUE, questionnaire: q2,
    debut, fin: ajouterJours(debut, nb * 7 - 1), semaines, hypotheses,
    forme, evaluation, reperes, courses: [], retirees: [],
    objectifPrincipal: dObj ? { date: q.dateObjectif || null, distanceM: dObj, tempsVise: q.objectifTemps ? Number(q.objectifTemps) : null } : null,
    validation: { statut: 'en_attente' }, cibles: null,
  };
}

/** Programme 5 km de référence, adapté aux trois jours, aux créneaux et aux repères de l'athlète. */
function planReference5k(q, id, nb, debut, ctx, cap, distMax) {
  const [jourQ] = choisirJoursQualite(q.jours, q.jourLong, 1);
  const jourA = q.jours.find((j) => j !== jourQ && j !== q.jourLong);
  const decalage = NB_SEMAINES_REFERENCE_5K - nb;
  const semaines = [];
  for (let w = 1; w <= nb; w++) {
    const ref = semaineReference5k(w + decalage);
    const lundi = ajouterJours(debut, (w - 1) * 7);
    const seances = [];
    // Renforcement en option : une fois par semaine, dans le footing du créneau A.
    const sansRenfo = (d) => (d.type === 'facile' ? { ...d, params: { ...d.params, renfo: false } } : d);
    for (const [j, def] of [[jourA, ref.a], [jourQ, sansRenfo(ref.b)], [q.jourLong, sansRenfo(ref.c)]]) {
      const date = ajouterJours(lundi, j);
      if (date < q.debut) continue; // une date passée reste écartée des nouvelles séances
      if (q.dateObjectif && date > q.dateObjectif) continue;
      if (def.type === 'competition' && q.dateObjectif) continue; // placée à la date de course
      let s = construireSeance(def, ctx);
      s = ajusterAuCreneau(s, cap(j), distMax(j), ctx);
      seances.push({ ...s, id: `${id}-s${w}-${j}`, date, phase: ref.phase });
    }
    semaines.push({ numero: w, numeroReference: w + decalage, debut: lundi, phase: ref.phase, but: ref.but, seances });
  }
  const hypotheses = [
    `Programme RUNAX « 5 km sur un an, trois créneaux » (${nb < NB_SEMAINES_REFERENCE_5K ? `semaines ${decalage + 1} à 52` : '52 semaines'}) : ${['Fondation', 'Développement', 'Spécifique', 'Affûtage'].join(' → ')}, une semaine allégée régulièrement pour faire le bilan.`,
    `${JOURS[jourA]} : footing facile · ${JOURS[jourQ]} : bloc principal (12 min faciles avant, 8 min après) · ${JOURS[q.jourLong]} : sortie facile.`,
    'Une sortie manquée n’est pas compensée par une quatrième séance.',
    STATUT_BIBLIOTHEQUE.mention,
  ];
  if (ctx.renfo) hypotheses.push('Renforcement en option dans le créneau du footing facile (2 séries de 8 mouvements, 45 s de repos).');
  return { semaines, hypotheses };
}

/** Plan par règles pour les autres objectifs et configurations. */
function planParRegles(q, id, nb, debut, ctx, cap, distMax, obj) {
  const { jours, jourLong } = q;
  const avecDate = !!q.dateObjectif;
  const modele = MODELES[obj.id] || null;
  const phases = decouperPhases(obj.id, nb, avecDate && obj.course);
  const hypotheses = [];
  let v0 = BASE[q.niveau] * FREQ[q.frequence] * FACTEUR_OBJ[obj.id];
  if (q.volumeMin) v0 = Math.max(jours.length * 20, Math.min(v0 * 1.3, Number(q.volumeMin)));
  const plusLongue = Number(q.plusLongueMin);
  const longueDepart = Math.max(20, Math.min(LONGUE_MAX[obj.id], plusLongue ? plusLongue + 5 : 25));
  v0 = Math.max(v0, jours.length * 20);

  hypotheses.push(`Niveau ${NIVEAUX.find((n) => n.id === q.niveau).libelle.toLowerCase()} et ${FREQUENCES.find((f) => f.id === q.frequence).libelle.toLowerCase()} sortie(s) par semaine récemment : environ ${arrondi5(v0)} min la première semaine, puis au plus 7 % de plus par semaine.`);
  hypotheses.push(`${jours.length} jours disponibles (${jours.map((j) => JOURS[j]).join(', ')}) : ${jours.length} sorties par semaine au plus, compétition comprise.`);
  hypotheses.push(`Sortie longue le ${JOURS[jourLong]}, d’abord autour de ${arrondi5(longueDepart)} min d’après ta plus longue sortie récente.`);
  hypotheses.push(avecDate ? `Date de course le ${q.dateObjectif} : ${nb} semaines${phases.some((p) => p.phase === 'affutage') ? `, dont ${phases.filter((p) => p.phase === 'affutage').length} d’affûtage` : ''}.` : `Sans date : ${nb} semaines.`);
  if (nb > 24 && modele) hypotheses.push(`Plan long « ${modele.titre} » : ${[...new Set(phases.map((p) => p.base))].map(libellePhase).join(' → ')}, avec une semaine allégée toutes les 4 semaines.`);
  if (q.niveau === 'debutant' && ['reprise', 'premier5k'].includes(obj.id)) hypotheses.push('Débutant : alternance course et marche, qui s’allonge chaque semaine.');
  if (obj.id === 'renfo') hypotheses.push('Renforcement et mobilité : séances en alternance, sans course à pied.');
  if (obj.id === 'recuperation') hypotheses.push('Récupération : footings très lents qui s’allongent de 5 min par semaine, en alternance avec la mobilité. Après une blessure, suis d’abord l’avis d’un professionnel de santé.');
  if (ctx.renfo) hypotheses.push('Renforcement en option dans le créneau d’un footing facile par semaine.');

  const semaines = [];
  const compteurs = {};
  let volume = v0;
  for (let w = 1; w <= nb; w++) {
    const { phase, base: phaseBase } = phases[w - 1];
    const pic = v0 * (nb > 24 ? plafondVolume(phaseBase, obj.id) : obj.id === 'marathon' ? 1.7 : 1.5);
    if (w > 1) volume = Math.min(pic, volume * 1.07);
    let facteur = 1;
    if (phase === 'recuperation') facteur = 0.8;
    if (phase === 'affutage') facteur = w === nb ? 0.55 : w === nb - 1 ? 0.75 : 0.85;
    const vol = volume * facteur;
    const lundi = ajouterJours(debut, (w - 1) * 7);
    const nq = nombreSeancesQualite(q, w);
    const joursQ = choisirJoursQualite(jours, jourLong, nq);
    const renfo = jours.length >= 5 && q.niveau !== 'debutant' ? jours.find((j) => j !== jourLong && !joursQ.includes(j) && j !== jours[0]) : undefined;
    const progression = Math.min(1, (w - 1) / Math.max(1, nb - 3));
    let longueMin = arrondi5(Math.min(LONGUE_MAX[obj.id], longueDepart + progression * (LONGUE_MAX[obj.id] - longueDepart)) * facteur);
    longueMin = Math.max(20, Math.min(longueMin, arrondi5(vol * 0.45)));
    const restants = jours.filter((j) => j !== jourLong && !joursQ.includes(j) && j !== renfo);
    const resteVol = Math.max(0, vol - longueMin - nq * 40);
    const facileMin = restants.length ? Math.max(20, Math.min(70, arrondi5(resteVol / restants.length))) : 0;
    const debutPhase = phases.findIndex((p) => p.base === phaseBase);
    const finPhase = phases.length - 1 - [...phases].reverse().findIndex((p) => p.base === phaseBase);
    const pPhase = finPhase > debutPhase ? (w - 1 - debutPhase) / (finPhase - debutPhase) : 1;
    const menu = modele ? menuPhase(obj.id, phase === 'affutage' ? 'affutage' : phaseBase) : [];
    const listeQ = QUALITE[obj.id];
    let renfoPlace = false;
    const seances = [];
    for (const j of jours) {
      const date = ajouterJours(lundi, j);
      if (date < q.debut || (avecDate && date > q.dateObjectif)) continue;
      const rang = jours.indexOf(j);
      let def;
      if (obj.id === 'renfo') {
        const type = rang % 2 === 0 ? 'renforcement' : 'mobilite';
        def = { type, params: type === 'renforcement' ? { tours: w > nb / 2 ? 3 : 2 } : {} };
      } else if (obj.id === 'recuperation') {
        const type = rang % 2 === 0 ? 'recuperation' : 'mobilite';
        def = { type, params: type === 'recuperation' ? { dureeMin: Math.min(35, 15 + 5 * (w - 1)) } : {} };
      } else if (j === jourLong) {
        const cleLongue = modele?.longueSpecifique;
        if (cleLongue && phaseBase === 'specifique' && phase !== 'recuperation' && w % 2 === 0 && obj.id !== 'trail') {
          const k = SEANCES_CLES[cleLongue];
          def = { type: 'longue', params: k.params(pPhase, longueMin, q.niveau), cle: cleLongue, libelle: k.libelle, zone: k.zone };
        } else def = { type: obj.id === 'trail' ? 'trail' : 'longue', params: { dureeMin: longueMin } };
      } else if (joursQ.includes(j)) {
        if (menu.length) {
          compteurs[phaseBase] = (compteurs[phaseBase] || 0) + 1;
          const cle = menu[(compteurs[phaseBase] - 1) % menu.length];
          const k = SEANCES_CLES[cle];
          def = { type: k.type, params: k.params(pPhase, Math.min(facileMin || 30, 40), q.niveau), cle, libelle: k.libelle, zone: k.zone };
        } else {
          const type = listeQ[(w + joursQ.indexOf(j)) % listeQ.length];
          def = type ? { type, params: paramsQualite(type, w, nb, q.niveau) } : { type: 'facile', params: { dureeMin: facileMin || 30 } };
        }
      } else if (j === renfo) {
        def = { type: 'renforcement', params: { tours: q.niveau === 'avance' ? 3 : 2 } };
      } else {
        def = { type: 'facile', params: { dureeMin: facileMin, renfo: ctx.renfo && !renfoPlace } };
        if (ctx.renfo) renfoPlace = true;
      }
      if (def.type === 'facile' && !def.params.renfo) def.params.renfo = false;
      let s;
      if (q.niveau === 'debutant' && ['reprise', 'premier5k'].includes(obj.id) && ['facile', 'longue'].includes(def.type)) {
        const etapes = marcheCourse(w, def.params.dureeMin);
        const dureeS = totalEtapes(etapes).dureeS;
        s = { type: def.type, params: def.params, etapes, libelle: null, cle: null, zone: null, dureeEstimeeS: dureeS, dureeMin: Math.round(dureeS / 60) };
      } else s = construireSeance(def, ctx);
      s = ajusterAuCreneau(s, cap(j), distMax(j), ctx);
      seances.push({ ...s, id: `${id}-s${w}-${j}`, date, phase });
    }
    semaines.push({ numero: w, debut: lundi, phase, seances });
  }
  return { semaines, hypotheses };
}

export function distanceObjectif(id) {
  return { premier5k: 5000, '5k': 5000, '10k': 10000, semi: 21097.5, marathon: 42195 }[id] || null;
}

export function toutesSeances(plan) {
  return plan ? plan.semaines.flatMap((s) => s.seances) : [];
}

/** Sport compatible avec un type de séance pour reconnaître une séance réalisée. */
function sportCompatible(type, sport) {
  const t = typeSeance(type);
  if (!t) return false;
  if (t.sport === 'renforcement' || t.sport === 'mobilite') return sport === t.sport;
  return ['course', 'trail', 'piste'].includes(sport);
}

/** Statuts de résultat d'une compétition. */
export const STATUTS_COURSE = {
  prevue: 'Prévue', a_confirmer: 'À confirmer', terminee: 'Terminée', abandon: 'Abandon', non_partant: 'Non-partant', annulee: 'Annulée',
};
export const SOURCES_RESULTAT = { officiel: 'Résultat officiel', gps: 'Chrono GPS RUNAX', declare: 'Temps déclaré' };

/**
 * État d'une séance : 'realisee' (une sortie y est rattachée, ou une sortie compatible le même jour),
 * 'manquee' (date passée sans sortie), 'prevue'.
 * Une compétition ne devient « realisee » qu'après rattachement explicite d'une activité ou
 * confirmation du résultat ; une sortie non rattachée le même jour la laisse « a_confirmer ».
 * Statuts propres aux courses : 'a_confirmer', 'abandon', 'non_partant', 'annulee'.
 */
export function statutSeance(seance, toutes, aujourdhui) {
  // Ni les sorties « à vérifier » (doublon possible) ni les sorties importées de Strava ne comptent
  // pour le plan (règles de l'API Strava : pas d'usage dans le calcul du plan ni par l'IA).
  const activites = toutes.filter((a) => !a.aVerifier && a.source !== 'strava');
  const liee = activites.find((a) => a.seanceId === seance.id);
  if (seance.type === 'competition') {
    const r = seance.resultat;
    if (r?.statut === 'terminee') return { statut: 'realisee', resultat: r, activite: liee || null };
    if (r?.statut && r.statut !== 'prevue') return { statut: r.statut, resultat: r, activite: liee || null };
    if (liee) return { statut: 'realisee', activite: liee, resultat: { statut: 'terminee', source: 'gps' } };
    const memeJour = activites.find((a) => !a.seanceId && a.jour === seance.date && sportCompatible(seance.type, a.sport));
    if (memeJour) return { statut: 'a_confirmer', candidate: memeJour };
    if (seance.date < aujourdhui) return { statut: 'a_confirmer' };
    return { statut: 'prevue' };
  }
  if (seance.retiree) return { statut: 'retiree' };
  if (liee) return { statut: 'realisee', activite: liee };
  const memeJour = activites.find((a) => !a.seanceId && a.jour === seance.date && sportCompatible(seance.type, a.sport));
  if (memeJour) return { statut: 'realisee', activite: memeJour };
  if (seance.date < aujourdhui) return { statut: 'manquee' };
  return { statut: 'prevue' };
}

/** Déplace une séance à une autre date de la période du plan. Renvoie le plan modifié (copie). */
export function deplacerSeance(plan, seanceId, nouvelleDate, aujourdhui, realisee = false) {
  if (!isoValide(nouvelleDate)) throw new Error('Date invalide.');
  if (realisee) throw new Error('Une séance réalisée ne se déplace plus.');
  if (nouvelleDate < aujourdhui) throw new Error('Impossible de déplacer une séance dans le passé.');
  if (nouvelleDate < plan.debut || nouvelleDate > plan.fin) throw new Error('Choisis une date dans la période du plan.');
  const copie = structuredClone(plan);
  const toutes = toutesSeances(copie);
  const s = toutes.find((x) => x.id === seanceId);
  if (!s) throw new Error('Séance introuvable.');
  if (s.type === 'competition') throw new Error('La date de course ne se déplace pas : modifie le questionnaire.');
  if (toutes.some((x) => x.id !== seanceId && x.date === nouvelleDate)) throw new Error('Une séance est déjà prévue ce jour-là.');
  // Trois sorties restent trois : on ne déplace pas une séance dans une semaine déjà pleine.
  const quota = (plan.questionnaire?.jours || []).length;
  const semCible = copie.semaines.find((sem) => joursEntre(sem.debut, nouvelleDate) >= 0 && joursEntre(sem.debut, nouvelleDate) < 7);
  const memeSemaine = semCible?.seances.some((x) => x.id === seanceId);
  if (quota && semCible && !memeSemaine && semCible.seances.length + 1 > quota) {
    throw new Error(`Cette semaine compte déjà ${quota} sorties : raccourcis ou remplace plutôt une séance, sans en ajouter une de plus.`);
  }
  for (const sem of copie.semaines) sem.seances = sem.seances.filter((x) => x.id !== seanceId);
  s.deplaceeDe = s.deplaceeDe || s.date;
  s.date = nouvelleDate;
  const cible = copie.semaines.find((sem) => joursEntre(sem.debut, nouvelleDate) >= 0 && joursEntre(sem.debut, nouvelleDate) < 7);
  cible.seances.push(s);
  cible.seances.sort((a, b) => a.date.localeCompare(b.date));
  for (const sem of copie.semaines) sem.volumeMin = sem.seances.reduce((t, x) => t + (x.dureeMin || 0), 0);
  return copie;
}

/**
 * Allure de référence d'une séance : cible validée par un coach (confirmée) si elle existe,
 * sinon repère indicatif (objectif ou estimation), sinon null (séance en durée et effort perçu).
 * Renvoie { minSecKm, maxSecKm, statut: 'validee'|'indicative', libelle }.
 */
export function allureReference(plan, seance) {
  if (!plan || !seance) return null;
  const v = cibleValidee(plan, seance.type);
  if (v) return { ...v, statut: 'validee', libelle: `Validée par ${plan.validation.par}` };
  const ctx = { forme: plan.forme, objectif: plan.reperes?.objectif || null };
  const zone = seance.zone || { facile: 'facile', longue: 'facile', recuperation: 'recuperation', tempo: 'seuil' }[seance.type];
  const a = allureDeZone(ctx, zone);
  if (!a) return null;
  const objectifVise = zone?.startsWith('allure-') && ctx.objectif && Math.floor(ctx.objectif.distanceM) === Number(zone.slice(7));
  const z = !zone?.startsWith('allure-') ? plan.forme?.zones.find((x) => x.id === zone) : null;
  return z
    ? { minSecKm: z.minSecKm, maxSecKm: z.maxSecKm, statut: 'indicative', libelle: `Repère indicatif · ${z.libelle.toLowerCase()}` }
    : { minSecKm: a - 3, maxSecKm: a + 3, statut: 'indicative', libelle: objectifVise ? 'Repère indicatif · allure de ton objectif' : 'Repère indicatif · allure estimée' };
}

/** Cible validée par un coach pour un type de séance, ou null. */
export function cibleValidee(plan, type) {
  if (!plan || plan.validation?.statut !== 'validee' || !plan.cibles) return null;
  const c = plan.cibles[type];
  return c && Number.isFinite(c.minSecKm) && Number.isFinite(c.maxSecKm) ? c : null;
}

export { jourSemaine };
