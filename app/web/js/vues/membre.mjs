// Profil d'un membre : présentation, relation (suivre, demande, blocage), sorties visibles, message.

import { api, urlApi } from '../api.mjs';
import { etat, unites, urlPhotoMembre } from '../etat.mjs';
import { entete, icone, esc, avatar, toast, confirmer, dialogue, erreurBloc, vide, urlCouverture } from '../ui.mjs';
import { carteActivite } from './accueil.mjs';
import { sport as sportDe } from '../../../shared/sports.mjs';
import * as F from '../../../shared/format.mjs';

export function boutonSuivre(m) {
  const r = m.relation;
  if (!r || r.bloque) return '';
  if (r.suit === 'accepte') return `<button class="btn petit secondaire" data-suivre="${m.id}" data-etat="accepte">Abonné ✓</button>`;
  if (r.suit === 'en_attente') return `<button class="btn petit contour" data-suivre="${m.id}" data-etat="en_attente">Demande envoyée</button>`;
  return `<button class="btn petit" data-suivre="${m.id}" data-etat="">${m.public ? 'Suivre' : 'Demander à suivre'}</button>`;
}

/** Gère les boutons « suivre » d'une zone ; appelle rafraichir() après un changement. */
export function brancherSuivre(racine, rafraichir) {
  racine.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-suivre]');
    if (!b) return;
    try {
      if (b.dataset.etat) {
        if (b.dataset.etat === 'accepte' && !(await confirmer('Ne plus suivre ?', 'Tu ne verras plus ses sorties réservées aux abonnés.', { oui: 'Ne plus suivre' }))) return;
        await api(`/api/membres/${b.dataset.suivre}/suivre`, { methode: 'DELETE' });
      } else {
        const r = await api(`/api/membres/${b.dataset.suivre}/suivre`, { methode: 'POST' });
        toast(r.statut === 'accepte' ? 'Tu suis ce membre.' : 'Demande envoyée : le membre doit l’accepter.');
      }
      rafraichir();
    } catch (err) { toast(err.message, 'erreur'); }
  });
}

