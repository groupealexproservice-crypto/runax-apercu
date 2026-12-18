// Bibliothèque de plans BENEX ATHLETIC : phases, séances clés et modèles par objectif.
// Le générateur (plan.mjs) choisit un modèle selon l'objectif, puis l'adapte aux réponses de
// l'athlète (jours disponibles, niveau, sorties récentes, date de course, performance).
// Principes : progression d'au plus 7 % par semaine, une semaine allégée toutes les 4 semaines,
// environ 80 % du temps en endurance facile, affûtage avant la course.

export const PHASES = {
  fondation: { libelle: 'Fondation', resume: 'Régularité, endurance facile, renforcement et accélérations courtes.' },
  base: { libelle: 'Base', resume: 'Le volume monte, les côtes et le fartlek apparaissent.' },
  developpement: { libelle: 'Développement', resume: 'Seuil et intervalles : on élève le moteur.' },
  specifique: { libelle: 'Spécifique', resume: 'Séances à l’allure de la course visée.' },
  affutage: { libelle: 'Affûtage', resume: 'Moins de volume, un peu d’intensité : arriver frais.' },
  recuperation: { libelle: 'Semaine allégée', resume: 'Volume réduit d’environ 20 % pour assimiler.' },
  transition: { libelle: 'Récupération après course', resume: 'Footings faciles, sans intensité.' },
};
export const libellePhase = (id) => PHASES[id]?.libelle || id;

/**
 * Séances clés. Chaque séance s'appuie sur un type existant (le guidage vocal fonctionne donc
 * sans changement) avec des paramètres qui progressent au fil de la phase (p de 0 à 1).
 * zone : allure de référence affichée (toujours « estimée » tant qu'un coach ne l'a pas validée).
 */
