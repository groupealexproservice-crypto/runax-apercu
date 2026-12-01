// Détail d'une sortie de groupe ou d'un événement, avec inscription.

import { api, urlApi } from '../api.mjs';
import { etat } from '../etat.mjs';
import { entete, icone, esc, toast, erreurBloc, confirmer } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue({ id }) {
  let e;
  try { e = await api(`/api/evenements/${id}`); } catch (err) { return { html: `${entete('Événement', { retour: '#/club/evenements' })}<div class="contenu">${erreurBloc(err)}</div>` }; }
  const passe = e.debut < Date.now();
  const plein = e.places && e.inscrits >= e.places && e.monStatut !== 'inscrit';
  const reserve = e.reserveClub && etat.moi.club !== 'membre';
  return {
    html: `${entete(e.type === 'sortie' ? 'Sortie de groupe' : 'Événement', { retour: '#/club/evenements' })}<div class="contenu">
      ${e.photo ? `<img src="${urlApi(`/api/evenements/${e.id}/photo`)}" alt="Photo de l’événement" style="border-radius:16px;width:100%;aspect-ratio:16/9;object-fit:cover">` : ''}
      <section class="heros"><h3 style="font-size:24px">${esc(e.titre)}</h3>
        ${e.annule ? '<p class="message erreur">Cet événement est annulé.</p>' : ''}
        <p>${icone('evenement')} ${F.dateLongue(e.debut)} à ${F.heure(e.debut)}</p>
        <p>${icone('carte')} ${esc(e.lieu)}</p>
        <div class="puces">${e.distanceKm ? `<span class="etiquette">${F.distance(e.distanceKm * 1000)}</span>` : ''}${e.niveau ? `<span class="etiquette">${esc(e.niveau)}</span>` : ''}${e.reserveClub ? '<span class="etiquette info">Membres du Club</span>' : ''}</div>
        <p class="doux petit">${e.inscrits} inscrit${e.inscrits > 1 ? 's' : ''}${e.places ? ` sur ${e.places} places` : ''} · ${e.interesses} intéressé${e.interesses > 1 ? 's' : ''}</p></section>
      ${e.description ? `<p>${esc(e.description)}</p>` : ''}
      ${e.annule || passe ? '' : e.monStatut === 'inscrit' ? '<p class="message ok">Tu es inscrit.</p><button class="btn contour" data-action="desinscrire">Me désinscrire</button>'
        : `${reserve ? '<p class="message alerte petit">Inscription réservée aux membres du Club RUNAX. <a href="#/club/club">Demander à rejoindre</a></p>' : plein ? '<p class="message alerte petit">Plus de place disponible.</p>' : '<button class="btn" data-action="inscrire">M’inscrire</button>'}
           ${e.monStatut === 'interesse' ? '<button class="btn contour" data-action="desinscrire">Je ne suis plus intéressé</button>' : '<button class="btn secondaire" data-action="interesse">Ça m’intéresse</button>'}`}
      ${e.participants ? `<section class="bloc"><h2 class="section">Participants (visible par l’équipe)</h2><ul class="liste">${e.participants.map((p) => `<li class="ligne espace" style="padding:8px 0"><span>${esc(p.nom)}</span><span class="doux petit">${p.statut === 'inscrit' ? 'Inscrit' : 'Intéressé'}</span></li>`).join('') || '<li class="doux petit">Personne pour l’instant.</li>'}</ul>
        ${!e.annule ? '<button class="btn danger" data-action="annuler">Annuler cet événement</button>' : ''}</section>` : ''}
    </div>`,
    apres(r) {
      r.addEventListener('click', async (ev) => {
        const b = ev.target.closest('[data-action]');
        if (!b) return;
        try {
          const a = b.dataset.action;
          if (a === 'inscrire' || a === 'interesse') await api(`/api/evenements/${id}/inscription`, { methode: 'POST', corps: { statut: a === 'inscrire' ? 'inscrit' : 'interesse' } });
          if (a === 'desinscrire') await api(`/api/evenements/${id}/inscription`, { methode: 'DELETE' });
          if (a === 'annuler') {
            if (!(await confirmer('Annuler l’événement ?', 'Les inscrits seront prévenus dans l’application.', { oui: 'Annuler l’événement', danger: true }))) return;
            await api(`/api/evenements/${id}`, { methode: 'PATCH', corps: { annule: true } });
          }
          toast('C’est noté.');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
