// Calcul de la forme à partir d'une performance récente :
// indice de forme, allures d'entraînement estimées et prédictions de course.
//
// Formules publiées de Daniels et Gilbert (1979, « Oxygen Power ») :
//   VO2(v)  = -4,60 + 0,182258·v + 0,000104·v²          (v en m/min)
//   part(t) = 0,8 + 0,1894393·e^(-0,012778·t) + 0,2989558·e^(-0,1932605·t)   (t en min)
//   indice  = VO2(v) / part(t)
// Ce sont des ESTIMATIONS. Une allure n'est « confirmée » que si un coach BENEX ATHLETIC l'a validée.

export const MENTION_ESTIMATION = 'Estimation calculée par BENEX ATHLETIC à partir de ta performance, non validée par un coach.';

export const DISTANCES_REFERENCE = [
  { id: '1500', libelle: '1 500 m', m: 1500 },
  { id: '3000', libelle: '3 km', m: 3000 },
  { id: '5000', libelle: '5 km', m: 5000 },
  { id: '10000', libelle: '10 km', m: 10000 },
  { id: '15000', libelle: '15 km', m: 15000 },
  { id: '21097', libelle: 'Semi-marathon', m: 21097.5 },
  { id: '42195', libelle: 'Marathon', m: 42195 },
];

const vo2 = (v) => -4.6 + 0.182258 * v + 0.000104 * v * v;
const part = (t) => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);

/** Vitesse (m/min) pour laquelle VO2(v) vaut x. */
function vitessePourVo2(x) {
  const a = 0.000104, b = 0.182258, c = -4.6 - x;
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}

/** Vérifie une performance {distanceM, tempsS}. Renvoie un message d'erreur ou null. */
export function verifierPerformance(p) {
  const d = Number(p?.distanceM), t = Number(p?.tempsS);
  if (!Number.isFinite(d) || d < 1500 || d > 42195) return 'Distance entre 1 500 m et 42,2 km.';
  if (!Number.isFinite(t) || t <= 0) return 'Temps invalide.';
  const allure = t / (d / 1000);
  if (allure < 150) return 'Allure trop rapide pour être réelle (moins de 2:30 /km). Vérifie le temps.';
  if (allure > 15 * 60) return 'Allure supérieure à 15:00 /km : ce calcul ne s’applique pas (la marche compte quand même).';
  const i = indiceForme(d, t);
  if (i < 15 || i > 90) return 'Performance hors du domaine de calcul.';
  return null;
}

/** Indice de forme d'une performance (sans unité, environ 20 à 85). */
export function indiceForme(distanceM, tempsS) {
  const t = tempsS / 60;
  return vo2(distanceM / t) / part(t);
}

/** Temps prédit (s) sur une distance pour un indice donné (recherche par dichotomie). */
export function tempsPredit(indice, distanceM) {
  let bas = distanceM / 1000 * 1.5, haut = distanceM / 1000 * 20; // minutes : 1:30 à 20:00 /km
  for (let i = 0; i < 80; i++) {
    const t = (bas + haut) / 2;
    if (vo2(distanceM / t) / part(t) > indice) bas = t; else haut = t;
  }
  return Math.round(((bas + haut) / 2) * 60);
}

/** Allure (s/km) à une fraction de l'indice. */
function allureA(indice, fraction) {
  return Math.round(60000 / vitessePourVo2(indice * fraction));
}

// Zones d'allure (fractions de l'indice). Lente → rapide : minSecKm est la plus rapide.
const ZONES = [
  { id: 'recuperation', libelle: 'Récupération', de: 0.55, a: 0.6, usage: 'Footings de récupération' },
  { id: 'facile', libelle: 'Endurance facile', de: 0.6, a: 0.72, usage: 'Courses faciles et sorties longues' },
  { id: 'seuil', libelle: 'Seuil (tempo)', de: 0.85, a: 0.88, usage: 'Tempo, blocs soutenus de 10 à 40 min' },
  { id: 'vma', libelle: 'Intervalles', de: 0.97, a: 1.0, usage: 'Fractionné de 2 à 5 min' },
  { id: 'vitesse', libelle: 'Vitesse', de: 1.04, a: 1.08, usage: 'Répétitions courtes de 200 à 400 m, côtes' },
];

/**
 * Profil de forme complet à partir d'une performance récente.
 * Renvoie { indice, zones[], predictions[], cibles } où cibles a le format des cibles de plan
 * ({ type: { minSecKm, maxSecKm } }), utilisable pour proposer des allures au coach.
 */
