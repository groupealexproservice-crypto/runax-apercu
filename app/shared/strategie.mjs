// Plan de course : temps de passage selon un temps de référence et une stratégie.
// Le temps de référence vient de la personne elle-même : allure de course validée par son coach,
// chrono visé pour cette course, objectif du plan, ou estimation RUNAX depuis sa forme.
// Seule l'allure validée par un coach RUNAX est présentée comme confirmée.
// Pur et déterministe : partagé par le navigateur (écran, enregistreur) et les tests.

import { tempsPredit, MENTION_ESTIMATION } from './forme.mjs';
import { cibleValidee, distanceObjectif } from './plan.mjs';
import { validerPente } from './denivele.mjs';

export const M_PAR_MILLE = 1609.344;

const DEPART_PRUDENT = 0.15; // part de la distance courue plus lentement
const RETENUE = 0.04; // départ prudent : environ 4 % plus lent
const ECART_MOITIE = 0.015; // seconde moitié plus rapide : ±1,5 %
const rattrapage = (1 - DEPART_PRUDENT * (1 + RETENUE)) / (1 - DEPART_PRUDENT);

/** Morceaux [fin (part de la distance), coefficient d'allure] : leur moyenne pondérée vaut 1. */
export const STRATEGIES = [
  { id: 'reguliere', libelle: 'Régulière', description: 'La même allure du départ à l’arrivée.', morceaux: [[1, 1]] },
  {
    id: 'negative', libelle: 'Seconde moitié plus rapide', description: 'Première moitié environ 1,5 % plus lente, seconde moitié 1,5 % plus rapide : le même temps final.',
    morceaux: [[0.5, 1 + ECART_MOITIE], [1, 1 - ECART_MOITIE]],
  },
  {
    id: 'prudente', libelle: 'Départ prudent', description: 'Les premiers 15 % de la distance environ 4 % plus lents, puis une allure régulière un peu plus vive : le même temps final.',
    morceaux: [[DEPART_PRUDENT, 1 + RETENUE], [1, rattrapage]],
  },
];
export const strategie = (id) => STRATEGIES.find((s) => s.id === id) || STRATEGIES[0];

export const MENTIONS = {
  validee: (coach) => `Allure de course validée par ${coach} (coach RUNAX).`,
  objectif: 'Ton objectif, non validé par un coach.',
  estimation: MENTION_ESTIMATION,
  libre: 'Temps que tu as choisi, non validé par un coach.',
};
export const CONSEIL = 'Un repère, pas une obligation : chaleur, vent, dénivelé et sensations passent avant le chrono.';

/** Part du temps total écoulée à la part x (0 à 1) de la distance. */
function cumul(morceaux, x) {
  let t = 0, debut = 0;
  for (const [fin, c] of morceaux) {
    if (x <= debut) break;
    t += (Math.min(x, fin) - debut) * c;
    debut = fin;
  }
  return t;
}
/** Coefficient d'allure à la part x de la distance. */
function coefficient(morceaux, x) {
  for (const [fin, c] of morceaux) if (x < fin) return c;
  return morceaux[morceaux.length - 1][1];
}

/**
 * Morceaux d'un plan : ceux de la stratégie, multipliés par ceux de la pente d'un parcours s'il y en a,
 * puis ramenés à une moyenne pondérée de 1 (le temps final ne change pas).
 */
export function morceauxPlan(p) {
  const st = strategie(p?.strategie).morceaux;
  const pente = validerPente(p?.pente);
  if (!pente) return st;
  const bornes = [...new Set([...st.map((m) => m[0]), ...pente.map((m) => m[0])])].sort((a, b) => a - b);
  const out = [];
  let debut = 0, somme = 0;
  for (const fin of bornes) {
    if (fin <= debut) continue;
    const milieu = (debut + fin) / 2;
    const c = coefficient(st, milieu) * coefficient(pente, milieu);
    out.push([fin, c]);
    somme += (fin - debut) * c;
    debut = fin;
  }
  return out.map(([f, c]) => [f, c / somme]);
}

function invalide(message) {
  return Object.assign(new Error(message), { code: 'plan_allure_invalide' });
}

/**
 * Temps de passage {distanceM, tempsS, strategie, pasM} → passages au km (ou au mille),
 * mi-parcours et arrivée. Le dernier passage peut être partiel (ex. 195 m d'un marathon).
 */
