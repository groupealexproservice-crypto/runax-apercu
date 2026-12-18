// Connaissance de course à pied de BENEX ATHLETIC : repères généraux, prudents, en français.
// Utilisée par l'assistant en mode règles (sans IA, sans coût) et comme source
// que le mode IA doit citer plutôt que d'inventer. Rien ici ne remplace un avis
// médical ni le coaching humain personnalisé BENEX ATHLETIC.

import { normaliser } from './comprendre.mjs';

export const AVERTISSEMENT = 'Repère général, pas un avis médical ni un plan personnalisé.';

/** Entrées de la base : `mots` = expressions reconnues dans le message normalisé. */
export const CONNAISSANCE = [
  {
    id: 'echauffement',
    titre: 'Échauffement',
    mots: [/echauffement|s'echauffer|echauffer|warm ?up|avant (ma|la|une) seance/],
    reponse: 'Avant une séance d’intensité, prévois 10 à 15 min de footing très facile, puis 3 à 4 accélérations progressives de 15 à 20 s. Pour une sortie facile, 5 min de marche rapide ou de trottinement suffisent.',
  },
  {
    id: 'progression',
    titre: 'Progresser sans se blesser',
    mots: [/augment\w*|progress\w*|10 ?%|dix pour cent|monter en charge|trop vite/],
    reponse: 'Une règle souvent citée : augmenter le volume hebdomadaire d’environ 10 % au maximum d’une semaine à l’autre. Toutes les 3 ou 4 semaines, une semaine allégée aide l’organisme à absorber la charge. Le plan BENEX ATHLETIC suit cette logique et recalcule les semaines à venir selon ce que tu as réellement fait.',
  },
  {
    id: 'allure_facile',
    titre: 'Allure facile',
    mots: [/allure facile|rythme facile|trop vite|test de la parole|parler|conversation|effort percu|effort per[cç]u/],
    reponse: 'Pour une sortie facile, l’effort perçu compte plus que la montre : tu dois pouvoir parler en phrases complètes. Si tu ne peux dire qu’un ou deux mots, ralentis. C’est l’allure la plus utile pour construire ton endurance.',
  },
  {
    id: 'recuperation',
    titre: 'Récupération et sommeil',
    mots: [/recuper|repos|dormir|sommeil|fatigue|jour off|jour de repos/],
    reponse: 'La récupération se joue surtout dans le sommeil (viser 7 à 9 h), l’alimentation et les jours faciles ou de repos. Si la fatigue persiste plusieurs jours, ou si tu as mal, allège la charge et note ce que tu ressens dans le journal des ressentis.',
  },
  {
    id: 'hydratation',
    titre: 'Hydratation',
    mots: [/hydrat\w*|boire|\beau\b|soif|deshydrat\w*|boisson/],
    reponse: 'Bois régulièrement tout au long de la journée plutôt que de forcer juste avant l’effort. Une urine claire à jaune pâle est un bon repère. Pour les sorties de plus d’une heure ou par forte chaleur, des boissons contenant des glucides et du sodium peuvent aider. Évite de boire de grandes quantités d’un coup pendant l’effort.',
  },
  {
    id: 'avant_seance',
    titre: 'Manger avant de courir',
    mots: [/manger avant|avant de courir|avant ma sortie|collation|petit dejeuner|repas avant/],
    reponse: 'Un repas riche en glucides, léger et digéré 2 à 3 h avant l’effort convient bien. Une petite collation (banane, compote, pain) 30 à 60 min avant suffit pour une sortie courte. Teste tes choix à l’entraînement : évite d’essayer quelque chose de nouveau le jour de la course.',
  },
  {
    id: 'apres_seance',
    titre: 'Après l’effort',
    mots: [/apres (la|ma|une) (course|seance|sortie)|apres l'effort|recuperer apres|apres ma sortie/],
    reponse: 'Après l’effort, bois et mange dans les deux heures qui suivent : un mélange de glucides et de protéines (par exemple yogourt et fruits, ou un sandwich au poulet) aide à reconstituer tes réserves. Marcher quelques minutes et t’étirer doucement aide le retour au calme.',
  },
  {
    id: 'sortie_longue',
    titre: 'Sortie longue',
    mots: [/sortie longue|longue sortie|sortie de long|footing long/],
    reponse: 'La sortie longue se court à allure facile, toujours plus lentement que tu ne le penses. Elle augmente la durée progressivement, une fois par semaine, sans viser la performance. Si tu sens une douleur inhabituelle, raccourcis-la et prends un avis professionnel si ça persiste.',
  },
  {
    id: 'debutant',
    titre: 'Commencer la course à pied',
    mots: [/debutant|commencer a courir|jamais couru|reprendre la course|premiere fois/],
    reponse: 'Pour commencer, alterne marche et course (par exemple 1 min de course, 2 min de marche, répété 8 à 10 fois) trois fois par semaine, avec au moins un jour de repos entre les sorties. Augmente le temps de course seulement quand la séance précédente te semble facile.',
  },
  {
    id: 'affutage',
    titre: 'Affûtage avant une course',
    mots: [/affut\w*|taper|semaine de course|avant la course|jours avant/],
    reponse: 'L’affûtage réduit le volume et garde quelques accélérations courtes pour rester vif. Les 2 semaines précédentes sont allégées, et les derniers jours sont surtout des footings courts et du repos. Le calendrier BENEX ATHLETIC applique cette règle dès que tu ajoutes une course.',
  },
];

/** Entrées dont une expression correspond au texte, la plus pertinente en premier. */
export function trouverConnaissance(texte, max = 2) {
  const n = normaliser(texte);
  if (!n) return [];
  return CONNAISSANCE
    .map((e) => ({ e, score: e.mots.reduce((s, re) => s + (re.test(n) ? 1 : 0), 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((x) => x.e);
}

/** Réponse de règles, ou null si rien ne correspond. */
export function reponseConnaissance(texte) {
  const trouvees = trouverConnaissance(texte, 1);
  if (!trouvees.length) return null;
  const e = trouvees[0];
  return { id: e.id, titre: e.titre, texte: `${e.reponse} ${AVERTISSEMENT}` };
}

/** Index lisible par l'IA : titres et contenus, sans expressions. */
export const indexConnaissance = () => CONNAISSANCE.map((e) => ({ id: e.id, titre: e.titre, contenu: e.reponse }));
