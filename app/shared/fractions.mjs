// Allures réelles comparées aux repères du plan.
// - Fractions d'une séance guidée (durée, distance, allure de chaque étape) et leur position par
//   rapport au repère d'allure de la séance (validé par un coach, sinon indicatif).
// - Vue sur plusieurs semaines : par type de séance, les allures courues sont-elles dans les repères ?
// Pur et déterministe. Ce sont des informations : aucune allure n'est modifiée ici, et un repère
// n'est présenté comme confirmé que s'il a été validé par un coach RUNAX.

import { allureReference, statutSeance, toutesSeances } from './plan.mjs';
import { typeSeance } from './seances.mjs';
import { ajouterJours } from './dates.mjs';

/** Sous cette distance, l'allure mesurée par le GPS d'un téléphone est trop imprécise pour être comparée. */
export const DISTANCE_FIABLE_M = 200;
/** Marge (s/km) autour de la plage : en deçà, l'allure est « dans le repère ». */
export const TOLERANCE_SEC_KM = 3;
export const MENTION_ALLURES = 'Allures mesurées par le GPS de ton téléphone, comparées à tes repères : de l’information, pas une consigne.';

// Pas d'allure comparable : pente (côtes, trail) ou pas de course.
const SANS_COMPARAISON = new Set(['cotes', 'trail', 'renforcement', 'mobilite', 'competition']);
const CONTINUES = new Set(['facile', 'longue', 'recuperation']);
// La piste : le GPS y est souvent imprécis ; les fractions sont affichées mais n'entrent pas dans la vue d'ensemble.
const HORS_TENDANCE = new Set(['piste']);
const SPORTS_COURSE = new Set(['course', 'piste']);

/** Nature des étapes comparées au repère : 'course' (séances continues), 'effort' (séances de qualité), ou null. */
export function natureVisee(type) {
  if (!type || SANS_COMPARAISON.has(type)) return null;
  return CONTINUES.has(type) ? 'course' : 'effort';
}

/** Position d'une allure (s/km) dans une plage {minSecKm, maxSecKm} : 'dans' | 'rapide' | 'lent', et l'écart hors plage. */
export function situerAllure(allure, ref, tol = TOLERANCE_SEC_KM) {
  if (!ref || !(allure > 0)) return null;
  if (allure < ref.minSecKm - tol) return { position: 'rapide', ecartSecKm: Math.round(ref.minSecKm - allure) };
  if (allure > ref.maxSecKm + tol) return { position: 'lent', ecartSecKm: Math.round(allure - ref.maxSecKm) };
  return { position: 'dans', ecartSecKm: 0 };
}

const cumul = (liste) => liste.reduce((a, f) => ({ distanceM: a.distanceM + (f.distanceM || 0), dureeMs: a.dureeMs + f.dureeMs }), { distanceM: 0, dureeMs: 0 });
const allureDe = (c) => (c.distanceM >= 50 ? Math.round(c.dureeMs / 1000 / (c.distanceM / 1000)) : null);

/** Cumul compact des fractions par nature, gardé dans les listes de sorties : { effort: {distanceM, dureeMs, nb}, course: {…} }. */
export function syntheseFractions(fractions) {
  if (!Array.isArray(fractions) || !fractions.length) return null;
  const out = {};
  for (const n of ['effort', 'course']) {
    const l = fractions.filter((f) => f.nature === n && f.distanceM != null && !f.signalPerdu);
    if (l.length) out[n] = { ...cumul(l), nb: l.length, completes: l.filter((f) => f.complete).length };
  }
  return Object.keys(out).length ? out : null;
}

/**
 * Analyse des fractions d'une sortie guidée.
 * `seance` : la séance suivie ({type, zone, …}) ; `plan` : pour son repère d'allure.
 * Renvoie null sans fractions, sinon :
 * { nature, ref, fractions[] (+ situation, fiable), moyenne {distanceM, dureeMs, allureSecKm, situation}, regularite, completes, nb, gpsPiste }
 */
