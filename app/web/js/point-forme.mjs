// Point de forme avant une séance du plan (lot 11) : quatre questions auto-déclarées, une suggestion
// calculée par règles (garder, version courte, repos, pas de course en cas de douleur), et le choix
// final de l'athlète. Jamais un diagnostic ; rien n'est gardé sans le journal des ressentis activé.

import { api } from './api.mjs';
import { esc, toast, confirmer } from './ui.mjs';
import { etat, chargerPlan } from './etat.mjs';
import * as F from '../../shared/format.mjs';
import { QUESTIONS_FORME, MENTION_FORME, LIBELLES_ACTION, resumeFormes, phraseFormes } from '../../shared/point-forme.mjs';

const CLASSES = { vert: 'ok', orange: 'alerte', rouge: 'erreur' };
const libelleChoix = (q, id) => QUESTIONS_FORME.find((x) => x.id === q)?.choix.find((c) => c.id === id)?.libelle || id;

/** Points de forme de la personne connectée (null si indisponible). */
export async function chargerPointsForme() {
  try { return await api('/api/plan/points-forme'); } catch { return null; }
}

function formulaire(point) {
  return `<form class="pile" data-form-forme>
    ${QUESTIONS_FORME.map((q) => `<fieldset class="question-forme"><legend class="petit"><strong>${esc(q.libelle)}</strong></legend>
      <div class="${q.id === 'douleur' ? 'pile' : 'puces'}">${q.choix.map((c) => q.id === 'douleur'
        ? `<label class="option"><input type="radio" name="${q.id}" value="${c.id}" required ${point?.[q.id] === c.id ? 'checked' : ''}><span class="t">${esc(c.libelle)}</span></label>`
        : `<label class="puce"><input type="radio" name="${q.id}" value="${c.id}" required ${point?.[q.id] === c.id ? 'checked' : ''}>${esc(c.libelle)}</label>`).join('')}</div></fieldset>`).join('')}
    <button class="btn" type="submit">Voir la suggestion</button></form>`;
}

function suggestionHtml(sug, { point, enregistre, consentement }) {
  const boutons = {
    prevue: '<button class="btn" data-forme="demarrer">Démarrer la séance prévue</button>',
    raccourcir: '<button class="btn" data-forme="raccourcir">Passer à la version courte</button><button class="btn contour" data-forme="garder">Garder la séance prévue</button>',
    repos: '<button class="btn" data-forme="repos">Repos à la place</button><button class="btn contour" data-forme="raccourcir">Plutôt la version courte</button><button class="btn contour" data-forme="garder">Garder la séance prévue</button>',
    douleur: '<button class="btn" data-forme="repos">Repos à la place</button><a class="btn contour" href="#/recuperation">Noter dans le journal des ressentis</a>',
  }[sug.action];
  return `<div class="pile suggestion-forme" data-suggestion aria-live="polite">
    <div class="message ${CLASSES[sug.niveau] || 'info'}"><p><strong>${esc(sug.titre)}</strong></p><p class="petit">${esc(sug.texte)}</p>
      ${sug.raisons.length ? `<p class="tres-petit">D’après tes réponses : ${esc(sug.raisons.join(', '))}.</p>` : ''}</div>
    ${point?.choix ? `<p class="petit"><span class="etiquette info">Ton choix : ${esc(LIBELLES_ACTION[point.choix])}</span></p>` : ''}
    <div class="boutons">${boutons}</div>
    <p class="tres-petit doux">${esc(MENTION_FORME)} ${enregistre ? 'Réponses gardées dans ton suivi, visibles par toi seul·e sauf si tu choisis de les montrer à ton coach.' : consentement ? '' : 'Réponses non gardées : active le journal des ressentis (Récupération) pour les retrouver dans « Mon suivi ».'}</p></div>`;
}

/**
 * Bloc de la fiche de séance, pour une séance du jour encore à faire.
 * `donnees` : réponse de /api/plan/points-forme (ou null).
 */
export function blocPointForme(s, donnees) {
  const point = donnees?.points?.find((p) => p.seanceId === s.id && p.jour === s.date) || null;
  return `<section class="bloc pile" aria-labelledby="t-forme" data-point-forme>
    <div class="bloc-titre"><h2 id="t-forme">Point de forme avant de partir</h2></div>
    <p class="petit doux">Quatre questions, quelques secondes : RUNAX te suggère de garder la séance, de la raccourcir ou de la remplacer par du repos. C’est une auto-évaluation, pas un avis médical.</p>
    ${point ? `<p class="petit">Point de forme fait à ${esc(F.heure(point.majLe))} : nuit ${esc(libelleChoix('sommeil', point.sommeil).toLowerCase())}, énergie ${esc(libelleChoix('energie', point.energie).toLowerCase())}, jambes ${esc(libelleChoix('jambes', point.jambes).toLowerCase())}.${point.choix ? ` Ton choix : ${esc(LIBELLES_ACTION[point.choix].toLowerCase())}.` : ''}</p>` : ''}
    <details class="forme-details" ${point ? '' : 'open'}><summary class="petit">${point ? 'Refaire mon point de forme' : 'Répondre aux questions'}</summary>${formulaire(point)}</details>
    <div data-zone-suggestion></div></section>`;
}