export const SEANCES_CLES = {
  accelerations: { type: 'facile', zone: 'facile', libelle: 'Footing et accélérations', but: 'Garder de la vitesse de pied sans fatigue.',
    params: (p, d) => ({ dureeMin: d, accelerations: 4 + Math.round(p * 4) }) },
  'cotes-courtes': { type: 'cotes', zone: 'vitesse', libelle: 'Côtes courtes', but: 'Force et foulée, avec peu de risque.',
    params: (p) => ({ repetitions: 6 + Math.round(p * 4), effortS: 20 + Math.round(p * 10), recupS: 90 }) },
  'cotes-longues': { type: 'cotes', zone: 'vma', libelle: 'Côtes longues', but: 'Puissance aérobie et tenue de l’effort.',
    params: (p) => ({ repetitions: 5 + Math.round(p * 3), effortS: 60 + Math.round(p * 30), recupS: 120 }) },
  fartlek: { type: 'intervalles', zone: 'vma', libelle: 'Fartlek 1 min – 1 min', but: 'Changer de rythme en douceur.',
    params: (p) => ({ repetitions: 8 + Math.round(p * 4), effortS: 60, recupS: 60, consigne: 'Vite mais confortable.' }) },
  'seuil-continu': { type: 'tempo', zone: 'seuil', libelle: 'Seuil continu', but: 'Tenir longtemps un effort soutenu.',
    params: (p, d, n) => ({ dureeMin: 15 + Math.round(p * (n === 'avance' ? 20 : 10)) }) },
  'seuil-fractionne': { type: 'tempo', zone: 'seuil', libelle: 'Seuil fractionné', but: 'Plus de temps au seuil grâce aux pauses.',
    params: (p) => ({ blocs: p < 0.5 ? 2 : 3, dureeMin: 8 + Math.round(p * 4), recupS: 120 }) },
  'vma-courte': { type: 'intervalles', zone: 'vma', libelle: 'Intervalles 30 s – 30 s', but: 'Vitesse maximale aérobie, efforts courts.',
    params: (p, d, n) => ({ repetitions: 10 + Math.round(p * (n === 'debutant' ? 4 : 8)), effortS: 30, recupS: 30 }) },
  'vma-longue': { type: 'intervalles', zone: 'vma', libelle: 'Intervalles longs', but: 'Tenir la vitesse aérobie plus longtemps.',
    params: (p, d, n) => ({ repetitions: 4 + Math.round(p * 2), effortM: n === 'debutant' ? 600 : 800 + Math.round(p * 2) * 100, recupS: 150 }) },
  pyramide: { type: 'intervalles', zone: 'vma', libelle: 'Pyramide 1-2-3-4-3-2-1 min', but: 'Varier les durées sans changer l’effort.',
    params: (p) => ({ pyramide: p < 0.5 ? [60, 120, 180, 120, 60] : [60, 120, 180, 240, 180, 120, 60] }) },
  'pyramide-piste': { type: 'piste', zone: 'vitesse', libelle: 'Pyramide sur piste 200-400-600-800', but: 'Vitesse et sens du rythme.',
    params: () => ({ pyramideM: [200, 400, 600, 800, 600, 400, 200] }) },
  'vitesse-200': { type: 'piste', zone: 'vitesse', libelle: 'Répétitions de 200 m', but: 'Économie de course et vitesse.',
    params: (p) => ({ repetitions: 8 + Math.round(p * 4), effortM: 200, recupS: 90 }) },
  'allure-5k': { type: 'intervalles', zone: 'allure-5000', libelle: 'Allure 5 km : 1 000 m', but: 'S’habituer au rythme visé du 5 km.',
    params: (p) => ({ repetitions: 4 + Math.round(p * 2), effortM: 1000, recupS: 120, consigne: 'Allure de course 5 km.' }) },
  'allure-10k': { type: 'intervalles', zone: 'allure-10000', libelle: 'Allure 10 km : 2 000 m', but: 'S’habituer au rythme visé du 10 km.',
    params: (p) => ({ repetitions: 3 + Math.round(p), effortM: 2000, recupS: 120, consigne: 'Allure de course 10 km.' }) },
  'allure-semi': { type: 'tempo', zone: 'allure-21097', libelle: 'Blocs à l’allure semi-marathon', but: 'Tenir le rythme du semi.',
    params: (p) => ({ blocs: p < 0.5 ? 2 : 3, dureeMin: 12 + Math.round(p * 8), recupS: 120 }) },
  'longue-progressive': { type: 'longue', zone: 'facile', libelle: 'Sortie longue, fin soutenue', but: 'Finir fort sur des jambes fatiguées.',
    params: (p, d) => ({ dureeMin: d, finMin: Math.min(20, 10 + Math.round(p * 10)), finLibelle: 'Fin soutenue' }) },
  'longue-marathon': { type: 'longue', zone: 'allure-42195', libelle: 'Sortie longue avec allure marathon', but: 'Répéter le rythme du marathon.',
    params: (p, d) => ({ dureeMin: d, finMin: Math.min(Math.round(d * 0.5), 20 + Math.round(p * 40)), finLibelle: 'Allure marathon' }) },
};

/** Programmes de renforcement selon la phase. */
export const RENFO_PAR_PHASE = { fondation: 'circuit', base: 'circuit', developpement: 'pyramide', specifique: 'entretien', affutage: 'entretien' };

/**
 * Modèles de plan. phasesAnnee : répartition pour un plan long (plus de 24 semaines),
 * en poids relatifs. menus : séances clés proposées dans chaque phase, en alternance.
 */