export function planAllure({ distanceM, tempsS, strategie: sid = 'reguliere', pasM = 1000, pente = null }) {
  const D = Number(distanceM), T = Number(tempsS);
  if (!(D >= 1000 && D <= 100000)) throw invalide('Distance entre 1 et 100 km.');
  if (!(T > 0)) throw invalide('Indique un temps.');
  const moy = T / (D / 1000);
  if (moy < 150 || moy > 900) throw invalide('Allure hors de portée : entre 2:30 et 15:00 par km.');
  const st = strategie(sid);
  const pentes = validerPente(pente);
  const morceaux = morceauxPlan({ strategie: st.id, pente: pentes });
  const pas = pasM === M_PAR_MILLE ? M_PAR_MILLE : 1000;
  // Arrondi à la seconde sans les écarts dus aux décimales binaires (304,4999… → 305 comme 304,5).
  const a = (d) => Math.round(T * cumul(morceaux, Math.min(1, d / D)) * 1000) / 1000;
  const arr = (x) => Math.round(Math.round(x * 100) / 100);
  const passages = [];
  let prec = 0, tPrec = 0;
  for (let n = 1; n * pas < D - 1; n++) {
    const d = n * pas, t = a(d);
    passages.push({ n, distanceM: d, tempsS: arr(t), allureSecKm: arr((t - tPrec) / (pas / 1000)), partiel: false });
    prec = d; tPrec = t;
  }
  passages.push({ n: passages.length + 1, distanceM: D, tempsS: Math.round(T), allureSecKm: arr((T - tPrec) / ((D - prec) / 1000)), partiel: D - prec < pas - 1, arrivee: true });
  return {
    distanceM: D, tempsS: Math.round(T), strategie: st.id, pasM: pas, pente: pentes,
    allureMoyenneSecKm: Math.round(moy),
    moitie: { distanceM: D / 2, tempsS: arr(a(D / 2)) },
    passages,
  };
}

/**
 * Écart pendant la sortie : où en est-on par rapport au plan à cette distance ?
 * ecartS > 0 : retard ; ecartS < 0 : avance. « Dans les temps » à ±5 s près.
 */
export function ecartPlan(p, distanceM, dureeS) {
  if (!p || !Number.isFinite(distanceM) || !Number.isFinite(dureeS) || distanceM < 50) return null;
  const morceaux = morceauxPlan(p);
  const x = Math.min(1, distanceM / p.distanceM);
  const attenduS = p.tempsS * cumul(morceaux, x);
  const ecartS = Math.round(dureeS - attenduS);
  return {
    ecartS,
    statut: Math.abs(ecartS) <= 5 ? 'dans-les-temps' : ecartS < 0 ? 'avance' : 'retard',
    attenduS: Math.round(attenduS),
    arriveePrevueS: Math.round(dureeS + p.tempsS * (1 - cumul(morceaux, x))),
    allureViseeSecKm: Math.round((p.tempsS / (p.distanceM / 1000)) * coefficient(morceaux, x)),
    fait: x,
    termine: distanceM >= p.distanceM,
  };
}

