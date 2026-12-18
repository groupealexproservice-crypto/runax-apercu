// Conseil personnalisé : une recommandation par règles explicites, à partir du plan réel de l'athlète
// (niveau, phase en cours, bilan de la semaine, recommandations d'effort suspendues).
// Chaque conseil renvoie à un repère de la base de connaissance quand il en existe un.
// Ce n'est pas un avis médical, et ce n'est pas le coaching humain BENEX ATHLETIC.

import { CONNAISSANCE } from './connaissance.mjs';

const repere = (id) => CONNAISSANCE.find((e) => e.id === id) || null;

/** Choisit le conseil le plus utile, dans cet ordre de priorité. */
export function conseilPersonnalise({ niveau = null, phase = null, bilan = null, effortSuspendu = false } = {}) {
  if (effortSuspendu) {
    return { id: 'sante', titre: 'Priorité à la récupération', texte: 'Tes recommandations d’effort sont suspendues : privilégie du très facile ou du repos, et consulte un professionnel de santé si la douleur persiste.', repere: repere('recuperation')?.id || null };
  }
  if (bilan?.manquees > 0) {
    return { id: 'regularite', titre: 'Régularité avant tout', texte: 'Une séance manquée ne se rattrape pas en en ajoutant une. Reprends avec la séance suivante, sans rien ajouter pour compenser.', repere: null };
  }
  if (phase === 'affutage') {
    return { id: 'affutage', titre: 'Arriver frais', texte: 'Tu es en affûtage : moins de volume et de la fraîcheur, pas de nouveauté le jour de la course.', repere: repere('affutage')?.id || null };
  }
  if (niveau === 'debutant') {
    return { id: 'debutant', titre: 'Construire doucement', texte: 'Pour toi, la progression se mesure en régularité : une sortie facile que tu termines en parlant en phrases vaut mieux qu’une sortie trop rapide.', repere: repere('allure_facile')?.id || null };
  }
  if (phase === 'developpement' || phase === 'specifique') {
    return { id: 'intensite', titre: 'Avant une séance intense', texte: 'Ta phase demande de l’intensité : prends le temps de t’échauffer et garde les récupérations entières.', repere: repere('echauffement')?.id || null };
  }
  return { id: 'fondation', titre: 'Le plus important maintenant', texte: 'Dors bien, mange et bois régulièrement : c’est ce qui permet au volume de s’installer.', repere: repere('recuperation')?.id || null };
}

/** Phase de la semaine en cours, d'après le plan (la semaine qui contient la prochaine séance). */
export function phaseEnCours(plan, aujourdhui) {
  const sem = plan?.semaines?.find((w) => w.seances.some((s) => s.date >= aujourdhui)) || plan?.semaines?.at(-1);
  return sem?.phase || null;
}

/** Texte complet : conseil, puis le repère de référence s'il existe. */
export function texteConseil(c) {
  const r = c.repere ? repere(c.repere) : null;
  return r ? `${c.titre} : ${c.texte} Repère : ${r.reponse}` : `${c.titre} : ${c.texte}`;
}
