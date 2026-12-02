// Compréhension des messages de l'athlète par règles (sans IA générative) :
// santé d'abord, puis ajout de course (avec questions de clarification), ambiguïtés
// « une heure ou 10 km » et « je vise 32 minutes », allures, séance, coaching.
// Sert au mode règles de l'assistant et de garde-fou en mode IA.

import { isoValide, ajouterJours, jourSemaine } from './dates.mjs';

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const JOURS_N = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12 };

/** « dimanche 31 janvier 2027 » à partir de AAAA-MM-JJ. */
export const dateEnClair = (iso) => new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));

export const normaliser = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

const URGENCE = /(douleur|mal) (a la|dans la|en) poitrine|thoraci|malaise|evanoui|perte de connaissance|palpitation|essouffl\w* (anormal|inhabituel)|vertige|je me sens mal/;
const DOULEUR = /douleur|j'ai mal|mal (au|a la|aux|a l')|blesse|blessure|tendinite|entorse|fracture|ca fait mal|claquage|elongation|genou qui|cheville qui/;

/** Distance mentionnée (m), ou null. */
export function lireDistance(n) {
  if (/semi|demi[- ]?marathon/.test(n)) return 21097.5;
  if (/marathon/.test(n)) return 42195;
  const m = n.match(/(\d+(?:[.,]\d+)?)\s*(?:km|kilometres?|kilos?\b|k\b)/);
  if (m) return Math.round(Number(m[1].replace(',', '.')) * 1000);
  return null;
}

/** Durée mentionnée (s), ou null. « 1 h », « une heure », « 32 minutes », « 58:30 ». */
export function lireDuree(n) {
  let m = n.match(/\b(\d{1,2}):(\d{2})(?::(\d{2}))?\b/);
  if (m) return m[3] ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
  m = n.match(/\b(\d{1,2})\s*h(?:eures?)?\s*(\d{1,2})?\b/);
  if (m) return Number(m[1]) * 3600 + Number(m[2] || 0) * 60;
  m = n.match(/\b(une|deux|trois) heures?\b/);
  if (m) return NOMBRES[m[1]] * 3600;
  m = n.match(/\b(\d{1,3})\s*(?:min|minutes?|mn)\b/);
  if (m) return Number(m[1]) * 60;
  return null;
}