export const MODELES = {
  premier5k: {
    titre: 'Mon premier 5 km', pour: 'Débuter ou reprendre, jusqu’à courir 5 km sans s’arrêter.',
    prerequis: 'Marcher 30 min sans gêne.', phasesAnnee: [['fondation', 4], ['base', 3], ['developpement', 2], ['specifique', 1]],
    menus: { fondation: [], base: ['accelerations'], developpement: ['fartlek', 'cotes-courtes'], specifique: ['fartlek'] },
  },
  '5k': {
    titre: '5 km', pour: 'Courir 5 km plus vite.', prerequis: 'Courir 30 min sans s’arrêter.',
    phasesAnnee: [['fondation', 2], ['base', 3], ['developpement', 4], ['specifique', 2]],
    menus: { fondation: ['accelerations', 'cotes-courtes'], base: ['cotes-courtes', 'fartlek', 'seuil-continu'],
      developpement: ['vma-courte', 'seuil-fractionne', 'pyramide', 'vma-longue'], specifique: ['allure-5k', 'vma-longue', 'pyramide-piste', 'seuil-continu'] },
  },
  '10k': {
    titre: '10 km', pour: 'Préparer un 10 km.', prerequis: 'Courir 40 min sans s’arrêter.',
    phasesAnnee: [['fondation', 2], ['base', 3], ['developpement', 4], ['specifique', 2]],
    menus: { fondation: ['accelerations', 'cotes-courtes'], base: ['cotes-longues', 'fartlek', 'seuil-continu'],
      developpement: ['seuil-fractionne', 'vma-longue', 'pyramide', 'seuil-continu'], specifique: ['allure-10k', 'seuil-continu', 'vma-longue'] },
  },
  semi: {
    titre: 'Semi-marathon', pour: 'Préparer 21,1 km.', prerequis: 'Courir 1 h sans s’arrêter.',
    phasesAnnee: [['fondation', 2], ['base', 4], ['developpement', 3], ['specifique', 3]],
    menus: { fondation: ['accelerations', 'cotes-courtes'], base: ['cotes-longues', 'seuil-continu', 'fartlek'],
      developpement: ['seuil-fractionne', 'vma-longue', 'seuil-continu'], specifique: ['allure-semi', 'seuil-continu', 'vma-longue'] },
    longueSpecifique: 'longue-progressive',
  },
  marathon: {
    titre: 'Marathon', pour: 'Préparer 42,2 km.', prerequis: 'Courir 1 h 15 sans s’arrêter et 3 sorties par semaine depuis 2 mois.',
    phasesAnnee: [['fondation', 2], ['base', 4], ['developpement', 3], ['specifique', 4]],
    menus: { fondation: ['accelerations', 'cotes-courtes'], base: ['cotes-longues', 'seuil-continu'],
      developpement: ['seuil-fractionne', 'vma-longue', 'seuil-continu'], specifique: ['allure-semi', 'seuil-continu'] },
    longueSpecifique: 'longue-marathon',
  },
  piste: {
    titre: 'Piste', pour: 'Du 800 m au 5 000 m.', prerequis: 'Courir 30 min sans s’arrêter.',
    phasesAnnee: [['fondation', 2], ['base', 3], ['developpement', 3], ['specifique', 3]],
    menus: { fondation: ['accelerations', 'cotes-courtes'], base: ['cotes-courtes', 'fartlek'],
      developpement: ['vma-courte', 'pyramide', 'vitesse-200'], specifique: ['pyramide-piste', 'vitesse-200', 'allure-5k'] },
  },
  trail: {
    titre: 'Trail', pour: 'Sentiers, dénivelé et terrain varié.', prerequis: 'Courir 45 min sans s’arrêter.',
    phasesAnnee: [['fondation', 2], ['base', 4], ['developpement', 3], ['specifique', 3]],
    menus: { fondation: ['accelerations', 'cotes-courtes'], base: ['cotes-longues', 'seuil-continu'],
      developpement: ['cotes-longues', 'seuil-fractionne'], specifique: ['cotes-longues', 'seuil-continu'] },
  },
  general: {
    titre: 'Entraînement général', pour: 'Courir régulièrement, sans course en vue.', prerequis: 'Aucun.',
    phasesAnnee: [['fondation', 3], ['base', 3], ['developpement', 3]],
    menus: { fondation: ['accelerations'], base: ['fartlek', 'cotes-courtes'], developpement: ['pyramide', 'seuil-continu', 'vma-courte'] },
  },
};

