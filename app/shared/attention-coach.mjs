// Lot 12 : points d'attention du coach, par athlète.
//
// Calculés UNIQUEMENT à partir de ce que l'athlète a choisi de partager :
// - suivi partagé (séances récentes, effort ressenti, charge) ;
// - points de forme, seulement avec le choix séparé « montrer mes points de forme à mon coach ».
// Ce sont des repères pour aider le coach à prioriser, calculés par des règles simples et affichées :
// jamais un diagnostic, jamais une décision. Le coach décide de ce qu'il en fait.

import { ajouterJours, joursEntre } from './dates.mjs';

export const SEUILS_ATTENTION = {
  manquees: 2,          // séances manquées sur les 14 derniers jours
  sansSortieJours: 10,  // jours sans sortie enregistrée alors que des séances étaient prévues
  allegees: 2,          // points de forme avec séance allégée suggérée, 7 derniers jours
};

export const MENTION_ATTENTION = 'Repères calculés par des règles simples à partir de ce que l’athlète partage : pas un diagnostic. À toi de juger.';

const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

/**
 * @param {object} p
 * @param {string} p.aujourdhui            date du jour de l'athlète (AAAA-MM-JJ)
 * @param {Array}  p.recentes              séances passées récentes (plus récentes d'abord) : { date, statut, realise }
 * @param {object} [p.signaux]             signauxRessenti() : { notees, plusDur, tropDur, chargeForte, ratio }
 * @param {string|null} [p.derniereSortie] jour de la dernière sortie enregistrée (hors Strava et doublons)
 * @param {string} [p.debutPlan]           début du plan actif
 * @param {Array|null} [p.formes]          points de forme partagés (null : non partagés)
 * @returns {Array<{code, niveau, texte}>} niveau : 'alerte' (à regarder) ou 'info'
 */
export function pointsAttention({ aujourdhui, recentes = [], signaux = null, derniereSortie = null, debutPlan = null, formes = null }) {
  const out = [];
  const depuis14 = ajouterJours(aujourdhui, -14);
  const depuis7 = ajouterJours(aujourdhui, -7);

  // Formes partagées : une douleur signalée passe en premier.
  const douleur = (formes || []).find((f) => f.douleur === 'douleur' && f.jour >= depuis7);
  if (douleur) out.push({ code: 'douleur', niveau: 'alerte', texte: `Douleur signalée au point de forme du ${douleur.jour} : recommandations d’effort suspendues de son côté.` });

  const manquees = recentes.filter((s) => s.statut === 'manquee' && s.date >= depuis14);
  if (manquees.length >= SEUILS_ATTENTION.manquees) {
    const deuxDernieres = recentes.length >= 2 && recentes[0].statut === 'manquee' && recentes[1].statut === 'manquee';
    out.push({ code: 'manquees', niveau: 'alerte', texte: `${pluriel(manquees.length, 'séance manquée', 'séances manquées')} sur 14 jours${deuxDernieres ? ', dont les deux dernières' : ''}.` });
  }

  if (signaux?.tropDur) out.push({ code: 'plus-dur', niveau: 'alerte', texte: `Séances ressenties plus dures que visé : ${signaux.plusDur} sur ${pluriel(signaux.notees, 'notée', 'notées')} depuis deux semaines.` });
  if (signaux?.chargeForte) out.push({ code: 'charge', niveau: 'alerte', texte: `Charge en forte hausse${signaux.ratio ? ` : 7 derniers jours à +${Math.round((signaux.ratio - 1) * 100)} % de la moyenne des 4 dernières semaines` : ''} (effort ressenti × durée).` });

  // Pas de sortie depuis longtemps alors que le plan prévoyait des séances.
  const prevuesDepuis = (jour) => recentes.filter((s) => s.date > jour).length;
  if (derniereSortie) {
    const n = joursEntre(derniereSortie, aujourdhui);
    if (n >= SEUILS_ATTENTION.sansSortieJours && prevuesDepuis(derniereSortie) > 0) out.push({ code: 'sans-sortie', niveau: 'info', texte: `Aucune sortie enregistrée depuis ${n} jours.` });
  } else if (debutPlan && joursEntre(debutPlan, aujourdhui) >= 7 && recentes.length > 0) {
    out.push({ code: 'sans-sortie', niveau: 'info', texte: 'Aucune sortie enregistrée depuis le début du plan.' });
  }

  const allegees = (formes || []).filter((f) => f.jour >= depuis7 && ['raccourcir', 'repos'].includes(f.action));
  if (allegees.length >= SEUILS_ATTENTION.allegees) out.push({ code: 'forme', niveau: 'info', texte: `${pluriel(allegees.length, 'point de forme', 'points de forme')} sur 7 jours avec séance allégée suggérée.` });

  return out;
}

/** Ordre du tableau de bord : alertes d'abord, puis informations, puis le reste. */
export function rangAttention(points) {
  return (points || []).reduce((t, p) => t + (p.niveau === 'alerte' ? 10 : 1), 0);
}
