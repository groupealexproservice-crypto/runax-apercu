// Sortie ouverte par un lien secret : page publique, sans connexion, réduite (résumé + tracé masqué).
// Lien expiré, retiré, ou sortie redevenue privée : la page le dit sans rien montrer.

import { api } from '../api.mjs';
import { entete, esc, icone, logo } from '../ui.mjs';
import { apercuTrace } from '../graph.mjs';
import { sport as sportDe } from '../../../shared/sports.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue({ jeton }) {
  let a;
  try { a = await api(`/api/a/${encodeURIComponent(jeton)}`); } catch (e) {
    const trop = e.statut === 429;
    return { sansNav: true, titre: 'Sortie partagée', html: `${entete('Sortie partagée')}<div class="contenu">
      <section class="bloc">${`<div class="vide">${icone(trop ? 'info' : 'lien')}<h3>${trop ? 'Trop de visites' : 'Lien indisponible'}</h3><p class="doux">${esc(trop ? 'Patiente une minute puis recharge la page.' : 'Ce lien n’existe pas, a expiré ou a été retiré par la personne qui l’a partagé.')}</p></div>`}</section>
      <a class="btn" href="#/bienvenue">Découvrir BENEX ATHLETIC</a></div>` };
  }
  const sp = sportDe(a.sport);
  const trace = a.apercu?.length ? apercuTrace(a.apercu) : '';
  const m = (l, v, u = '') => `<div class="stat"><div class="l">${l}</div><div class="v">${v}${u ? `<small>${u}</small>` : ''}</div></div>`;
  return {
    sansNav: true,
    titre: a.titre,
    html: `<div class="contenu sortie-partagee">
      <header class="tete-partage">${logo()}<span class="etiquette">Sortie partagée</span></header>
      <section class="bloc pile">
        <span class="surtitre">${esc(sp?.libelle || 'Sortie')} · ${a.jour ? esc(F.jourIso(a.jour)) : ''}</span>
        <h1 class="titre-partage">${esc(a.titre)}</h1>
        <p class="petit doux">par ${esc(a.auteur || 'un membre BENEX ATHLETIC')}</p>
        ${trace ? `<div class="apercu-partage fond-trace">${trace}</div>` : ''}
        ${a.masquee ? `<p class="tres-petit doux">${icone('verrou')} Le départ et l’arrivée sont masqués.</p>` : !a.carteVisible ? '<p class="tres-petit doux">Tracé non partagé par son auteur.</p>' : ''}
        <div class="mesures">${a.distanceM ? m('Distance', F.distance(a.distanceM).replace(/\s?km$/, ''), 'km') : ''}${m('Durée', F.duree(a.dureeMs || 0))}${a.allureSecKm && sp?.mesure !== 'vitesse' ? m('Allure', F.allure(a.allureSecKm).replace(/\s?\/km$/, ''), '/km') : ''}</div>
      </section>
      <section class="bloc pile centre"><p class="petit">Enregistre tes sorties, suis un plan adapté et retrouve le Club BENEX ATHLETIC.</p><a class="btn" href="#/bienvenue">Découvrir BENEX ATHLETIC</a></section>
      <p class="tres-petit doux centre">Lien privé : ne le republie pas sans l’accord de son auteur.</p>
    </div>`,
  };
}