const PHASES_COURTES = { base: 0.35, developpement: 0.35 };

/**
 * Phase de chaque semaine (index 0 = semaine 1).
 * Plan court (≤ 24 semaines) : base, développement, spécifique, affûtage.
 * Plan long : modèle annuel en poids relatifs, puis affûtage si une course est prévue.
 * Une semaine sur 4 est allégée (sauf les deux dernières).
 * Renvoie [{ phase, base }] : base est la phase de fond, phase vaut « recuperation » les semaines allégées.
 */
export function decouperPhases(objectifId, nb, avecCourse) {
  const modele = MODELES[objectifId];
  const out = [];
  const affutage = avecCourse && nb >= 8 ? (objectifId === 'marathon' && nb >= 16 ? 3 : 2) : 0;
  const utiles = nb - affutage;
  if (nb <= 24 || !modele) {
    for (let w = 1; w <= utiles; w++) {
      out.push(w <= Math.ceil(nb * PHASES_COURTES.base) ? 'base' : w <= Math.ceil(nb * (PHASES_COURTES.base + PHASES_COURTES.developpement)) ? 'developpement' : 'specifique');
    }
  } else {
    const total = modele.phasesAnnee.reduce((s, [, p]) => s + p, 0);
    let reste = utiles;
    modele.phasesAnnee.forEach(([id, poids], i) => {
      const n = i === modele.phasesAnnee.length - 1 ? reste : Math.round((utiles * poids) / total);
      for (let k = 0; k < n; k++) out.push(id);
      reste -= n;
    });
  }
  for (let k = 0; k < affutage; k++) out.push('affutage');
  return out.map((ph, i) => ({ base: ph, phase: (i + 1) % 4 === 0 && i + 1 < nb - 1 && ph !== 'affutage' ? 'recuperation' : ph }));
}

/** Plafond de volume (multiple du volume de départ) par phase. */
export function plafondVolume(phase, objectifId) {
  const marathon = objectifId === 'marathon';
  return { fondation: 1.15, base: 1.35, developpement: 1.5, specifique: marathon ? 1.75 : 1.6, affutage: 1.6, recuperation: 1.6, transition: 1 }[phase] || 1.5;
}

/** Liste des séances clés d'une phase pour un objectif (vide si aucune). */
export function menuPhase(objectifId, phase) {
  const m = MODELES[objectifId];
  if (!m) return [];
  if (phase === 'affutage') return (m.menus.specifique || []).slice(0, 1);
  return m.menus[phase] || m.menus.developpement || [];
}

// --- Programme de référence : 5 km sur un an, trois créneaux par semaine ----------------------
// Repris du cahier des charges BENEX ATHLETIC (p. 12 à 16). Statut : à relire par un entraîneur qualifié avant publication.
// Créneaux du modèle : A (mardi, footing), B (jeudi, bloc principal), C (dimanche, sortie facile).
// Pour T, C, S et SP : 12 min faciles avant et 8 min faciles après. Récupérations au trot ou en marche.

export const STATUT_BIBLIOTHEQUE = { version: 'bibliotheque-v1', relecture: 'a_relire', relecteur: 'entraîneur qualifié', mention: 'Bibliothèque BENEX ATHLETIC v1 · séances à relire par un entraîneur qualifié avant publication.' };

const QUAL = { echMin: 12, retMin: 8 };
const ef = (min, libelle) => ({ code: 'EF', type: 'facile', params: { dureeMin: min }, libelle: libelle || null });
const efLong = (min) => ({ code: 'EF', type: 'longue', params: { dureeMin: min }, libelle: 'Sortie facile' });
const tonique = (n, s, r) => ({ code: 'T', type: 'intervalles', cle: 'tonique', zone: null, libelle: `${n} × ${s < 60 ? `${s} s` : `${s / 60} min`} tonique`,
  params: { repetitions: n, effortS: s, recupS: r, libelleEffort: 'Foulée tonique', consigne: 'Cadence vive et relâchée, sans sprinter.', ...QUAL } });