export default async function vue({ id }) {
  if (id === 'moi') id = etat.moi.id;
  let m;
  try { m = await api(`/api/membres/${id}`); } catch (e) { return { html: `${entete('Membre', { retour: '#/club' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const u = unites();
  const recharger = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const lienListe = (l, n, lib) => (m.acces ? `<a class="stat" href="#/relations/${l}/${m.id}" style="text-decoration:none"><div class="v">${n}</div><div class="l">${lib}</div></a>` : `<div class="stat"><div class="v">${n}</div><div class="l">${lib}</div></div>`);
  return {
    html: `${entete(m.soi ? 'Mon profil' : m.nom, { retour: m.soi ? '#/vous' : '#/club', actions: !m.soi ? `<button class="btn-icone" data-action="menu" aria-label="Plus d’options">${icone('reglages')}</button>` : `<a class="btn-icone" href="#/reglages/photo" aria-label="Modifier">${icone('modifier')}</a>` })}
    <div class="contenu">
      <section class="heros${m.couverture ? ' avec-couverture' : ''}" style="text-align:center;justify-items:center">
        ${m.couverture ? `<img class="couverture-membre" src="${urlApi(urlCouverture(m.id, m.couverture))}" alt="Photo de couverture de ${esc(m.nom)}">` : ''}
        ${avatar(m, 'grand', urlPhotoMembre(m))}
        <h2 class="grand">${esc(m.nom)}</h2>
        <div class="puces" style="justify-content:center">${m.test ? '<span class="etiquette test">Compte de test</span>' : ''}${m.club ? '<span class="etiquette info">Club RUNAX</span>' : ''}<span class="etiquette">${m.public ? `${icone('globe')} Profil public` : `${icone('verrou')} Profil privé`}</span>
          ${m.relation?.suitMoi ? '<span class="etiquette">Te suit</span>' : ''}</div>
        ${m.acces && m.bio ? `<p>${esc(m.bio)}</p>` : ''}
        ${m.acces && m.sports?.length ? `<p class="doux petit">${m.sports.map((s) => esc(sportDe(s)?.libelle || s)).join(' · ')}</p>` : ''}
        <div class="stats" style="width:100%">${lienListe('abonnes', m.compteurs.abonnes, 'Abonnés')}${lienListe('abonnements', m.compteurs.abonnements, 'Abonnements')}
          <div class="stat"><div class="v">${m.acces ? m.totaux.nb : '—'}</div><div class="l">Sorties visibles</div></div></div>
        ${m.relation?.bloque ? '<p class="message alerte petit">Tu as bloqué ce compte.</p><button class="btn secondaire" data-action="debloquer">Débloquer</button>'
          : !m.soi ? `<div class="ligne" style="justify-content:center">${boutonSuivre(m)}<a class="btn petit secondaire" href="#/messages/nouveau/${m.id}">${icone('commentaire')} Message</a></div>` : ''}
      </section>
      ${m.acces && !m.relation?.bloque ? (m.activites.length ? `<h2 class="section">Sorties${m.totaux.distanceM ? ` · ${F.distance(m.totaux.distanceM, u)} au total` : ''}</h2>${m.activites.map((a) => carteActivite(a, { auteur: m })).join('')}`
          : `<div class="bloc">${vide('courir', 'Aucune sortie visible', m.soi ? 'Tes sorties publiées apparaîtront ici.' : 'Ce membre n’a rien publié que tu puisses voir.')}</div>`)
        : !m.relation?.bloque ? `<div class="bloc">${vide('verrou', 'Profil privé', 'Ses sorties et ses informations sont visibles par ses abonnés. Envoie une demande pour le suivre.')}</div>` : ''}
    </div>`,
    apres(r) {
      brancherSuivre(r, recharger);
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action]');
        if (!b) return;
        try {
          if (b.dataset.action === 'debloquer') { await api(`/api/membres/${m.id}/blocage`, { methode: 'DELETE' }); toast('Compte débloqué.'); recharger(); }
          if (b.dataset.action === 'menu') {
            const choix = await dialogue(`<h2>${esc(m.nom)}</h2><div class="boutons">
              ${m.relation?.suitMoi ? '<button class="btn secondaire" data-valeur="retirer">Retirer de mes abonnés</button>' : ''}
              ${m.relation?.bloque ? '' : '<button class="btn danger" data-valeur="bloquer">Bloquer</button>'}
              <button class="btn contour" data-valeur="signaler">Signaler ce compte</button><button class="btn contour" data-valeur="">Annuler</button></div>`);
            if (choix === 'retirer') { await api(`/api/abonnes/${m.id}`, { methode: 'DELETE' }); toast('Retiré de tes abonnés.'); recharger(); }
            if (choix === 'bloquer' && await confirmer('Bloquer ce compte ?', 'Vous ne verrez plus vos profils, sorties, commentaires et messages respectifs. Les abonnements entre vous sont supprimés. Le membre n’est pas prévenu.', { oui: 'Bloquer', danger: true })) {
              await api(`/api/membres/${m.id}/blocage`, { methode: 'POST' }); toast('Compte bloqué.'); recharger();
            }
            if (choix === 'signaler') {
              const motif = await dialogue(`<h2>Signaler ce compte</h2><form class="pile"><div class="champ"><label for="mo">Raison</label><textarea id="mo" maxlength="300"></textarea></div><button class="btn" type="button" data-ok>Envoyer à l’équipe RUNAX</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
                { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', () => fermer(d.querySelector('#mo').value.trim())) });
              if (motif) { await api('/api/signalements', { methode: 'POST', corps: { type: 'membre', id: m.id, motif } }); toast('Signalement transmis.'); }
            }
          }
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