/** Date exacte (AAAA-MM-JJ) ou approximative ({ approx: iso, texte }). */
export function lireDate(n, aujourdhui) {
  let m = n.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (m && isoValide(m[1])) return { exacte: m[1] };
  m = n.match(/\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?\b/);
  if (m) {
    const a = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : aujourdhui.slice(0, 4);
    let iso = `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (!m[3] && isoValide(iso) && iso < aujourdhui) iso = `${Number(a) + 1}${iso.slice(4)}`;
    if (isoValide(iso)) return { exacte: iso };
  }
  m = n.match(new RegExp(`\\b(\\d{1,2})(?:er)?\\s+(${MOIS.join('|')})(?:\\s+(\\d{4}))?`));
  if (m) {
    const mois = String(MOIS.indexOf(m[2]) + 1).padStart(2, '0');
    let iso = `${m[3] || aujourdhui.slice(0, 4)}-${mois}-${m[1].padStart(2, '0')}`;
    if (!m[3] && isoValide(iso) && iso < aujourdhui) iso = `${Number(iso.slice(0, 4)) + 1}${iso.slice(4)}`;
    if (isoValide(iso)) return { exacte: iso };
  }
  m = n.match(/\bdans (\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze) (jours?|semaines?|mois)\b/);
  if (m) {
    const k = Number(m[1]) || NOMBRES[m[1]];
    const jours = m[2].startsWith('jour') ? k : m[2].startsWith('semaine') ? k * 7 : k * 30;
    let approx = ajouterJours(aujourdhui, jours);
    // Les courses sur route ont souvent lieu le dimanche : proposer le dimanche le plus proche.
    if (!m[2].startsWith('jour')) approx = ajouterJours(approx, (6 - jourSemaine(approx) + 7) % 7);
    return { approx, texte: m[0] };
  }
  m = n.match(new RegExp(`\\b(${JOURS_N.join('|')}) prochain\\b`));
  if (m) {
    const cible = JOURS_N.indexOf(m[1]);
    let d = ajouterJours(aujourdhui, 1);
    while (jourSemaine(d) !== cible) d = ajouterJours(d, 1);
    return { approx: d, texte: m[0] };
  }
  return null;
}

/**
 * Analyse un message. etat : état de la discussion (ajout de course en cours).
 * Renvoie { intention, course, manquants, questions, etat, extrait }.
 */
export function analyserMessage(texte, { aujourdhui, etat = null, distanceObjectif = null } = {}) {
  const n = normaliser(texte);
  if (URGENCE.test(n)) return { intention: 'urgence' };
  if (DOULEUR.test(n)) return { intention: 'douleur' };

  const distance = lireDistance(n);
  const duree = lireDuree(n);
  const date = lireDate(n, aujourdhui);
  const motsCourse = /\b(course|competition|semi|marathon|trail|dossard|inscrit\w*|inscri\w*|epreuve|race)\b/.test(n);
  const ajout = /\b(fais|ferai|cours|courrai|participe|inscri\w*|ajoute|ajouter|prevu|prevois|veux faire|aimerais faire)\b/.test(n);
  const type = /\b(club|groupe|entre amis|sortie collective)\b/.test(n) ? 'club'
    : /\b(objectif principal|course principale|la plus importante|mon objectif)\b/.test(n) ? 'principal'
      : /\b(test|etape|preparation|pour me tester|vers mon)\b/.test(n) ? 'test' : null;
  const intentionCourse = /\b(chrono|record|viser|vise|en moins de|sous les|battre)\b/.test(n) ? 'chrono' : /\b(finir|terminer|tranquille|plaisir|sans chrono)\b/.test(n) ? 'finir' : null;

  // Suite d'une discussion d'ajout de course : on complète les informations.
  if (etat?.intention === 'ajout_course') {
    if (/\b(annule|laisse tomber|oublie|non merci|stop)\b/.test(n)) return { intention: 'abandon_ajout' };
    const course = { ...etat.course };
    if (date?.exacte) { course.date = date.exacte; delete course.dateApprox; }
    else if (date?.approx) course.dateApprox = date.approx;
    else if (course.dateApprox && /\b(oui|ok|d'accord|parfait|c'est ca|exact|confirme)\b/.test(n)) { course.date = course.dateApprox; delete course.dateApprox; }
    if (distance) course.distanceM = distance;
    if (type) course.type = type;
    if (intentionCourse) course.intention = intentionCourse;
    if (duree && (intentionCourse === 'chrono' || course.intention === 'chrono')) { course.intention = 'chrono'; course.tempsVise = duree; }
    const nom = texte.match(/(?:s'appelle|nom(?:mee)?\s*:?|c'est le|c'est la)\s+(.{3,60})/i);
    if (nom) course.nom = nom[1].trim().replace(/[.!?]$/, '');
    return completer(course);
  }

  // Performance déjà réalisée : « j'ai couru 10 km en 1 h ».
  if (duree && distance && /\b(couru|fait|realise|boucle|termine)\b/.test(n) && !ajout) return { intention: 'performance', extrait: { duree, distance } };

  // Ambiguïtés : « j'ai une heure ou 10 km », « je vise 32 minutes ».
  const contexteClair = motsCourse || ajout || /\b(creneau|disponible|dispo|maximum|max|au plus|couru|fait en|realise|record|objectif)\b/.test(n);
  if (duree && distance && !contexteClair) return { intention: 'ambigu_temps_distance', extrait: { duree, distance } };
  if (duree && !distance && /\b(vise|viser|objectif|voudrais|veux)\b/.test(n) && !motsCourse) return { intention: 'chrono_sans_distance', extrait: { duree } };
  if (duree && !distance && !motsCourse && /\bj'ai\b/.test(n) && !/\bcouru\b/.test(n)) return { intention: 'ambigu_temps_distance', extrait: { duree } };

  if ((motsCourse && (ajout || date || distance)) || (ajout && distance)) {
    const course = { distanceM: distance || null, type, intention: intentionCourse, tempsVise: intentionCourse === 'chrono' ? duree : null };
    if (date?.exacte) course.date = date.exacte; else if (date?.approx) course.dateApprox = date.approx;
    if (distanceObjectif && distance && distance > distanceObjectif && !type) course.suggestionType = 'test';
    return completer(course);
  }
  if (/\ballure|rythme|vitesse|min ?\/ ?km|par km\b/.test(n)) return { intention: 'allures' };
  if (/\b(pourquoi|explique|c'est quoi|a quoi sert)\b/.test(n) || /\b(prochaine seance|aujourd'hui|demain|cette semaine)\b/.test(n)) return { intention: 'seance' };
  if (/\b(alex|coach|humain|entraineur|payant|abonnement)\b/.test(n)) return { intention: 'coach' };
  if (/^(bonjour|salut|allo|hello|coucou|bonsoir)\b/.test(n)) return { intention: 'salutation' };
  return { intention: 'inconnu' };
}

/** Liste des informations manquantes pour un ajout de course, et questions à poser. */
function completer(course) {
  const manquants = [];
  if (!course.date) manquants.push('date');
  if (!course.distanceM) manquants.push('distance');
  if (!course.intention) manquants.push('intention');
  if (course.intention === 'chrono' && !course.tempsVise) manquants.push('tempsVise');
  if (!course.type) manquants.push('type');
  const questions = manquants.map((m) => ({
    date: course.dateApprox ? `Quelle est la date exacte ? Je compte vers le ${dateEnClair(course.dateApprox)} : c’est bien ça ?` : 'Quelle est la date exacte de la course ?',
    distance: 'Quelle distance ? (5 km, 10 km, semi, marathon ou autre)',
    intention: 'Veux-tu finir, ou viser un chrono ?',
    tempsVise: 'Quel chrono vises-tu ? (par exemple 55:00)',
    type: `Est-ce ton objectif principal, une course test${course.suggestionType ? ' (une étape vers ton objectif)' : ''}, ou une sortie de club ?`,
  }[m]));
  return { intention: 'ajout_course', course, manquants, questions, etat: { intention: 'ajout_course', course } };
}
