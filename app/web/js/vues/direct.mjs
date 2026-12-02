// Page des proches pour suivre une sortie en direct : sans compte, lien temporaire.
// Montre l'état, la durée, la distance, la dernière mise à jour et une position approximative
// (ou précise si l'athlète l'a choisi). Plus rien après l'arrêt ou l'expiration.

import { api } from '../api.mjs';
import { entete, esc, erreurBloc } from '../ui.mjs';
import { creerCarte } from '../carte.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue({ jeton }) {
  const lire = () => api(`/api/direct/public/${encodeURIComponent(jeton)}`);
  let d;
  try { d = await lire(); } catch (e) { return { sansNav: true, html: `${entete('Suivi en direct')}<div class="contenu">${erreurBloc(e, false)}</div>` }; }
  let carte = null, minuteur = null;
  const texte = () => {
    const age = d.majLe ? Math.round((Date.now() - d.majLe) / 60000) : null;
    if (d.statut === 'termine') return '<p class="message info">Sortie terminée : le partage est arrêté.</p>';
    if (d.statut === 'expire') return '<p class="message info">Le lien a expiré.</p>';
    return `<div class="puces"><span class="etiquette ${d.etat === 'pause' ? 'alerte' : 'ok'}">${d.etat === 'pause' ? 'En pause' : 'En cours'}</span>${d.position?.approximative ? '<span class="etiquette info">Position approximative (≈ 1 km)</span>' : d.position ? '<span class="etiquette">Position précise</span>' : ''}</div>
      <div class="mesures"><div class="stat"><div class="l">Temps</div><div class="v">${d.dureeMs ? F.duree(d.dureeMs) : '—'}</div></div><div class="stat"><div class="l">Distance</div><div class="v">${d.distanceM != null ? F.distance(d.distanceM) : '—'}</div></div></div>
      <p class="petit ${age != null && age >= 3 ? 'message alerte' : 'doux'}">${age == null ? 'Pas encore de position reçue.' : age < 1 ? 'Mise à jour il y a moins d’une minute.' : `Dernier contact il y a ${age} min${age >= 3 ? ' : le réseau a peut-être coupé.' : '.'}`}</p>
      <p class="tres-petit doux">Lien valable jusqu’à ${F.heure(d.expireLe)}.</p>`;
  };
  return {
    sansNav: true,
    html: `${entete('Suivi en direct')}<div class="contenu pile"><h3>${esc(d.nom)}</h3><div data-etat>${texte()}</div><div data-carte class="carte haute" ${d.position ? '' : 'hidden'}></div></div>`,
    apres(r) {
      const dessiner = () => {
        r.querySelector('[data-etat]').innerHTML = texte();
        const z = r.querySelector('[data-carte]');
        z.hidden = !d.position;
        if (!d.position) return;
        if (!carte) carte = creerCarte(z, { boutons: false });
        carte.position(d.position.lat, d.position.lon, d.position.approximative ? d.position.rayonM : d.position.acc);
      };
      dessiner();
      minuteur = setInterval(async () => {
        if (!r.isConnected) { clearInterval(minuteur); carte?.detruire(); return; }
        try { d = await lire(); dessiner(); } catch { /* garde le dernier état connu */ }
        if (d.statut !== 'en_cours') clearInterval(minuteur);
      }, 30000);
    },
  };
}
