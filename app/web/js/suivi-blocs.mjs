// Blocs d'affichage du suivi du plan, communs à l'athlète (« Mon suivi ») et à son coach
// (quand l'athlète a choisi de partager son suivi).

import { esc } from './ui.mjs';
import * as F from '../../shared/format.mjs';
import { messageAllures, MENTION_ALLURES } from '../../shared/fractions.mjs';

const CONSTATS = {
  conforme: ['Dans la cible', 'ok'],
  'plus-dur': ['Plus dur que visé', 'alerte'],
  'plus-facile': ['Plus facile que visé', 'info'],
};
export const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pluriel = (n, mot, p = `${mot}s`) => `${n} ${n > 1 ? p : mot}`;
const virgule = (n) => String(n).replace('.', ',');
const jourMois = (iso) => F.jourIso(iso).replace(/^\S+ /, '');

export function blocAssiduite(a, { titre = 'Assiduité' } = {}) {
  if (!a?.semaines?.length) return '';
  if (!a.prevues) {
    return `<section class="bloc pile" aria-labelledby="t-assiduite"><div class="bloc-titre"><h2 id="t-assiduite">${esc(titre)}</h2></div>
      <p class="petit doux">Aucune séance passée pour l’instant : ce suivi se remplit semaine après semaine, avec tes sorties enregistrées.</p></section>`;
  }
  const pct = a.assiduite == null ? null : Math.round(a.assiduite * 100);
  return `<section class="bloc pile" aria-labelledby="t-assiduite"><div class="bloc-titre"><h2 id="t-assiduite">${esc(titre)}</h2></div>
    <p class="petit">${a.prevues ? `<strong>${pluriel(a.faites, 'séance faite', 'séances faites')} sur ${a.prevues}</strong> ces 6 dernières semaines (${pct} %).` : 'Aucune séance passée sur cette période.'}</p>
    <ul class="liste">${a.semaines.map((w) => `<li class="element semaine-suivi"><span class="flex1">${w.enCours ? 'Cette semaine, jusqu’à hier' : `Semaine du ${jourMois(w.debut)}`}<br>
      <span class="tres-petit doux">${w.prevues ? `${w.minutesFaites} min faites · ${w.minutesPrevues} min prévues` : 'Rien de prévu'}</span></span>
      <span class="jauge-suivi" aria-hidden="true"><i style="width:${w.prevues ? Math.round((w.faites / w.prevues) * 100) : 0}%"></i></span>
      <strong aria-label="${w.faites} faites sur ${w.prevues}">${w.faites}/${w.prevues}</strong></li>`).join('')}</ul></section>`;
}

export function blocRessenti(liste, effortsNotes, { vous = true } = {}) {
  const corps = liste.length
    ? `<ul class="liste">${liste.map((g) => {
      const [l, c] = CONSTATS[g.constat];
      return `<li class="ressenti-type"><div class="element"><span class="flex1"><strong>${esc(g.libelle)}</strong><br>
        <span class="tres-petit doux">${pluriel(g.notees, 'séance notée', 'séances notées')} · visé ${g.vise[0]} à ${g.vise[1]}/10</span></span>
        <span class="etiquette ${c}">${l}</span><strong>${virgule(g.moyenne)}/10</strong></div>
        ${g.notees < 2 ? '<p class="petit doux">Une seule séance notée : à confirmer avec les prochaines.</p>' : vous && g.constat !== 'conforme' ? `<p class="petit doux">${esc(g.message)}</p>` : ''}</li>`;
    }).join('')}</ul>`
    : `<p class="petit doux">${vous ? 'Note l’effort ressenti de tes sorties (sur le résumé ou depuis la sortie, « Gérer ») : RUNAX le compare à l’effort visé de chaque séance.' : 'Aucune séance du plan notée ces 6 dernières semaines.'}</p>`;
  return `<section class="bloc pile" aria-labelledby="t-ressenti"><div class="bloc-titre"><h2 id="t-ressenti">Ressenti et effort visé</h2></div>
    ${corps}
    <p class="tres-petit doux">${effortsNotes ? `${pluriel(effortsNotes, 'sortie notée', 'sorties notées')} sur 6 semaines. ` : ''}Effort ressenti de la séance entière, de 1 à 10 : une auto-évaluation, pas une mesure.</p></section>`;
}

export function blocJours(jours, { vous = true } = {}) {
  const lignes = jours.parJour.map((j) => `<tr${j.prevu ? ' class="prevu"' : ''}><th scope="row">${maj(j.nom)}${j.prevu ? ' <span class="etiquette info">Prévu</span>' : ''}</th>
    <td>${j.prevu ? j.faitesLeJour : '—'}</td><td>${j.prevu ? j.faitesAutreJour + j.manquees : '—'}</td><td>${j.sortiesLibres + j.deplacees}</td></tr>`).join('');
  return `<section class="bloc pile" aria-labelledby="t-jours"><div class="bloc-titre"><h2 id="t-jours">${vous ? 'Tes jours' : 'Ses jours'}</h2></div>
    <div class="defile-x"><table class="tableau-suivi" aria-describedby="d-jours"><thead><tr><th scope="col">Jour</th><th scope="col">Faites ce jour</th><th scope="col">Manquées ou déplacées</th><th scope="col">Autres sorties</th></tr></thead>
    <tbody>${lignes}</tbody></table></div>
    <p class="tres-petit doux" id="d-jours">6 dernières semaines. Autres sorties : sorties hors plan, et séances faites ce jour-là au lieu du jour prévu.</p></section>`;
}

