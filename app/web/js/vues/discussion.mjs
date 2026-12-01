// Fil d'échanges d'un espace (Club RUNAX ou groupe). Réservé aux membres de l'espace (règle serveur).

import { api } from '../api.mjs';
import { urlPhotoMembre } from '../etat.mjs';
import { esc, avatar, toast, confirmer, dialogue, erreurBloc } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

export const discussionHtml = (espace, titre) => `<section class="bloc" data-discussion="${esc(espace)}"><h2 class="section">${esc(titre)}</h2>
  <form class="pile" data-ecrire><label class="sr" for="d-${esc(espace)}">Message</label><textarea id="d-${esc(espace)}" name="texte" maxlength="2000" placeholder="Écrire aux membres" style="min-height:64px"></textarea>
  <button class="btn secondaire" type="submit">Publier</button></form><div data-messages></div></section>`;

export async function brancherDiscussion(racine, espace) {
  const zone = racine.querySelector(`[data-discussion="${espace}"]`);
  if (!zone) return;
  const liste = zone.querySelector('[data-messages]');
  async function charger() {
    try {
      const msgs = await api(`/api/espaces/${espace}/discussions`);
      liste.innerHTML = msgs.length ? msgs.map((m) => `<div class="commentaire"><a href="#/membre/${m.auteur.id}">${avatar(m.auteur, '', urlPhotoMembre(m.auteur))}</a><div class="corps">
        <div class="ligne espace"><strong class="petit">${esc(m.auteur.nom)}</strong><span class="tres-petit doux">${F.dateCourte(m.creeLe)} ${F.heure(m.creeLe)}</span></div><p style="white-space:pre-wrap">${esc(m.texte)}</p>
        <div class="ligne">${m.peutSupprimer ? `<button class="lien-btn petit" data-suppr="${m.id}">Supprimer</button>` : ''}<button class="lien-btn petit" data-signaler="${m.id}">Signaler</button></div></div></div>`).join('')
        : '<p class="doux petit">Aucun échange pour l’instant.</p>';
    } catch (e) { liste.innerHTML = erreurBloc(e, false); }
  }
  await charger();
  zone.querySelector('[data-ecrire]').addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await api(`/api/espaces/${espace}/discussions`, { methode: 'POST', corps: { texte: e.target.texte.value } }); e.target.reset(); charger(); } catch (err) { toast(err.message, 'erreur'); }
  });
  liste.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-suppr]');
    const sig = e.target.closest('[data-signaler]');
    try {
      if (s && await confirmer('Supprimer ce message ?', 'Action définitive.', { oui: 'Supprimer', danger: true })) { await api(`/api/discussions/${s.dataset.suppr}`, { methode: 'DELETE' }); charger(); }
      if (sig) {
        const motif = await dialogue(`<h2>Signaler</h2><form class="pile"><div class="champ"><label for="mo">Raison</label><textarea id="mo" maxlength="300"></textarea></div><button class="btn" type="button" data-ok>Envoyer à l’équipe RUNAX</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
          { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', () => fermer(d.querySelector('#mo').value.trim())) });
        if (motif) { await api('/api/signalements', { methode: 'POST', corps: { type: 'discussion', id: sig.dataset.signaler, motif } }); toast('Signalement transmis.'); }
      }
    } catch (err) { toast(err.message, 'erreur'); }
  });
}