const cote = (n, s) => ({ code: 'C', type: 'cotes', cle: 'cote-douce', zone: null, libelle: `${n} × ${s} s en côte douce`,
  params: { repetitions: n, effortS: s, recupS: 90, consigne: 'Pente douce, geste maîtrisé.', ...QUAL } });
const soutenu = (n, m, r) => ({ code: 'S', type: 'tempo', cle: 'soutenu', zone: 'seuil', libelle: `${n} × ${m} min soutenu`,
  params: { blocs: n, dureeMin: m, recupS: r, libelleEffort: 'Bloc soutenu', consigne: 'Effort 5 à 6 sur 10, régulier et maîtrisé.', ...QUAL } });
const pyramide = (minutes) => ({ code: 'T', type: 'intervalles', cle: 'pyramide', zone: null, libelle: `Pyramide ${minutes.join('–')} min`,
  params: { pyramide: minutes.map((m) => m * 60), recupS: 60, ...QUAL } });
const sp = (n, mesure, r) => {
  const enM = typeof mesure === 'string' && mesure.endsWith('m');
  const v = enM ? Number(mesure.slice(0, -1)) : mesure;
  return { code: 'SP', type: 'intervalles', cle: 'specifique-5k', zone: 'allure-5000', libelle: `${n} × ${enM ? `${v} m` : `${v} min`} spécifique 5 km`,
    params: { repetitions: n, ...(enM ? { effortM: v } : { effortS: v * 60 }), recupS: r, libelleEffort: 'Fraction spécifique 5 km', consigne: 'Effort calé sur ton repère 5 km.', ...QUAL } };
};
const controle3k = () => ({ code: 'CTRL', type: 'intervalles', cle: 'controle-3km', zone: 'allure-5000', libelle: '3 km contrôlés + bilan',
  params: { repetitions: 1, effortM: 3000, recupS: 0, libelleEffort: '3 km contrôlés', consigne: 'Effort régulier et contrôlé. Note ton temps et ton ressenti.', ...QUAL } });