export function analyserFractions(resume, { plan = null, seance = null } = {}) {
  const fr = Array.isArray(resume?.fractions) ? resume.fractions : [];
  if (!fr.length) return null;
  const type = seance?.type || null;
  const nature = type ? natureVisee(type) : (fr.some((f) => f.nature === 'effort') ? 'effort' : 'course');
  const ref = plan && seance && nature ? allureReference(plan, seance) : null;
  const visees = nature ? fr.filter((f) => f.nature === nature) : [];
  const fractions = fr.map((f) => {
    const fiable = f.distanceM != null && f.distanceM >= DISTANCE_FIABLE_M && !f.signalPerdu;
    const comparee = f.nature === nature && fiable && f.allureSecKm > 0;
    return { ...f, fiable, situation: comparee ? situerAllure(f.allureSecKm, ref) : null };
  });
  // Moyenne sur les seules fractions mesurées sans perte de signal.
  const c = cumul(visees.filter((f) => f.distanceM != null && !f.signalPerdu));
  const moyenneAllure = allureDe(c);
  const moyenne = visees.length ? {
    distanceM: Math.round(c.distanceM), dureeMs: c.dureeMs, allureSecKm: moyenneAllure,
    situation: c.distanceM >= DISTANCE_FIABLE_M ? situerAllure(moyenneAllure, ref) : null,
  } : null;
  const regulieres = fractions.filter((f) => f.nature === nature && f.complete && f.fiable && f.allureSecKm > 0);
  let regularite = null;
  if (nature === 'effort' && regulieres.length >= 3) {
    const allures = regulieres.map((f) => f.allureSecKm);
    const tiers = Math.max(1, Math.floor(regulieres.length / 3));
    const moy = (l) => l.reduce((a, f) => a + f.allureSecKm, 0) / l.length;
    regularite = {
      plusRapide: Math.round(Math.min(...allures)), plusLente: Math.round(Math.max(...allures)),
      ecartSecKm: Math.round(Math.max(...allures) - Math.min(...allures)),
      // > 0 : les dernières fractions sont plus lentes que les premières.
      deriveSecKm: Math.round(moy(regulieres.slice(-tiers)) - moy(regulieres.slice(0, tiers))),
    };
  }
  return {
    nature, ref, fractions, moyenne, regularite,
    nb: visees.length, completes: visees.filter((f) => f.complete).length,
    courtes: visees.filter((f) => f.distanceM != null && f.distanceM < DISTANCE_FIABLE_M && !f.signalPerdu).length,
    perdues: visees.filter((f) => f.signalPerdu).length,
    gpsPiste: type === 'piste' || resume?.sport === 'piste',
  };
}

const POSITION_TEXTE = { dans: 'dans ton repère', rapide: 'plus rapide que ton repère', lent: 'plus lente que ton repère' };
/** Phrase de synthèse des fractions (résumé de sortie, détail). */
export function phraseFractions(a, fAllure) {
  if (!a || !a.moyenne) return '';
  const nom = a.nature === 'effort' ? (a.nb > 1 ? `${a.nb} fractions` : '1 fraction') : 'Partie courue';
  const fini = a.nature === 'effort' && a.completes < a.nb ? ` (${a.completes} complète${a.completes > 1 ? 's' : ''})` : '';
  const perdues = a.perdues ? ` ; ${a.perdues > 1 ? `${a.perdues} fractions` : '1 fraction'} sans signal GPS exclue${a.perdues > 1 ? 's' : ''}` : '';
  if (!a.moyenne.allureSecKm) return `${nom}${fini} : distance insuffisante pour une allure${perdues}.`;
  const s = a.moyenne.situation;
  const pos = !s ? '' : s.position === 'dans' ? `, ${POSITION_TEXTE.dans}` : `, ${s.ecartSecKm} s/km ${s.position === 'rapide' ? 'plus rapide' : 'plus lente'} que ton repère`;
  return `${nom}${fini} : allure moyenne ${fAllure(a.moyenne.allureSecKm)}${pos}${perdues}.`;
}

/**
 * Vue d'ensemble sur `jours` jours : par type de séance réalisée, allure réelle comparée au repère.
 * Séances continues : allure de la partie courue (ou de toute la sortie, sans guidage).
 * Séances de qualité : moyenne des fractions d'effort mesurées (sans guidage, l'allure globale mêle
 * échauffement et récupérations : la séance n'est pas comptée).
 * Renvoie [{ type, libelle, ref, n, rapide, dans, lent, ecartMoyenSecKm, constat, seances[] }].
 */