const CONSTATS_ALLURE = {
  dans: ['Dans le repère', 'ok'], 'plus-rapide': ['Plus rapide', 'info'], 'plus-lent': ['Plus lent', 'alerte'],
  variable: ['Variable', 'info'], peu: ['À confirmer', 'info'],
};
const M_PAR_MILLE = 1609.344;
const ecartUnite = (secKm, u) => `${Math.round(Math.abs(u === 'mi' ? secKm * (M_PAR_MILLE / 1000) : secKm))} s/${F.uniteDistance(u)}`;

/**
 * Allures réellement courues, par type de séance, comparées aux repères du plan.
 * vous : écran de l'athlète (messages d'information) ; sinon vue du coach (constats seuls).
 */
export function blocAllures(liste, { u = 'km', vous = true, coachNom = 'ton coach', suspendu = false } = {}) {
  const fAllure = (x) => F.allure(x, u);
  const corps = liste?.length
    ? `<ul class="liste">${liste.map((g) => {
      const [l, c] = CONSTATS_ALLURE[g.constat];
      const moy = g.ecartMoyenSecKm === 0 ? 'en moyenne dans le repère' : `en moyenne ${ecartUnite(g.ecartMoyenSecKm, u)} ${g.ecartMoyenSecKm < 0 ? 'plus rapide' : 'plus lent'}`;
      const msg = vous && !suspendu ? messageAllures(g, {
        fAllure,
        fPlage: (a, b) => `${F.allureValeur(a, u)} à ${fAllure(b)}`,
        fEcart: (x) => ecartUnite(x, u),
        coach: coachNom,
      }) : null;
      return `<li class="ressenti-type"><div class="element"><span class="flex1"><strong>${esc(g.libelle)}</strong><br>
        <span class="tres-petit doux">${pluriel(g.n, 'séance mesurée', 'séances mesurées')} · repère ${g.ref.statut === 'validee' ? 'validé par le coach' : 'indicatif'} ${F.allureValeur(g.ref.minSecKm, u)} à ${fAllure(g.ref.maxSecKm)}</span></span>
        <span class="etiquette ${c}">${l}</span></div>
        <p class="tres-petit doux">${g.dans} dans le repère · ${g.rapide} plus rapide${g.rapide > 1 ? 's' : ''} · ${g.lent} plus lente${g.lent > 1 ? 's' : ''} · ${moy}.</p>
        ${g.constat === 'peu' ? '<p class="petit doux">Moins de 3 séances mesurées : à confirmer avec les prochaines.</p>' : msg ? `<p class="petit">${esc(msg)}</p>` : ''}</li>`;
    }).join('')}</ul>`
    : `<p class="petit doux">${vous ? 'Pas encore de séance du plan mesurée par GPS ces 6 dernières semaines. Les séances de qualité comptent quand elles sont suivies en séance guidée : chaque fraction est alors mesurée.' : 'Aucune séance du plan mesurée par GPS ces 6 dernières semaines.'}</p>`;
  return `<section class="bloc pile" aria-labelledby="t-allures"><div class="bloc-titre"><h2 id="t-allures">Allures et repères</h2></div>
    ${corps}
    <p class="tres-petit doux">6 dernières semaines, comparées aux repères actuels du plan. Séances faciles, longues et de récupération : allure de la partie courue ; tempo et intervalles : moyenne des fractions d’effort. Côtes, trail et piste ne sont pas comptés (pente, GPS imprécis sur piste). ${esc(MENTION_ALLURES)}</p></section>`;
}

/** Comparaison des zones d'allure (avant → après) pour l'aperçu d'une mise à jour des repères. */
export function tableauZones(ancienne, nouvelle, u) {
  const avant = new Map((ancienne?.zones || []).map((z) => [z.id, z]));
  const plage = (z) => `${F.allureValeur(z.minSecKm, u)}–${F.allureValeur(z.maxSecKm, u)}`;
  const unite = `min/${F.uniteDistance(u)}`;
  return `<table class="tableau-suivi zones"><thead><tr><th scope="col">Zone</th><th scope="col">Avant <span class="doux">(${unite})</span></th><th scope="col">Après <span class="doux">(${unite})</span></th></tr></thead><tbody>
    ${nouvelle.zones.map((z) => {
      const a = avant.get(z.id);
      return `<tr><th scope="row">${esc(z.libelle)}</th><td>${a ? plage(a) : '—'}</td><td><strong>${plage(z)}</strong></td></tr>`;
    }).join('')}</tbody></table>`;
}