/** Branche le formulaire et les choix. `apres(action)` : 'repos' (séance retirée) ou 'raccourcir'. */
export function brancherPointForme(r, s, plan, { demarrer }) {
  const zone = r.querySelector('[data-point-forme]');
  if (!zone) return;
  let courant = null;
  zone.querySelector('[data-form-forme]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const b = e.target.querySelector('[type=submit]');
    b.disabled = true;
    try {
      courant = await api('/api/plan/point-forme', { methode: 'POST', corps: { seanceId: s.id, reponses: f } });
      if (courant.effortSuspendu && !etat.moi.profil?.effortSuspendu) etat.moi.profil = { ...etat.moi.profil, effortSuspendu: { depuis: Date.now() } };
      zone.querySelector('[data-zone-suggestion]').innerHTML = suggestionHtml(courant.suggestion, { point: courant.point, enregistre: courant.enregistre, consentement: !!etat.moi.profil?.consentementSante });
      zone.querySelector('details')?.removeAttribute('open');
      zone.querySelector('[data-suggestion]').scrollIntoView({ block: 'nearest' });
    } catch (err) { toast(err.message, 'erreur'); } finally { b.disabled = false; }
  });
  zone.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-forme]');
    if (!b || !courant) return;
    const action = b.dataset.forme;
    const noter = (choix) => (courant.point ? api(`/api/plan/points-forme/${courant.point.id}`, { methode: 'PATCH', corps: { choix } }).catch(() => null) : null);
    if (action === 'demarrer' || action === 'garder') {
      await noter('prevue');
      if (action === 'demarrer') demarrer();
      else { toast('Séance prévue gardée.'); b.closest('.boutons').innerHTML = '<span class="etiquette info">Ton choix : Séance prévue</span>'; }
      return;
    }
    const repos = action === 'repos';
    if (!(await confirmer(repos ? 'Repos à la place ?' : 'Passer à la version courte ?', repos ? 'La séance est retirée de ce jour, sans être reportée ailleurs. Tu peux annuler cet ajustement depuis l’historique des versions.' : 'Même séance, environ un tiers plus courte. Tu peux annuler cet ajustement depuis l’historique des versions.', { oui: repos ? 'Prendre du repos' : 'Version courte' }))) return;
    b.disabled = true;
    try {
      const raison = courant.suggestion.action === 'douleur' ? 'douleur' : 'fatigue';
      await api(`/api/plan/seances/${encodeURIComponent(s.id)}/ajuster`, { methode: 'POST', corps: { action, raison, versionAttendue: plan.version, cle: `forme-${s.id}-${plan.version}-${action}` } });
      await noter(action);
      await chargerPlan({ forcer: true });
      toast(repos ? 'Repos noté. Bonne récupération.' : 'Version courte prévue.');
      if (repos) location.hash = '#/entrainement';
      else window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (err) { toast(err.message, 'erreur'); b.disabled = false; }
  });
}

const PUCES = (p) => [
  p.sommeil === 'mal' && 'Nuit courte',
  p.energie === 'basse' && 'Énergie basse',
  p.jambes === 'lourdes' && 'Jambes lourdes',
  p.douleur === 'gene' && 'Gêne légère',
  p.douleur === 'douleur' && 'Douleur',
].filter(Boolean);

/** Bloc de synthèse (Mon suivi, fiche du coach) : 14 derniers jours. */
export function blocFormes(points, { vous = true, depuis, partage = '' } = {}) {
  const l = (points || []).filter((p) => !depuis || p.jour >= depuis);
  const res = resumeFormes(l);
  return `<section class="bloc pile" aria-labelledby="t-forme-suivi"><div class="bloc-titre"><h2 id="t-forme-suivi">${vous ? 'Tes points de forme' : 'Points de forme partagés'}</h2></div>
    <p class="petit">${esc(phraseFormes(res, { vous }))}</p>
    ${l.length ? `<ul class="liste">${l.slice(0, 7).map((p) => {
      const signaux = PUCES(p);
      return `<li class="element"><span class="flex1">${esc(F.jourIso(p.jour))} · ${esc(p.libelle || p.type || 'Séance')}<br>
        <span class="tres-petit doux">${signaux.length ? esc(signaux.join(' · ')) : 'Aucun signal de fatigue'}</span></span>
        <span class="pile" style="justify-items:end;gap:4px"><span class="etiquette ${p.action === 'prevue' ? 'ok' : p.action === 'raccourcir' ? 'alerte' : 'erreur'}">${esc(LIBELLES_ACTION[p.action])}</span>
        ${p.choix ? `<span class="tres-petit doux">${vous ? 'Ton choix' : 'Choix'} : ${esc(LIBELLES_ACTION[p.choix].toLowerCase())}</span>` : ''}</span></li>`;
    }).join('')}</ul>` : ''}
    ${partage}
    <p class="tres-petit doux">14 derniers jours. Réponses auto-déclarées avant la séance (nuit, énergie, jambes, douleur) : ce n’est pas une mesure ni un diagnostic.</p></section>`;
}
