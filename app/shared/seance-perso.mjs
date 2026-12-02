// Séances personnelles : la personne compose sa propre séance par blocs (échauffement, bloc continu,
// répétitions, récupération, retour au calme), l'enregistre et la lance avec le même guidage que les
// séances RUNAX (voix, vibrations ou texte). RUNAX ne fixe aucune allure : la consigne éventuelle est
// écrite par la personne elle-même et affichée comme telle.

import { typeSeance } from './seances.mjs';

/** Types proposés : ils donnent la couleur, le sport enregistré et le conseil d'effort. */
export const TYPES_PERSO = ['intervalles', 'tempo', 'cotes', 'piste', 'facile', 'longue', 'trail', 'recuperation'];

export const GENRES_BLOC = [
  { id: 'echauffement', libelle: 'Échauffement', consigne: 'Footing très facile.' },
  { id: 'course', libelle: 'Bloc continu', consigne: 'Effort régulier.' },
  { id: 'repetitions', libelle: 'Répétitions', consigne: 'Rapide mais contrôlé.' },
  { id: 'recuperation', libelle: 'Récupération', consigne: 'Trottine ou marche.' },
  { id: 'retour', libelle: 'Retour au calme', consigne: 'Footing facile, puis marche.' },
];
const GENRE = new Map(GENRES_BLOC.map((g) => [g.id, g]));

export const LIMITES = {
  nom: 60, libelle: 40, consigne: 120, blocs: 20, etapes: 200, repetitions: [1, 50],
  duree: [5, 4 * 3600], distance: [50, 50000], totalS: 6 * 3600, parPersonne: 100,
};

