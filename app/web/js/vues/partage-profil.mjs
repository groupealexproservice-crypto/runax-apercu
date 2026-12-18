// Profil public et partage : ce que les autres voient, présence dans Découvrir, invitations,
// et lien de profil révocable. Chaque choix est distinct ; tout est désactivé par défaut.

import { api } from '../api.mjs';
import { etat, chargerMoi } from '../etat.mjs';
import { entete, esc, toast, confirmer } from '../ui.mjs';

export default async function vue() {
  const p = etat.moi.profil || {};
  let lien = await api('/api/profil/lien').catch(() => ({ actif: false }));
  let url = null;
  const interrupteur = (cle, titre, aide) => `<label class="interrupteur"><span><strong>${titre}</strong><br><span class="petit doux">${aide}</span></span><input type="checkbox" data-choix="${cle}" ${p[cle] ? 'checked' : ''}></label>`;
  const blocLien = () => `<section class="bloc pile" data-lien><h2 class="section">Partager mon profil</h2>
    ${!p.profilPublic ? '<p class="message alerte petit">Ton profil est privé : il ne peut pas être partagé par un lien.</p>' : `
    <p class="petit doux">Le lien montre ton nom, ta photo, ta bio, tes sports, ta ville et, si tu le choisis, tes objectifs. Jamais tes sorties, ta position ni ton courriel.</p>
    <p class="petit">${lien.actif ? 'Un lien est actif.' : 'Aucun lien actif.'}</p>
    ${url ? `<input readonly value="${esc(url)}" aria-label="Lien de profil"><button class="btn secondaire petit" data-action="copier">Copier le lien</button>` : ''}
    <div class="boutons"><button class="btn petit" data-action="creer">${lien.actif ? 'Nouveau lien (l’ancien cesse de marcher)' : 'Créer un lien'}</button>${lien.actif ? '<button class="btn contour petit" data-action="retirer">Retirer le lien</button>' : ''}</div>`}</section>`;
  return {
    html: `${entete('Profil public et partage', { retour: '#/vous' })}<div class="contenu pile">
      <section class="bloc pile">
        ${interrupteur('profilPublic', 'Profil public', 'Sinon, seuls tes abonnés acceptés voient ton profil.')}
        ${interrupteur('decouvrable', 'Apparaître dans Découvrir', 'Suggestions par sport et ville indiquée (jamais de position en direct). Demande un profil public.')}
        ${interrupteur('ouvertInvitations', 'Ouvert aux invitations', 'Le Club BENEX ATHLETIC ou un groupe peut t’envoyer une invitation nominative, sans relance.')}
        ${interrupteur('objectifsVisibles', 'Afficher mes objectifs', 'Sur ton profil public et ton lien de partage.')}
      </section>
      <div data-zone-lien>${blocLien()}</div>
    </div>`,
    apres(r) {
      r.addEventListener('change', async (e) => {
        const c = e.target.closest('[data-choix]');
        if (!c) return;
        try {
          await api('/api/profil', { methode: 'PUT', corps: { profil: { [c.dataset.choix]: c.checked } } });
          await chargerMoi();
          Object.assign(p, etat.moi.profil);
          lien = await api('/api/profil/lien');
          r.querySelector('[data-zone-lien]').innerHTML = blocLien();
          toast('Choix enregistré.');
        } catch (err) { toast(err.message, 'erreur'); c.checked = !c.checked; }
      });
      r.querySelector('[data-zone-lien]').addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action]');
        if (!b) return;
        try {
          if (b.dataset.action === 'creer') { url = (await api('/api/profil/lien', { methode: 'POST' })).url; lien.actif = true; }
          if (b.dataset.action === 'retirer') {
            if (!(await confirmer('Retirer le lien ?', 'Les personnes qui l’ont reçu ne verront plus ton profil par ce lien.', { oui: 'Retirer' }))) return;
            await api('/api/profil/lien', { methode: 'DELETE' }); url = null; lien.actif = false; toast('Lien retiré.');
          }
          if (b.dataset.action === 'copier') { await navigator.clipboard.writeText(url); toast('Lien copié.'); return; }
          r.querySelector('[data-zone-lien]').innerHTML = blocLien();
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