const SEMAINES_5K = [
  ['fondation', 25, ef(25), 35, 'Installer les trois jours'], ['fondation', 25, ef(30), 35, 'Courir régulièrement'], ['fondation', 30, ef(30), 40, 'Allonger la sortie facile'],
  ['recuperation', 25, ef(25), 35, 'Alléger et faire le bilan'], ['fondation', 25, tonique(4, 15, 75), 40, 'Introduire la foulée vive'], ['fondation', 30, tonique(5, 15, 75), 40, 'Garder les épaules relâchées'],
  ['fondation', 30, tonique(6, 15, 75), 45, 'Répéter sans sprinter'], ['recuperation', 25, ef(25), 40, 'Alléger'], ['fondation', 30, cote(4, 20), 40, 'Découvrir la côte douce'],
  ['fondation', 30, cote(5, 20), 45, 'Garder le geste maîtrisé'], ['fondation', 30, cote(6, 20), 45, 'Stabiliser l’effort'], ['recuperation', 25, ef(25), 40, 'Bilan avant le bloc suivant'],
  ['developpement', 30, soutenu(3, 4, 120), 45, 'Introduire le tempo'], ['developpement', 30, soutenu(3, 4, 120), 45, 'Régularité en tempo'], ['developpement', 30, soutenu(3, 5, 120), 45, 'Tenir l’effort plus longtemps'],
  ['recuperation', 25, soutenu(2, 4, 120), 40, 'Alléger'], ['developpement', 30, soutenu(2, 6, 180), 45, 'Fraction soutenue plus longue'], ['developpement', 30, soutenu(2, 7, 180), 45, 'Stabiliser la respiration'],
  ['developpement', 30, soutenu(2, 8, 180), 50, 'Tenir un rythme régulier'], ['recuperation', 25, ef(25), 40, 'Récupération'], ['developpement', 30, pyramide([1, 2, 2, 1]), 45, 'Pyramide courte'],
  ['developpement', 30, pyramide([1, 2, 3, 2, 1]), 45, 'Pyramide complète'], ['developpement', 30, pyramide([1, 2, 3, 2, 1]), 50, 'Rythme régulier en pyramide'], ['recuperation', 25, ef(25), 40, 'Alléger'],
  ['developpement', 25, tonique(5, 60, 90), 45, 'Revenir aux fractions courtes'], ['developpement', 30, tonique(6, 60, 90), 45, 'Consolider'], ['specifique', 30, tonique(5, 60, 90), 45, 'Préparer le bilan'],
  ['specifique', 25, controle3k(), 35, 'Mettre à jour le repère'], ['specifique', 30, sp(3, 3, 120), 45, 'Introduire l’effort 5 km'], ['specifique', 30, sp(4, 3, 120), 45, 'Répéter à effort régulier'],
  ['specifique', 30, sp(4, 3, 120), 50, 'Vérifier la tolérance'], ['recuperation', 25, sp(3, 2, 120), 40, 'Alléger'], ['specifique', 30, sp(4, '400m', 90), 45, 'Découvrir le repère au tour'],
  ['specifique', 30, sp(5, '400m', 90), 45, 'Régularité du tour'], ['specifique', 30, sp(5, '400m', 90), 50, 'Confirmer les sensations'], ['recuperation', 25, sp(3, '400m', 90), 40, 'Alléger'],
  ['specifique', 30, sp(3, '600m', 120), 45, 'Allonger les fractions'], ['specifique', 30, sp(4, '600m', 120), 45, 'Tenir le rythme'], ['specifique', 30, sp(4, '600m', 120), 50, 'Stabiliser'],
  ['recuperation', 25, sp(3, 2, 120), 40, 'Récupération'], ['specifique', 30, sp(3, '800m', 120), 45, 'Tenir un tour plus long'], ['specifique', 30, sp(3, '800m', 120), 45, 'Répéter sans accélérer'],
  ['specifique', 30, sp(3, '800m', 120), 50, 'Valider la régularité'], ['recuperation', 25, sp(3, '400m', 90), 40, 'Alléger'], ['specifique', 30, sp(4, '600m', 120), 45, 'Revenir au rythme cible'],
  ['specifique', 30, sp(4, '600m', 120), 45, 'Consolider le repère'], ['specifique', 30, sp(3, '600m', 120), 45, 'Réduire le volume intense'], ['recuperation', 25, ef(25), 40, 'Alléger et faire le point'],
  ['specifique', 30, sp(4, '400m', 90), 40, 'Maintenir le rythme'], ['affutage', 25, sp(3, '400m', 90), 35, 'Réduire le volume'], ['affutage', 25, sp(3, 2, 120), 30, 'Dernier rappel bref'],
  ['affutage', 20, ef(15, 'Footing facile 15 à 20 min'), null, 'Objectif principal et bilan'],
];

/**
 * Semaine n (1 à 52) du programme 5 km de référence :
 * { phase, but, a: footing (créneau A), b: bloc principal (créneau B), c: sortie facile ou course (créneau C) }.
 */
export function semaineReference5k(n) {
  const [phase, a, b, c, but] = SEMAINES_5K[n - 1];
  return { phase, but, a: ef(a), b, c: c == null ? { code: 'COURSE', type: 'competition', params: { distanceM: 5000 }, libelle: 'Course 5 km' } : efLong(c) };
}
export const NB_SEMAINES_REFERENCE_5K = SEMAINES_5K.length;

/** Variante en temps d'une fraction en distance, quand aucun repère d'allure n'est exploitable (cahier p. 12). */
export function varianteEnTemps(effortM) {
  return { 400: 120, 600: 180, 800: 240, 1000: 300, 3000: 900 }[effortM] || Math.round(effortM * 0.3);
}
