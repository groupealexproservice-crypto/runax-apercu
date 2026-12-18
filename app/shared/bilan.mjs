// Bilan de la semaine en cours : séances prévues, réalisées, manquées, à venir.
// Calculé avec les mêmes statuts que le calendrier (statutSeance) : aucune estimation.
// Règle BENEX ATHLETIC : une séance manquée n'est jamais compensée par une séance ajoutée.

import { toutesSeances, statutSeance } from './plan.mjs';
import { ajouterJours, jourSemaine } from './dates.mjs';

/** Lundi de la semaine qui contient la date ISO. */
export function lundiDe(iso) {
  const js = jourSemaine(iso); // 0 = lundi
  return ajouterJours(iso, -js);
}

export function bilanSemaine(plan, activites, aujourdhui) {
  const debut = lundiDe(aujourdhui);
  const fin = ajouterJours(debut, 6);
  const seances = toutesSeances(plan).filter((s) => s.date >= debut && s.date <= fin);
  const compte = { prevues: 0, realisees: 0, manquees: 0, aVenir: 0 };
  for (const s of seances) {
    const { statut } = statutSeance(s, activites, aujourdhui);
    if (statut === 'retiree') continue;
    compte.prevues++;
    if (statut === 'realisee') compte.realisees++;
    else if (statut === 'manquee') compte.manquees++;
    else compte.aVenir++;
  }
  return { debut, fin, ...compte };
}

/** Phrase de bilan : factuelle, avec la règle de non-compensation si une séance a été manquée. */
export function texteBilan(b) {
  if (!b.prevues) return 'Aucune séance prévue cette semaine.';
  const morceaux = [`Cette semaine : ${b.realisees} séance${b.realisees > 1 ? 's' : ''} réalisée${b.realisees > 1 ? 's' : ''} sur ${b.prevues} prévue${b.prevues > 1 ? 's' : ''}.`];
  if (b.aVenir) morceaux.push(`${b.aVenir} à venir.`);
  if (b.manquees) morceaux.push(`${b.manquees} manquée${b.manquees > 1 ? 's' : ''} : on ne la rattrape pas en ajoutant une séance. Le plan reste tel quel, et tu peux déplacer ou alléger une séance dans « Ta semaine ».`);
  else if (b.realisees === b.prevues) morceaux.push('Semaine complète : bien joué, garde le même rythme sans en ajouter.');
  return morceaux.join(' ');
}
