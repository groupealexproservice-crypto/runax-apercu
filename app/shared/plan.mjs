// Objectifs, questionnaire et plan d'entraînement par règles (regles-v1).
// Le plan est une proposition de RUNAX : il reste « en attente de validation »
// tant qu'un coach RUNAX ne l'a pas validé. Aucune allure n'est prescrite ici.

import { isoValide, ajouterJours, jourSemaine, lundiDe, joursEntre, JOURS } from './dates.mjs';
import { construireEtapes, totalEtapes, typeSeance } from './seances.mjs';

export const VERSION_REGLES = 'regles-v1';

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

const SEMAINES_MAX = 24;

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
  const jourLong = q.jourLong != null ? Number(q.jourLong) : jours.includes(5) ? 5 : jours.includes(6) ? 6 : jours[jours.length - 1];
  const debut = lundiDe(q.debut);
  const avecDate = !!q.dateObjectif;
  const nb = avecDate ? Math.floor(joursEntre(debut, q.dateObjectif) / 7) + 1 : obj.semaines;
  const hypotheses = [];

  let v0 = BASE[q.niveau] * FREQ[q.frequence] * FACTEUR_OBJ[obj.id];
  const plusLongue = Number(q.plusLongueMin);
  const longueDepart = Math.max(20, Math.min(LONGUE_MAX[obj.id], plusLongue ? plusLongue + 5 : 25));
  v0 = Math.max(v0, jours.length * 20);
  const pic = v0 * (obj.id === 'marathon' ? 1.7 : 1.5);

  hypotheses.push(`Niveau ${NIVEAUX.find((n) => n.id === q.niveau).libelle.toLowerCase()} et ${FREQUENCES.find((f) => f.id === q.frequence).libelle.toLowerCase()} sortie(s) par semaine récemment : environ ${arrondi5(v0)} min la première semaine.`);
  hypotheses.push(`${jours.length} jours disponibles (${jours.map((j) => JOURS[j]).join(', ')}) : ${jours.length} séances par semaine au plus.`);
  hypotheses.push(`Sortie longue le ${JOURS[jourLong]}, d’abord autour de ${arrondi5(longueDepart)} min d’après ta plus longue sortie récente.`);
  hypotheses.push(avecDate ? `Date de course le ${q.dateObjectif} : ${nb} semaines${nb >= 8 && obj.course ? ', dont 2 d’affûtage' : ''}.` : `Sans date : ${nb} semaines.`);
  if (q.niveau === 'debutant' && ['reprise', 'premier5k'].includes(obj.id)) hypotheses.push('Débutant : alternance course et marche, qui s’allonge chaque semaine.');
  if (obj.id === 'renfo') hypotheses.push('Renforcement et mobilité : séances en alternance, sans course à pied.');
  if (obj.id === 'recuperation') hypotheses.push('Récupération : footings très lents qui s’allongent de 5 min par semaine, en alternance avec la mobilité. Après une blessure, suis d’abord l’avis d’un professionnel de santé.');

  const semaines = [];
  let volume = v0;
  for (let w = 1; w <= nb; w++) {
    let phase = w <= Math.ceil(nb * 0.35) ? 'base' : w <= Math.ceil(nb * 0.7) ? 'developpement' : 'specifique';
    if (w > 1) volume = Math.min(pic, volume * 1.07);
    let facteur = 1;
    if (w % 4 === 0 && w < nb - 1) { facteur = 0.8; phase = 'recuperation'; }
    if (avecDate && obj.course && nb >= 8) {
      if (w === nb) { facteur = 0.55; phase = 'affutage'; }
      else if (w === nb - 1) { facteur = 0.75; phase = 'affutage'; }
    }
    const vol = volume * facteur;
    const lundi = ajouterJours(debut, (w - 1) * 7);
    const nq = nombreSeancesQualite({ ...q, jours }, w);
    const joursQ = choisirJoursQualite(jours, jourLong, nq);
    const renfo = jours.length >= 5 && q.niveau !== 'debutant'
      ? jours.find((j) => j !== jourLong && !joursQ.includes(j) && j !== jours[0]) : undefined;

    const progression = Math.min(1, (w - 1) / Math.max(1, nb - 3));
    let longueMin = arrondi5(Math.min(LONGUE_MAX[obj.id], longueDepart + progression * (LONGUE_MAX[obj.id] - longueDepart)) * facteur);
    longueMin = Math.max(20, Math.min(longueMin, arrondi5(vol * 0.45)));
    const qualiteMin = 40;
    const restants = jours.filter((j) => j !== jourLong && !joursQ.includes(j) && j !== renfo);
    const resteVol = Math.max(0, vol - longueMin - nq * qualiteMin);
    const facileMin = restants.length ? Math.max(20, Math.min(70, arrondi5(resteVol / restants.length))) : 0;

    const seances = [];
    const listeQ = QUALITE[obj.id];
    jours.forEach((j) => {
      const date = ajouterJours(lundi, j);
      if (date < q.debut) return;
      if (avecDate && date > q.dateObjectif) return;
      let type, params, etapes;
      const rang = jours.indexOf(j);
      if (obj.id === 'renfo') {
        type = rang % 2 === 0 ? 'renforcement' : 'mobilite';
        params = type === 'renforcement' ? { tours: w > nb / 2 ? 3 : 2 } : {};
      } else if (obj.id === 'recuperation') {
        type = rang % 2 === 0 ? 'recuperation' : 'mobilite';
        params = type === 'recuperation' ? { dureeMin: Math.min(35, 15 + 5 * (w - 1)) } : {};
      } else if (j === jourLong) {
        type = obj.id === 'trail' ? 'trail' : 'longue'; params = { dureeMin: longueMin };
      } else if (joursQ.includes(j)) {
        type = listeQ[(w + joursQ.indexOf(j)) % listeQ.length];
        params = paramsQualite(type, w, nb, q.niveau);
      } else if (j === renfo) {
        type = 'renforcement'; params = { tours: q.niveau === 'avance' ? 3 : 2 };
      } else {
        type = 'facile'; params = { dureeMin: facileMin };
      }
      if (q.niveau === 'debutant' && ['reprise', 'premier5k'].includes(obj.id) && (type === 'facile' || type === 'longue')) {
        etapes = marcheCourse(w, params.dureeMin);
      }
      etapes = etapes || construireEtapes(type, params);
      const { dureeS } = totalEtapes(etapes);
      seances.push({ id: `${id}-s${w}-${j}`, date, type, params, etapes, dureeMin: Math.round(dureeS / 60) });
    });

    if (avecDate && obj.course && w === nb) {
      const veille = ajouterJours(q.dateObjectif, -1);
      for (let i = seances.length - 1; i >= 0; i--) {
        if (seances[i].date === q.dateObjectif || seances[i].date === veille) seances.splice(i, 1);
      }
      const etapes = construireEtapes('competition', { distanceM: distanceObjectif(obj.id) || 5000 });
      seances.push({ id: `${id}-course`, date: q.dateObjectif, type: 'competition', params: {}, etapes, dureeMin: null });
      seances.sort((a, b) => a.date.localeCompare(b.date));
    }
    semaines.push({ numero: w, debut: lundi, phase, volumeMin: seances.reduce((s, x) => s + (x.dureeMin || 0), 0), seances });
  }

  return {
    id, regles: VERSION_REGLES, objectif: obj.id, questionnaire: { ...q, jours, jourLong },
    debut, fin: ajouterJours(debut, nb * 7 - 1), semaines, hypotheses,
    validation: { statut: 'en_attente' }, cibles: null,
  };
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

