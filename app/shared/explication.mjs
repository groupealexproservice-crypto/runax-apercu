// Explications du plan pour l'assistant (mode règles) : pourquoi une séance, à quoi sert une phase,
// où en est l'athlète. Tout vient du plan réellement calculé par le moteur ; rien n'est inventé.
// Le ton reste factuel : ces explications décrivent le plan, elles ne remplacent pas un coach.

import { PHASES, SEANCES_CLES } from './bibliotheque.mjs';
import { objectif, toutesSeances } from './plan.mjs';
import { typeSeance } from './seances.mjs';

/** La question demande une explication plutôt qu'une information brute. */
export const demandeExplication = (n) => /pourquoi|explique|c.est quoi|a quoi (sert|ca sert)|raison|comment (ca|cela) marche|phase/.test(n);

const semaineDe = (plan, date) => plan.semaines.find((w) => w.seances.some((s) => s.date === date)) || null;

/** Pourquoi une séance : phase, but de la semaine, but de la séance. */
export function expliquerSeance(plan, s) {
  const semaine = semaineDe(plan, s.date);
  const phase = PHASES[s.phase || semaine?.phase];
  const cle = s.cle ? SEANCES_CLES[s.cle] : null;
  const t = typeSeance(s.type) || {};
  const morceaux = [];
  morceaux.push(`${s.libelle || t.libelle} est prévue le ${s.date}.`);
  if (cle?.but) morceaux.push(`But de la séance : ${cle.but.charAt(0).toLowerCase()}${cle.but.slice(1)}`);
  else if (t.conseil) morceaux.push(t.conseil);
  if (phase) morceaux.push(`Elle s’inscrit dans la phase « ${phase.libelle} » : ${phase.resume.charAt(0).toLowerCase()}${phase.resume.slice(1)}`);
  if (semaine?.but) morceaux.push(`But de la semaine : ${semaine.but.toLowerCase()}.`);
  return morceaux.join(' ');
}

/** Où en est l'athlète dans le plan : objectif, phase de la semaine en cours. */
export function expliquerPlan(plan, aujourdhui) {
  const obj = objectif(plan.objectif);
  const sem = plan.semaines.find((w) => w.seances.some((s) => s.date >= aujourdhui)) || plan.semaines.at(-1);
  const phase = sem && PHASES[sem.phase];
  const morceaux = [];
  if (obj) morceaux.push(`Ton objectif : ${obj.libelle.toLowerCase()}. ${obj.resume}`);
  if (phase) morceaux.push(`Tu es dans la phase « ${phase.libelle} » : ${phase.resume.charAt(0).toLowerCase()}${phase.resume.slice(1)}`);
  if (sem?.but) morceaux.push(`Cette semaine : ${sem.but.toLowerCase()}.`);
  const prochaine = toutesSeances(plan).find((s) => s.date >= aujourdhui);
  if (prochaine) morceaux.push(`Ta prochaine séance est ${prochaine.libelle || typeSeance(prochaine.type)?.libelle || "séance"}, le ${prochaine.date}.`);
  return morceaux.join(' ');
}