export function alluresParType(plan, toutes, auj, { jours = 42 } = {}) {
  if (!plan) return [];
  const depuis = ajouterJours(auj, -jours);
  const parType = new Map();
  for (const s of toutesSeances(plan)) {
    if (s.retiree || s.date < depuis || s.date >= auj || HORS_TENDANCE.has(s.type)) continue;
    const nature = natureVisee(s.type);
    if (!nature) continue;
    const st = statutSeance(s, toutes, auj);
    const a = st.activite;
    if (st.statut !== 'realisee' || !a || !SPORTS_COURSE.has(a.sport) || a.complet === false) continue;
    const ref = allureReference(plan, s);
    if (!ref) continue;
    const fr = a.fractions?.[nature];
    let allure = null, distanceM = 0;
    if (fr && fr.distanceM >= (nature === 'effort' ? 400 : 1000)) { allure = Math.round(fr.dureeMs / 1000 / (fr.distanceM / 1000)); distanceM = fr.distanceM; }
    else if (nature === 'course' && !a.fractions && a.distanceM >= 1000 && a.dureeMs > 0) { allure = Math.round(a.dureeMs / 1000 / (a.distanceM / 1000)); distanceM = a.distanceM; }
    if (!allure) continue;
    const sit = situerAllure(allure, ref);
    const g = parType.get(s.type) || { type: s.type, libelle: typeSeance(s.type)?.libelle || s.type, ref, seances: [] };
    g.ref = ref; // repère le plus récent du type
    g.seances.push({ date: s.date, seanceId: s.id, activiteId: a.id, allureSecKm: allure, distanceM: Math.round(distanceM), position: sit.position, ecartSecKm: sit.ecartSecKm });
    parType.set(s.type, g);
  }
  const ordre = ['facile', 'longue', 'recuperation', 'tempo', 'intervalles'];
  return [...parType.values()].sort((a, b) => ordre.indexOf(a.type) - ordre.indexOf(b.type)).map((g) => {
    const n = g.seances.length;
    const compte = (p) => g.seances.filter((x) => x.position === p).length;
    const rapide = compte('rapide'), dans = compte('dans'), lent = compte('lent');
    // Écart moyen signé : négatif = plus rapide que la plage, positif = plus lent (0 dans la plage).
    const ecartMoyenSecKm = Math.round(g.seances.reduce((t, x) => t + (x.position === 'rapide' ? -x.ecartSecKm : x.ecartSecKm), 0) / n);
    const majorite = Math.ceil((2 * n) / 3);
    const constat = n < 3 ? 'peu' : rapide >= majorite ? 'plus-rapide' : lent >= majorite ? 'plus-lent' : dans >= n / 2 ? 'dans' : 'variable';
    return { ...g, n, rapide, dans, lent, ecartMoyenSecKm, constat, seances: g.seances.sort((a, b) => b.date.localeCompare(a.date)) };
  });
}

/** Message d'information pour un type dont les allures s'écartent nettement du repère, ou null. */
export function messageAllures(g, {
  fAllure,
  fPlage = (a, b) => `${fAllure(a)} à ${fAllure(b)}`,
  fEcart = (secKm) => `${Math.abs(secKm)} s/km`,
  coach = 'ton coach',
} = {}) {
  if (!g || !['plus-rapide', 'plus-lent'].includes(g.constat)) return null;
  const plage = fPlage(g.ref.minSecKm, g.ref.maxSecKm);
  const nb = `${g.constat === 'plus-rapide' ? g.rapide : g.lent} séance${(g.constat === 'plus-rapide' ? g.rapide : g.lent) > 1 ? 's' : ''} sur ${g.n}`;
  const ecart = fEcart(g.ecartMoyenSecKm);
  const continu = CONTINUES.has(g.type);
  if (g.constat === 'plus-rapide') {
    return continu
      ? `${g.libelle} : ${nb} plus rapides que ton repère (${plage}), en moyenne ${ecart}. Ces séances servent l’endurance et la récupération ; les courir plus lentement aide souvent à mieux réussir les séances soutenues.`
      : `${g.libelle} : ${nb} plus rapides que ton repère (${plage}), en moyenne ${ecart}. Ta forme a peut-être progressé : une performance récente mesurée peut mettre tes repères à jour${g.ref.statut === 'validee' ? `, à revoir avec ${coach}` : ''}.`;
  }
  return continu
    ? `${g.libelle} : ${nb} plus lentes que ton repère (${plage}), en moyenne ${ecart}. Pour ces séances, courir lentement n’est pas un problème : seules les sensations comptent.`
    : `${g.libelle} : ${nb} plus lentes que ton repère (${plage}), en moyenne ${ecart}. Le repère est peut-être ambitieux pour ta forme du moment (chaleur, fatigue et parcours jouent aussi)${g.ref.statut === 'validee' ? ` : parles-en à ${coach}` : ''}.`;
}