/**
 * État d'une séance : 'realisee' (une sortie y est rattachée, ou une sortie compatible le même jour),
 * 'manquee' (date passée sans sortie), 'prevue'.
 */
export function statutSeance(seance, activites, aujourdhui) {
  const liee = activites.find((a) => a.seanceId === seance.id);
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
  for (const sem of copie.semaines) sem.seances = sem.seances.filter((x) => x.id !== seanceId);
  s.deplaceeDe = s.deplaceeDe || s.date;
  s.date = nouvelleDate;
  const cible = copie.semaines.find((sem) => joursEntre(sem.debut, nouvelleDate) >= 0 && joursEntre(sem.debut, nouvelleDate) < 7);
  cible.seances.push(s);
  cible.seances.sort((a, b) => a.date.localeCompare(b.date));
  for (const sem of copie.semaines) sem.volumeMin = sem.seances.reduce((t, x) => t + (x.dureeMin || 0), 0);
  return copie;
}

/** Cible validée par un coach pour un type de séance, ou null. */
export function cibleValidee(plan, type) {
  if (!plan || plan.validation?.statut !== 'validee' || !plan.cibles) return null;
  const c = plan.cibles[type];
  return c && Number.isFinite(c.minSecKm) && Number.isFinite(c.maxSecKm) ? c : null;
}

export { jourSemaine };