export function profilForme({ distanceM, tempsS }) {
  const err = verifierPerformance({ distanceM, tempsS });
  if (err) throw new Error(err);
  const indice = indiceForme(distanceM, tempsS);
  const zones = ZONES.map((z) => ({ id: z.id, libelle: z.libelle, usage: z.usage, minSecKm: allureA(indice, z.a), maxSecKm: allureA(indice, z.de) }));
  const z = Object.fromEntries(zones.map((x) => [x.id, x]));
  const predictions = DISTANCES_REFERENCE.filter((d) => d.m >= 3000).map((d) => {
    const t = tempsPredit(indice, d.m);
    return { id: d.id, libelle: d.libelle, distanceM: d.m, tempsS: t, allureSecKm: Math.round(t / (d.m / 1000)) };
  });
  const semi = predictions.find((p) => p.id === '21097');
  const marathon = predictions.find((p) => p.id === '42195');
  const plage = (a, b) => ({ minSecKm: Math.min(a, b), maxSecKm: Math.max(a, b) });
  const cibles = {
    recuperation: plage(z.recuperation.minSecKm, z.recuperation.maxSecKm),
    facile: plage(z.facile.minSecKm, z.facile.maxSecKm),
    longue: plage(z.facile.minSecKm, z.facile.maxSecKm),
    tempo: plage(z.seuil.minSecKm, z.seuil.maxSecKm),
    intervalles: plage(z.vma.minSecKm, z.vma.maxSecKm),
    piste: plage(z.vitesse.minSecKm, z.vitesse.maxSecKm),
    cotes: plage(z.vitesse.minSecKm, z.vma.maxSecKm),
  };
  return {
    indice: Math.round(indice * 10) / 10,
    reference: { distanceM, tempsS },
    zones, predictions, cibles,
    allureSemi: semi.allureSecKm, allureMarathon: marathon.allureSecKm,
    mention: MENTION_ESTIMATION,
  };
}

/**
 * Compare un objectif de temps avec la forme actuelle.
 * Renvoie { indiceObjectif, ecart, niveau: 'atteint'|'atteignable'|'ambitieux'|'tres-ambitieux', message }.
 * semaines : durée de préparation disponible.
 */
export function evaluerObjectif(forme, { distanceM, tempsS }, semaines) {
  const err = verifierPerformance({ distanceM, tempsS });
  if (err) throw new Error(err);
  const vise = indiceForme(distanceM, tempsS);
  const ecart = Math.round((vise - forme.indice) * 10) / 10;
  // Ordre de grandeur prudent : au plus 1 point d'indice par tranche de 6 semaines de préparation régulière.
  // Les progrès sont plus rapides quand on part de plus loin.
  const rythme = forme.indice < 40 ? 1 : forme.indice < 50 ? 0.6 : 0.35;
  const possible = Math.max(0.5, (semaines / 6) * rythme);
  let niveau, message;
  if (ecart <= 0) { niveau = 'atteint'; message = 'Ta forme actuelle correspond déjà à cet objectif : le plan vise à le confirmer le jour de la course.'; }
  else if (ecart <= possible) { niveau = 'atteignable'; message = 'Objectif réaliste avec un entraînement régulier sur la durée prévue.'; }
  else if (ecart <= possible * 2) { niveau = 'ambitieux'; message = 'Objectif ambitieux : il demande de la régularité et peut ne pas être atteint sur cette durée.'; }
  else { niveau = 'tres-ambitieux'; message = 'Objectif très ambitieux pour cette durée : envisage un objectif intermédiaire ou demande l’avis d’un coach.'; }
  return { indiceObjectif: Math.round(vise * 10) / 10, ecart, niveau, message };
}

/** Lit un temps « 1:02:30 », « 52:10 » ou « 52 » (minutes). Renvoie des secondes ou NaN. */
export function lireTemps(texte) {
  let s = String(texte || '').trim().toLowerCase().replace(/\s/g, '').replace(/'/g, ':').replace(/"/g, '');
  const h = s.match(/^(\d+)h(\d{0,2})(?:min)?$/);
  if (h) return Number(h[1]) * 3600 + Number(h[2] || 0) * 60;
  s = s.replace(/(min|m)$/, '');
  if (!/^\d+(:\d{1,2}){0,2}$/.test(s)) return NaN;
  const p = s.split(':').map(Number);
  if (p.length === 1) return p[0] * 60;
  if (p.some((x, i) => i > 0 && x >= 60)) return NaN;
  return p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2];
}
