// Invitations reçues (Club BENEX ATHLETIC ou groupe) : accepter, refuser, ignorer ou bloquer l'expéditeur.

import { api } from '../api.mjs';
import { chargerMoi } from '../etat.mjs';
import { entete, esc, toast, vide, confirmer } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue() {
  const liste = await api('/api/invitations').catch(() => []);
  return {
    html: `${entete('Invitations', { retour: '#/club' })}<div class="contenu pile">
      <p class="petit doux">Tu reçois des invitations parce que ton profil est « ouvert aux invitations ». <a href="#/partage-profil">Changer ce choix</a></p>
      ${liste.length ? liste.map((i) => `<section class="bloc pile"><strong>${esc(i.cible.nom)}</strong><span class="petit">De ${esc(i.expediteur.nom)} · ${F.dateLongue(i.creeLe)}</span>${i.message ? `<p class="petit">« ${esc(i.message)} »</p>` : ''}
        <div class="boutons"><button class="btn petit" data-inv="${i.id}" data-action="accepter">Accepter</button><button class="btn contour petit" data-inv="${i.id}" data-action="refuser">Refuser</button>
        <button class="btn contour petit" data-inv="${i.id}" data-action="ignorer">Ignorer</button><button class="btn danger petit" data-inv="${i.id}" data-action="bloquer">Bloquer</button></div></section>`).join('') : vide('cloche', 'Aucune invitation', '')}
    </div>`,
    apres(r) {
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-inv]');
        if (!b) return;
        if (b.dataset.action === 'bloquer' && !(await confirmer('Bloquer cette personne ?', 'Elle ne pourra plus t’inviter, te voir ni t’écrire.', { oui: 'Bloquer', danger: true }))) return;
        try {
          await api(`/api/invitations/${b.dataset.inv}`, { methode: 'POST', corps: { action: b.dataset.action } });
          await chargerMoi().catch(() => {});
          toast({ accepter: 'Invitation acceptée.', refuser: 'Invitation refusée.', ignorer: 'Invitation ignorée.', bloquer: 'Personne bloquée.' }[b.dataset.action]);
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