const sec = (n) => `${n} seconde${n > 1 ? 's' : ''}`;
/** « 1 minute 12 » ou « 8 secondes ». */
export function dureeParlee(s) {
  const a = Math.abs(Math.round(s));
  if (a < 60) return sec(a);
  const m = Math.floor(a / 60), r = a % 60;
  return `${m} minute${m > 1 ? 's' : ''}${r ? ` ${r}` : ''}`;
}
/** Phrase dite à chaque kilomètre. */
export function phraseEcart(e) {
  if (!e) return '';
  if (e.statut === 'dans-les-temps') return 'Dans les temps de ton plan.';
  return `${dureeParlee(e.ecartS)} ${e.ecartS < 0 ? 'd’avance' : 'de retard'} sur ton plan.`;
}
/** Écart affiché : « 8 s d'avance », « 1:12 de retard ». */
export function texteEcart(e) {
  if (!e) return '—';
  if (e.statut === 'dans-les-temps') return 'Dans les temps';
  const a = Math.abs(e.ecartS);
  const v = a < 60 ? `${a} s` : `${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
  return `${v} ${e.ecartS < 0 ? 'd’avance' : 'de retard'}`;
}

/**
 * Temps de référence possibles pour une distance (et une course du plan, facultative),
 * du plus sûr au moins sûr : validé par le coach, chrono visé, objectif du plan, estimation.
 * Chaque référence : { id, statut: 'validee'|'objectif'|'estimation', tempsS, libelle, mention, plage? }.
 */
export function referencesCourse(plan, { distanceM, seance = null } = {}) {
  const D = Number(distanceM || seance?.params?.distanceM);
  const refs = [];
  if (!plan || !(D >= 1000)) return refs;
  const dObjectif = distanceObjectif(plan.questionnaire?.objectif || plan.objectif);
  const memeQueObjectif = dObjectif && Math.abs(dObjectif - D) < 1;
  const v = cibleValidee(plan, 'competition');
  if (v && memeQueObjectif && (!seance || seance.objectifPrincipal || !seance.course)) {
    const milieu = (v.minSecKm + v.maxSecKm) / 2;
    refs.push({
      id: 'validee', statut: 'validee', tempsS: Math.round(milieu * (D / 1000)), libelle: `Allure validée par ${plan.validation.par}`,
      mention: MENTIONS.validee(plan.validation.par), plage: { minSecKm: v.minSecKm, maxSecKm: v.maxSecKm },
    });
  }
  const vise = Number(seance?.course?.tempsVise);
  if (vise > 0) refs.push({ id: 'course', statut: 'objectif', tempsS: vise, libelle: 'Ton chrono visé pour cette course', mention: MENTIONS.objectif });
  const obj = plan.reperes?.objectif;
  if (obj && Math.abs(Number(obj.distanceM) - D) < 1 && !(vise > 0)) {
    refs.push({ id: 'objectif', statut: 'objectif', tempsS: Number(obj.tempsS), libelle: 'Ton objectif de temps', mention: MENTIONS.objectif });
  }
  if (plan.forme?.indice && D >= 1500 && D <= 42195) {
    refs.push({ id: 'estimation', statut: 'estimation', tempsS: tempsPredit(plan.forme.indice, D), libelle: 'Estimation RUNAX depuis ta forme', mention: MENTIONS.estimation });
  }
  return refs;
}

/**
 * Le temps choisi est-il nettement plus rapide que l'estimation actuelle ? (plus de 3 %)
 * Renvoie { estimationS, ecartPct } ou null. Informatif : le choix reste celui de la personne.
 */
export function plusRapideQueEstimation(refs, tempsS) {
  const e = refs.find((r) => r.id === 'estimation');
  if (!e || !(tempsS > 0) || tempsS >= e.tempsS * 0.97) return null;
  return { estimationS: e.tempsS, ecartPct: Math.round(((e.tempsS - tempsS) / e.tempsS) * 100) };
}

/** Comparaison des kilomètres réels (résumé de sortie) avec le plan au km. */
export function comparerKilometres(p, kilometres) {
  if (!p || !Array.isArray(kilometres)) return [];
  const auKm = planAllure({ ...p, pasM: 1000 }).passages;
  return kilometres.map((k) => {
    if (k.partiel) return { ...k, prevuS: null, ecartS: null };
    const prevu = auKm[k.n - 1];
    const avant = auKm[k.n - 2];
    if (!prevu || prevu.partiel) return { ...k, prevuS: null, ecartS: null };
    const prevuS = prevu.tempsS - (avant?.tempsS || 0);
    return { ...k, prevuS, ecartS: Math.round(k.dureeMs / 1000 - prevuS) };
  });
}

/** Temps (s) au passage d'une distance, interpolé sur les kilomètres d'une sortie ; null si non atteinte. */
export function tempsAuPassage(kilometres, distanceM) {
  let d = 0, t = 0;
  for (const k of kilometres || []) {
    const d2 = d + k.distanceM, t2 = t + k.dureeMs / 1000;
    if (d2 >= distanceM - 0.5) return Math.round(t + (t2 - t) * Math.min(1, (distanceM - d) / (k.distanceM || 1)));
    d = d2; t = t2;
  }
  return null;
}

/** Lit un temps de course saisi par la personne (« 52:30 », « 1:45:00 », « 1h45 »). */
export { lireTemps } from './forme.mjs';
