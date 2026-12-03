// Points d'attention du coach (lot 12), affichés sur le tableau de bord et la fiche d'un athlète.
// Calculés par le serveur seulement à partir de ce que l'athlète partage ; jamais un diagnostic.

import { esc } from './ui.mjs';
import { MENTION_ATTENTION } from '../../shared/attention-coach.mjs';

/** Liste des points d'un dossier. `d` : entrée de /api/coach/dossiers. */
export function blocAttention(d, { titre = true } = {}) {
  if (!d.suiviPartage) return '<p class="tres-petit doux" data-attention="non-partage">Suivi non partagé : pas de points d’attention (l’athlète peut l’activer dans « Mon suivi »).</p>';
  const l = d.attention || [];
  if (!l.length) return `<p class="petit" data-attention="rien"><span class="etiquette ok">Rien à signaler</span> <span class="tres-petit doux">sur ce que l’athlète partage${d.formePartagee ? ', points de forme compris' : ''}.</span></p>`;
  return `<div class="pile attention" data-attention="points">${titre ? '<p class="tres-petit doux"><strong>Points d’attention</strong></p>' : ''}
    <ul class="attention-liste">${l.map((p) => `<li class="${p.niveau}"><span class="etiquette ${p.niveau === 'alerte' ? 'alerte' : 'info'}">${p.niveau === 'alerte' ? 'À regarder' : 'Info'}</span> <span class="petit">${esc(p.texte)}</span></li>`).join('')}</ul>
    <p class="tres-petit doux">${esc(MENTION_ATTENTION)}${d.formePartagee ? '' : ' Points de forme non partagés.'}</p></div>`;
}

/** Résumé en tête du tableau de bord. */
export function resumeAttention(dossiers) {
  const a = dossiers.filter((d) => (d.attention || []).some((p) => p.niveau === 'alerte')).length;
  const partages = dossiers.filter((d) => d.suiviPartage).length;
  if (!dossiers.length) return '';
  return `<p class="petit" data-resume-attention>${a ? `<strong>${a} athlète${a > 1 ? 's' : ''} à regarder</strong>` : 'Aucun athlète à regarder'} · suivi partagé par ${partages} sur ${dossiers.length}.</p>`;
}
