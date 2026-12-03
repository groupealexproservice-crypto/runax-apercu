// Présentation d'une sortie : suggestions de titre, chiffres clés et description, à partir du
// résumé réellement mesuré. Rien n'est publié ici : l'athlète choisit, modifie, puis publie.
// Règle : une mesure absente reste absente (« non mesurée »), jamais estimée ni inventée.

import { allure, distance, dureeCourte, duree, TIRET } from './format.mjs';

const PERIODES = [
  [5, 11, 'du matin'],
  [11, 17, 'de midi'],
  [17, 22, 'du soir'],
];

/** Partie de la journée en fonction de l'heure locale de l'épreuve, « » si nuit. */
export function periodeDeLaJournee(debutMs, fuseau = 'America/Toronto') {
  const partie = new Intl.DateTimeFormat('en-CA', { hour: 'numeric', hourCycle: 'h23', timeZone: fuseau }).formatToParts(new Date(debutMs)).find((p) => p.type === 'hour');
  const h = Number(partie?.value ?? NaN) % 24;
  return PERIODES.find(([a, b]) => h >= a && h < b)?.[2] ?? '';
}

const TYPES = {
  intervalles: 'Séance d’intervalles',
  tempo: 'Sortie tempo',
  cotes: 'Séance de côtes',
  piste: 'Séance sur piste',
  longue: 'Sortie longue',
  trail: 'Sortie trail',
  competition: 'Course',
  facile: 'Sortie facile',
  recuperation: 'Sortie de récupération',
  force: 'Séance de force',
  mobilite: 'Séance de mobilité',
};

/** Titre suggéré : type de séance (ou « Sortie »), puis partie de la journée. */
export function suggererTitre({ type = null, debutMs, fuseau, sport = 'course' } = {}) {
  const base = TYPES[type] || (sport === 'marche' ? 'Marche' : sport === 'velo' ? 'Sortie vélo' : 'Sortie');
  const p = debutMs ? periodeDeLaJournee(debutMs, fuseau) : '';
  return p ? `${base} ${p}` : base;
}

/** Chiffres clés, seulement pour les mesures présentes. */
export function chiffresCles(resume, unites = 'km') {
  const r = resume || {};
  const out = [];
  out.push({ libelle: 'Distance', valeur: r.distanceM == null ? 'non mesurée' : distance(r.distanceM, unites) });
  out.push({ libelle: 'Temps en mouvement', valeur: dureeCourte(r.dureeMs) });
  if (r.allureSecKm != null) out.push({ libelle: 'Allure moyenne', valeur: allure(r.allureSecKm, unites) });
  if (r.pausesMs >= 60000) out.push({ libelle: 'Pauses', valeur: dureeCourte(r.pausesMs) });
  const tours = (r.kilometres || []).filter((k) => !k.partiel);
  if (tours.length >= 2) out.push({ libelle: 'Kilomètres', valeur: String(tours.length) });
  return out;
}

/** Description suggérée, en phrases courtes. Signale ce qui manque ou ce qui est incomplet. */
export function legendeProposee(resume, { unites = 'km' } = {}) {
  const r = resume || {};
  const phrases = [];
  if (r.distanceM != null && r.dureeMs) {
    const parts = [`${distance(r.distanceM, unites)} en ${dureeCourte(r.dureeMs)}`];
    if (r.allureSecKm != null) parts.push(`à ${allure(r.allureSecKm, unites)}`);
    phrases.push(`${parts.join(', ')}.`);
  } else if (r.dureeMs) {
    phrases.push(`${dureeCourte(r.dureeMs)} en mouvement.`);
  }
  if (r.gps === false) phrases.push('Sortie sans GPS : seule la durée est mesurée.');
  if (r.complet === false) phrases.push('Sortie incomplète : les mesures ci-dessus ne couvrent pas toute la sortie.');
  if (r.pausesMs >= 60000) phrases.push(`Pauses de ${dureeCourte(r.pausesMs)}.`);
  return phrases.join(' ');
}

/** Durée formatée pour une éventuelle ligne « temps » dans un texte court. */
export const tempsCourt = (ms) => (Number.isFinite(ms) ? duree(ms) : TIRET);