const nombre = (v) => (typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.')));
const texte = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Vérifie une mesure { mesure: 'duree'|'distance', valeur } (secondes ou mètres). */
function mesureValide(m, champ, erreurs) {
  const mesure = m?.mesure === 'distance' ? 'distance' : m?.mesure === 'duree' ? 'duree' : null;
  const v = nombre(m?.valeur);
  if (!mesure) { erreurs[champ] = 'Choisis une durée ou une distance.'; return null; }
  const [min, max] = LIMITES[mesure];
  if (!(v >= min && v <= max)) {
    erreurs[champ] = mesure === 'duree' ? 'Durée entre 5 s et 4 h.' : 'Distance entre 50 m et 50 km.';
    return null;
  }
  return { mesure, valeur: Math.round(v) };
}

/**
 * Valide et normalise une séance personnelle. Renvoie { valeur, erreurs } : `erreurs` est une table
 * champ → message (vide si tout va bien). Les champs des blocs s'appellent « blocs.2.effort », etc.
 */
export function validerSeancePerso(b = {}) {
  const erreurs = {};
  const nom = texte(b.nom, LIMITES.nom);
  if (!nom) erreurs.nom = 'Donne un nom à ta séance (par exemple « 6 × 800 m »).';
  const type = TYPES_PERSO.includes(b.type) ? b.type : null;
  if (!type) erreurs.type = 'Choisis un type de séance.';
  const blocs = [];
  if (!Array.isArray(b.blocs) || !b.blocs.length) erreurs.blocs = 'Ajoute au moins un bloc.';
  else if (b.blocs.length > LIMITES.blocs) erreurs.blocs = `${LIMITES.blocs} blocs au plus.`;
  else {
    b.blocs.forEach((x, i) => {
      const g = GENRE.get(x?.genre);
      const c = `blocs.${i}`;
      if (!g) { erreurs[c] = 'Bloc inconnu.'; return; }
      const consigne = texte(x.consigne, LIMITES.consigne) || null;
      if (g.id === 'repetitions') {
        const n = Math.round(nombre(x.n));
        if (!(n >= LIMITES.repetitions[0] && n <= LIMITES.repetitions[1])) erreurs[`${c}.n`] = 'Entre 1 et 50 répétitions.';
        const effort = mesureValide(x.effort, `${c}.effort`, erreurs);
        const recup = x.recup && nombre(x.recup.valeur) > 0 ? mesureValide(x.recup, `${c}.recup`, erreurs) : null;
        blocs.push({ genre: g.id, n, effort, recup: recup ? { ...recup, marche: !!x.recup.marche } : null, libelle: texte(x.libelle, LIMITES.libelle) || null, consigne });
      } else {
        const m = mesureValide(x, c, erreurs);
        const bloc = { genre: g.id, ...(m || {}), consigne };
        if (g.id === 'course') bloc.libelle = texte(x.libelle, LIMITES.libelle) || null;
        blocs.push(bloc);
      }
    });
  }
  const valeur = { nom, type, blocs };
  if (!Object.keys(erreurs).length) {
    const etapes = etapesSeancePerso(valeur);
    if (etapes.length > LIMITES.etapes) erreurs.blocs = `Séance trop longue : ${LIMITES.etapes} étapes au plus.`;
    else if (etapes.reduce((s, e) => s + (e.mesure === 'duree' ? e.valeur : 0), 0) > LIMITES.totalS) erreurs.blocs = 'Séance trop longue : 6 h au plus en durée.';
  }
  return { valeur, erreurs };
}

const et = (nature, libelle, mesure, valeur, consigne, extra = {}) => ({ nature, libelle, mesure, valeur, consigne, ...extra });

/** Étapes guidées d'une séance personnelle, au même format que construireEtapes(). */
export function etapesSeancePerso({ blocs = [] } = {}) {
  const out = [];
  for (const b of blocs) {
    const g = GENRE.get(b.genre);
    if (!g) continue;
    if (b.genre === 'repetitions') {
      const effort = et('effort', b.libelle || 'Effort', b.effort.mesure, b.effort.valeur, b.consigne || g.consigne);
      const recup = b.recup ? et('recuperation', 'Récupération', b.recup.mesure, b.recup.valeur, b.recup.marche ? 'Marche.' : 'Trottine ou marche.') : null;
      for (let i = 1; i <= b.n; i++) {
        out.push({ ...effort, repetition: { n: i, total: b.n } });
        if (recup && i < b.n) out.push({ ...recup, repetition: { n: i, total: b.n } });
      }
    } else {
      const nature = b.genre === 'course' ? 'effort' : b.genre;
      out.push(et(nature, b.genre === 'course' ? b.libelle || g.libelle : g.libelle, b.mesure, b.valeur, b.consigne || g.consigne));
    }
  }
  return out;
}

/** Texte court d'une durée : « 45 s », « 2 min », « 1 min 30 », « 1 h 05 ». */
export function dureeCourteS(s) {
  s = Math.round(s);
  if (s < 60) return `${s} s`;
  if (s < 3600) return s % 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${s / 60} min`;
  const m = Math.round((s % 3600) / 60);
  return `${Math.floor(s / 3600)} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`;
}
/** Texte court d'une distance : mètres sous 1 km (usage sur piste), sinon km ou milles. */
export function distanceCourteM(m, unites = 'km') {
  if (m < 1000) return `${Math.round(m)} m`;
  const v = unites === 'mi' ? m / 1609.344 : m / 1000;
  return `${(Math.round(v * 100) / 100).toLocaleString('fr-CA')} ${unites === 'mi' ? 'mi' : 'km'}`;
}
const mesureTexte = (x, u) => (x.mesure === 'duree' ? dureeCourteS(x.valeur) : distanceCourteM(x.valeur, u));

/** Résumé sur une ligne : « Éch. 15 min · 6 × 800 m r 2 min · Retour 10 min ». */
export function resumeSeancePerso({ blocs = [] } = {}, u = 'km') {
  return blocs.map((b) => {
    if (b.genre === 'repetitions') return `${b.n} × ${mesureTexte(b.effort, u)}${b.recup ? ` r ${mesureTexte(b.recup, u)}` : ''}`;
    const pre = { echauffement: 'Éch.', retour: 'Retour', recuperation: 'Récup.', course: b.libelle || 'Bloc' }[b.genre];
    return `${pre} ${mesureTexte(b, u)}`;
  }).join(' · ');
}

// --- Saisie rapide ----------------------------------------------------------
// « 6x800 r2' », « 10 × 1' r 1' », « 5x1000m r90s », « 3x2km r3min », « 8x30s r30s marche », « 8x400 r1'30 ».

function lireMesure(valeur, unite, { sansUnite }) {
  const v = nombre(valeur);
  if (!Number.isFinite(v) || v <= 0) return null;
  const u = (unite || '').toLowerCase();
  if (u === 'km') return { mesure: 'distance', valeur: Math.round(v * 1000) };
  if (u === 'm') return { mesure: 'distance', valeur: Math.round(v) };
  if (u === 's' || u === 'sec' || u === '"' || u === '″' || u === '’’' || u === "''") return { mesure: 'duree', valeur: Math.round(v) };
  if (u === 'min' || u === 'mn' || u === "'" || u === '’' || u === '′') return { mesure: 'duree', valeur: Math.round(v * 60) };
  if (u === 'h') return { mesure: 'duree', valeur: Math.round(v * 3600) };
  return sansUnite(v);
}

/**
 * Lit une saisie rapide de répétitions. Sans unité : l'effort est en mètres à partir de 100, sinon en
 * minutes ; la récupération est en minutes jusqu'à 10, sinon en secondes. Renvoie un bloc ou null.
 */
export function analyserSaisieRapide(saisie) {
  const s = String(saisie || '').toLowerCase().replace(/,/g, '.').replace(/\s+/g, ' ').trim()
    // « 1'30 » ou « 1'30" » : minutes et secondes, ramenées en secondes.
    .replace(/(\d+)\s*['’′]\s*(\d{1,2})\s*(?:"|″|''|’’)?/g, (_, m, sec) => `${Number(m) * 60 + Number(sec)}s`)
    // « 1h30 » : heures et minutes.
    .replace(/(\d+)\s*h\s*(\d{1,2})\b/g, (_, h, m) => `${Number(h) * 60 + Number(m)}min`);
  const U = `(km|m|min|mn|sec|s|h|''|’’|"|″|'|’|′)?`;
  const re = new RegExp(`^(\\d{1,2})\\s*[x×*]\\s*(\\d+(?:\\.\\d+)?)\\s*${U}(?:\\s*(?:r|rec|récup|recup|récupération|recuperation)\\.?\\s*(\\d+(?:\\.\\d+)?)\\s*${U})?(\\s*marche)?$`);
  const m = s.match(re);
  if (!m) return null;
  const n = Number(m[1]);
  const effort = lireMesure(m[2], m[3], { sansUnite: (v) => (v >= 100 ? { mesure: 'distance', valeur: Math.round(v) } : { mesure: 'duree', valeur: Math.round(v * 60) }) });
  const recup = m[4] ? lireMesure(m[4], m[5], { sansUnite: (v) => (v <= 10 ? { mesure: 'duree', valeur: Math.round(v * 60) } : { mesure: 'duree', valeur: Math.round(v) }) }) : null;
  if (!effort || n < 1 || n > LIMITES.repetitions[1]) return null;
  return { genre: 'repetitions', n, effort, recup: recup ? { ...recup, marche: !!m[6] } : null, libelle: null, consigne: null };
}

/** Modèles pour démarrer vite ; la personne les adapte avant d'enregistrer. */
export const MODELES_PERSO = [
  { id: 'fractionne-court', nom: '10 × 1 min', type: 'intervalles', blocs: [
    { genre: 'echauffement', mesure: 'duree', valeur: 900 },
    { genre: 'repetitions', n: 10, effort: { mesure: 'duree', valeur: 60 }, recup: { mesure: 'duree', valeur: 60, marche: false } },
    { genre: 'retour', mesure: 'duree', valeur: 600 }] },
  { id: 'piste-800', nom: '6 × 800 m', type: 'piste', blocs: [
    { genre: 'echauffement', mesure: 'duree', valeur: 900 },
    { genre: 'repetitions', n: 6, effort: { mesure: 'distance', valeur: 800 }, recup: { mesure: 'duree', valeur: 120, marche: false } },
    { genre: 'retour', mesure: 'duree', valeur: 600 }] },
  { id: 'seuil', nom: '3 × 10 min', type: 'tempo', blocs: [
    { genre: 'echauffement', mesure: 'duree', valeur: 900 },
    { genre: 'repetitions', n: 3, effort: { mesure: 'duree', valeur: 600 }, recup: { mesure: 'duree', valeur: 180, marche: false } },
    { genre: 'retour', mesure: 'duree', valeur: 600 }] },
  { id: 'vide', nom: 'Séance libre', type: 'facile', blocs: [
    { genre: 'echauffement', mesure: 'duree', valeur: 600 },
    { genre: 'course', mesure: 'duree', valeur: 1800 },
    { genre: 'retour', mesure: 'duree', valeur: 300 }] },
];

export const libelleType = (id) => typeSeance(id)?.libelle || 'Séance';
export const MENTION_PERSO = 'Séance créée par toi : RUNAX la guide telle quelle, sans allure cible.';
