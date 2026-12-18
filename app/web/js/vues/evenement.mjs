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
  // « Ajouter à mon plan » : même aperçu que « Ajouter une compétition », en sortie de club.
  const d = new Date(e.debut);
  const dateLocale = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ajoutPlan = `#/entrainement/course?${new URLSearchParams({ nom: e.titre, date: dateLocale, heure: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, distance: e.distanceKm ? String(Math.round(e.distanceKm * 1000)) : '', type: 'club' })}`;
  const reserve = e.reserveClub && etat.moi.club !== 'membre';
  return {
    html: `${entete(e.type === 'sortie' ? 'Sortie de groupe' : e.type === 'stage' ? 'Stage' : 'Événement', { retour: '#/club/evenements' })}<div class="contenu">
      ${e.photo ? `<img src="${urlApi(`/api/evenements/${e.id}/photo`)}" alt="Photo de l’événement" style="border-radius:16px;width:100%;aspect-ratio:16/9;object-fit:cover">` : ''}
      <section class="heros"><h3 style="font-size:24px">${esc(e.titre)}</h3>
        ${e.annule ? '<p class="message erreur">Cet événement est annulé.</p>' : ''}
        <p>${icone('evenement')} ${F.dateLongue(e.debut)} à ${F.heure(e.debut)}</p>
        <p>${icone('carte')} ${esc(e.lieu)}</p>
        <div class="puces">${e.distanceKm ? `<span class="etiquette">${F.distance(e.distanceKm * 1000)}</span>` : ''}${e.niveau ? `<span class="etiquette">${esc(e.niveau)}</span>` : ''}${e.reserveClub ? '<span class="etiquette info">Membres du Club</span>' : ''}</div>
        <p class="doux petit">${e.inscrits} inscrit${e.inscrits > 1 ? 's' : ''}${e.places ? ` sur ${e.places} places` : ''} · ${e.interesses} intéressé${e.interesses > 1 ? 's' : ''}</p></section>
      ${e.description ? `<p>${esc(e.description)}</p>` : ''}
      ${e.competition && e.competition.statut !== 'preparation' ? `<a class="btn" href="#/competition/${e.competition.id}">${icone('drapeau')} ${e.competition.statut === 'officiel' ? 'Résultats officiels' : 'Direct et classement'}</a>` : ''}
      ${!e.annule && !passe ? `<a class="btn contour" href="${ajoutPlan}">${icone('drapeau')} Ajouter à mon plan</a>` : ''}
      ${e.annule || passe ? '' : e.monStatut === 'inscrit' ? '<p class="message ok">Tu es inscrit·e.</p><button class="btn contour" data-action="desinscrire">Me désinscrire</button>'
        : e.monStatut === 'attente' ? `<p class="message alerte">Liste d’attente : position ${e.rangAttente}. Si une place se libère, tu es inscrit·e automatiquement et prévenu·e.</p><button class="btn contour" data-action="desinscrire">Quitter la liste d’attente</button>`
        : `${reserve ? '<p class="message alerte petit">Inscription réservée aux membres du Club BENEX ATHLETIC. <a href="#/club/club">Demander à rejoindre</a></p>' : plein ? `<p class="message alerte petit">Complet${e.enAttente ? ` · ${e.enAttente} en liste d’attente` : ''}.</p><button class="btn secondaire" data-action="inscrire">Rejoindre la liste d’attente</button>` : '<button class="btn" data-action="inscrire">M’inscrire</button>'}
           ${e.monStatut === 'interesse' ? '<button class="btn contour" data-action="desinscrire">Je ne suis plus intéressé</button>' : '<button class="btn secondaire" data-action="interesse">Ça m’intéresse</button>'}`}
      ${e.participants ? `<section class="bloc"><h2 class="section">Participants (visible par l’équipe)</h2><ul class="liste">${e.participants.map((p) => `<li class="ligne espace" style="padding:8px 0"><span>${esc(p.nom)}</span><span class="doux petit">${{ inscrit: 'Inscrit', attente: 'Liste d’attente', interesse: 'Intéressé' }[p.statut] || p.statut}</span></li>`).join('') || '<li class="doux petit">Personne pour l’instant.</li>'}</ul>
        ${!e.annule && e.type === 'evenement' ? `<a class="btn contour" href="#/evenement/${e.id}/competition">${e.competition ? 'Organiser la compétition' : 'Préparer une compétition chronométrée'}</a>` : ''}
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
