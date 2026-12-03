// Bloc « Fractions » : allure réelle de chaque étape d'une séance guidée, comparée au repère de la
// séance (validé par un coach RUNAX, sinon indicatif). Utilisé par le résumé de sortie et le détail.

import { esc } from './ui.mjs';
import * as F from '../../shared/format.mjs';
import { analyserFractions, phraseFractions, MENTION_ALLURES, DISTANCE_FIABLE_M } from '../../shared/fractions.mjs';
import { distanceCourteM } from '../../shared/seance-perso.mjs';

const M_PAR_MILLE = 1609.344;
/** Écart d'allure exprimé dans l'unité choisie (s/km ou s/mi). */
function ecartTexte(secKm, u) {
  const v = Math.round(u === 'mi' ? secKm * (M_PAR_MILLE / 1000) : secKm);
  return `${v} s/${F.uniteDistance(u)}`;
}

function celluleSituation(f, u) {
  const s = f.situation;
  if (!s) return '<td class="doux">—</td>';
  if (s.position === 'dans') return '<td><span class="tres-petit">dans le repère</span></td>';
  const e = ecartTexte(s.ecartSecKm, u);
  const lib = s.position === 'rapide' ? `${e} plus rapide que le repère` : `${e} plus lente que le repère`;
  return `<td><span class="tres-petit" aria-label="${esc(lib)}">${s.position === 'rapide' ? '−' : '+'}${esc(e)}</span></td>`;
}

/**
 * HTML du bloc, ou '' s'il n'y a pas de fractions.
 * plan : plan d'entraînement ; seance : séance suivie (repère seulement pour une séance du plan) ;
 * suspendu : recommandations d'effort suspendues (douleur signalée) : aucune comparaison.
 */
export function blocFractions(resume, { plan = null, seance = null, u = 'km', suspendu = false } = {}) {
  const duPlan = seance && (seance.source === 'plan' || seance.duPlan);
  const a = analyserFractions(resume, { plan: suspendu || !duPlan ? null : plan, seance: seance?.type ? seance : null });
  if (!a) return '';
  const lignes = a.fractions.filter((f) => ['effort', 'course'].includes(f.nature));
  if (!lignes.length) return '';
  const fAllure = (s) => F.allure(s, u);
  const phrase = phraseFractions(a, fAllure)
    || `${lignes.length} fraction${lignes.length > 1 ? 's' : ''} mesurée${lignes.length > 1 ? 's' : ''}.${['cotes', 'trail'].includes(seance?.type) ? ' En côte ou en trail, la pente rend l’allure non comparable à un repère.' : ''}`;
  const ref = a.ref
    ? `<p class="petit">${a.ref.statut === 'validee' ? `Repère ${esc(a.ref.libelle.replace(/^Validée/, 'validé'))} (coach RUNAX)` : 'Repère indicatif, non validé par un coach'} : ${F.allureValeur(a.ref.minSecKm, u)} à ${fAllure(a.ref.maxSecKm)}.</p>`
    : suspendu ? '<p class="petit doux">Recommandations d’effort suspendues : allures affichées sans comparaison.</p>'
      : '<p class="petit doux">Pas de repère d’allure pour cette séance : allures affichées sans comparaison.</p>';
  const notes = [];
  if (a.regularite) {
    notes.push(`Écart entre la fraction la plus rapide et la plus lente : ${ecartTexte(a.regularite.ecartSecKm, u)}.`);
    if (Math.abs(a.regularite.deriveSecKm) >= 5) {
      notes.push(`Dernières fractions en moyenne ${ecartTexte(Math.abs(a.regularite.deriveSecKm), u)} plus ${a.regularite.deriveSecKm > 0 ? 'lentes' : 'rapides'} que les premières.`);
    }
  }
  if (a.courtes) notes.push(`Fractions de moins de ${DISTANCE_FIABLE_M} m : allure indicative, le GPS d’un téléphone est imprécis sur d’aussi courtes distances.`);
  if (a.perdues) notes.push(`Signal GPS perdu pendant ${a.perdues > 1 ? `${a.perdues} fractions` : 'une fraction'} : distance et allure non mesurées, exclues de la moyenne.`);
  if (a.gpsPiste) notes.push('Sur piste, le GPS est souvent imprécis : les tours notés avec le bouton « Tour » sont plus fiables.');
  const tableau = lignes.length < 2 ? '' : `<div class="defile-x"><table class="tableau-suivi fractions"><thead><tr><th scope="col">Fraction</th><th scope="col">Durée</th><th scope="col">Distance</th><th scope="col">Allure <span class="doux">(min/${F.uniteDistance(u)})</span></th><th scope="col">Repère</th></tr></thead><tbody>
    ${lignes.map((f) => `<tr${f.nature === 'effort' ? '' : ' class="doux"'}><th scope="row">${esc(f.libelle || 'Étape')}${f.rep ? ` ${f.rep.n}/${f.rep.total}` : ''}${f.arretee ? ' <span class="tres-petit doux">(arrêtée)</span>' : !f.complete ? ' <span class="tres-petit doux">(écourtée)</span>' : ''}${f.signalPerdu ? ' <span class="tres-petit doux">(signal GPS perdu)</span>' : ''}</th>
      <td>${F.duree(f.dureeMs)}</td><td>${f.distanceM == null || f.signalPerdu ? '—' : esc(distanceCourteM(f.distanceM, u))}</td><td>${f.allureSecKm ? `${F.allureValeur(f.allureSecKm, u)}${f.fiable ? '' : '*'}` : '—'}</td>${celluleSituation(f, u)}</tr>`).join('')}
  </tbody></table></div>`;
  return `<section class="bloc pile" aria-labelledby="t-fractions" data-fractions>
    <h2 class="section" id="t-fractions">${a.nature === 'course' && lignes.length < 2 ? 'Allure de la séance' : 'Fractions'}</h2>
    <p><strong>${esc(phrase)}</strong></p>
    ${ref}
    ${tableau}
    ${notes.length ? `<ul class="tres-petit doux" style="margin:0 0 0 16px">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    ${a.courtes && tableau ? '<p class="tres-petit doux">* Fraction trop courte pour une allure fiable.</p>' : ''}
    <p class="tres-petit doux">${esc(MENTION_ALLURES)}</p>
  </section>`;
}
