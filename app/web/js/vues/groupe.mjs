// Groupe de membres : présentation, adhésion (ouverte ou sur demande), membres, discussions.

import { api } from '../api.mjs';
import { urlPhotoMembre } from '../etat.mjs';
import { entete, esc, avatar, toast, confirmer, erreurBloc } from '../ui.mjs';
import { discussionHtml, brancherDiscussion } from './discussion.mjs';

export default async function vue({ id }) {
  let g;
  try { g = await api(`/api/groupes/${id}`); } catch (e) { return { html: `${entete('Groupe', { retour: '#/club/groupes' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const membre = g.monStatut === 'membre';
  const recharger = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  return {
    html: `${entete(g.nom, { retour: '#/club/groupes' })}<div class="contenu">
      <section class="heros"><h3 style="font-size:24px">${esc(g.nom)}</h3>
        <div class="puces"><span class="etiquette">${g.prive ? 'Sur demande' : 'Ouvert'}</span><span class="etiquette">${g.membres} membre${g.membres > 1 ? 's' : ''}</span>${g.monRole === 'admin' ? '<span class="etiquette info">Tu administres ce groupe</span>' : ''}</div>
        ${g.description ? `<p>${esc(g.description)}</p>` : ''}
        ${membre ? '<button class="btn contour" data-action="quitter">Quitter le groupe</button>'
          : g.monStatut === 'en_attente' ? '<p class="message alerte petit">Demande envoyée : un administrateur du groupe doit l’accepter.</p><button class="btn contour" data-action="quitter">Annuler ma demande</button>'
            : `<button class="btn" data-action="rejoindre">${g.prive ? 'Demander à rejoindre' : 'Rejoindre'}</button>`}
      </section>
      ${g.demandes?.length ? `<section class="bloc"><h2 class="section">Demandes (${g.demandes.length})</h2>${g.demandes.map((m) => `<div class="ligne" style="padding:6px 0">${avatar(m, '', urlPhotoMembre(m))}<span class="flex1">${esc(m.nom)}</span><button class="btn petit" data-dec="accepter" data-id="${m.id}">Accepter</button><button class="btn petit contour" data-dec="refuser" data-id="${m.id}">Refuser</button></div>`).join('')}</section>` : ''}
      ${membre ? discussionHtml(`groupe-${g.id}`, 'Échanges du groupe') : `<p class="message petit">Les échanges du groupe sont visibles par ses membres.</p>`}
      ${g.liste ? `<section class="bloc"><h2 class="section">Membres</h2><ul class="liste">${g.liste.map((m) => `<li><a class="element" href="#/membre/${m.id}">${avatar(m, '', urlPhotoMembre(m))}<span class="flex1">${esc(m.nom)}${m.role === 'admin' ? ' <span class="etiquette">Admin</span>' : ''}</span></a></li>`).join('')}</ul></section>` : ''}
      ${g.monRole === 'admin' ? '<button class="btn danger" data-action="supprimer">Supprimer le groupe</button>' : ''}
    </div>`,
    async apres(r) {
      if (membre) await brancherDiscussion(r, `groupe-${g.id}`);
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action],[data-dec]');
        if (!b) return;
        try {
          if (b.dataset.dec) { await api(`/api/groupes/${g.id}/demandes/${b.dataset.id}`, { methode: 'POST', corps: { decision: b.dataset.dec } }); return recharger(); }
          if (b.dataset.action === 'rejoindre') { const res = await api(`/api/groupes/${g.id}/adhesion`, { methode: 'POST' }); toast(res.statut === 'membre' ? 'Bienvenue dans le groupe.' : 'Demande envoyée.'); return recharger(); }
          if (b.dataset.action === 'quitter') { await api(`/api/groupes/${g.id}/adhesion`, { methode: 'DELETE' }); return recharger(); }
          if (b.dataset.action === 'supprimer' && await confirmer('Supprimer le groupe ?', 'Le groupe et ses échanges seront supprimés pour tous ses membres.', { oui: 'Supprimer', danger: true })) {
            await api(`/api/groupes/${g.id}`, { methode: 'DELETE' }); toast('Groupe supprimé.'); location.hash = '#/club/groupes';
          }
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
