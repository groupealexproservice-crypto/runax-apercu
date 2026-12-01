// Messages privés : conversations, lecture, envoi. Règles appliquées par le serveur
// (réglage « qui peut m'écrire », blocage, comptes de test séparés).

import { api } from '../api.mjs';
import { etat, chargerMoi, urlPhotoMembre } from '../etat.mjs';
import { entete, icone, esc, avatar, toast, vide, erreurBloc, dialogue } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue({ id, uid }) {
  // Liste des conversations
  if (!id && !uid) {
    let convs;
    try { convs = await api('/api/conversations'); } catch (e) { return { html: `${entete('Messages', { retour: '#/club' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
    return {
      html: `${entete('Messages', { retour: '#/club', actions: `<a class="btn-icone" href="#/relations/recherche" aria-label="Nouveau message">${icone('plus')}</a>` })}<div class="contenu">
        ${convs.length ? `<ul class="liste bloc compact">${convs.map((c) => `<li><a class="element" href="#/messages/${c.id}">${avatar(c.autre, '', urlPhotoMembre(c.autre))}
          <span class="flex1"><strong>${esc(c.autre.nom)}</strong>${c.autre.test ? ' <span class="etiquette test">Test</span>' : ''}${c.bloque ? ' <span class="etiquette">Bloqué</span>' : ''}<br><span class="doux petit">${c.dernier.deMoi ? 'Toi : ' : ''}${esc(c.dernier.texte)}</span></span>
          <span class="pile" style="justify-items:end"><span class="tres-petit doux">${F.dateCourte(c.dernier.creeLe)}</span>${c.nonLus ? `<span class="pastille" style="position:static">${c.nonLus}</span>` : ''}</span></a></li>`).join('')}</ul>`
          : `<div class="bloc">${vide('commentaire', 'Aucun message', 'Écris à un membre depuis son profil. Par défaut, chacun ne reçoit des messages que des personnes qu’il suit.')}</div>`}
        <p class="tres-petit doux">Règle ce qui te concerne dans Réglages › Confidentialité. Les messages ne sont pas chiffrés de bout en bout : l’équipe RUNAX peut lire un message qui lui est signalé.</p></div>`,
    };
  }

  // Nouvelle conversation (depuis un profil)
  if (uid) {
    let m;
    try { m = await api(`/api/membres/${uid}`); } catch (e) { return { html: `${entete('Message', { retour: '#/messages' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
    return {
      html: `${entete(`Message à ${m.nom}`, { retour: `#/membre/${uid}` })}<div class="contenu">
        <form class="pile" data-nouveau><div class="champ"><label for="t">Ton message</label><textarea id="t" name="texte" maxlength="2000" required></textarea></div>
        <p class="message erreur" data-err hidden></p><button class="btn" type="submit">Envoyer</button></form></div>`,
      apres(r) {
        r.querySelector('[data-nouveau]').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            const res = await api('/api/conversations', { methode: 'POST', corps: { destinataire: uid, texte: new FormData(e.target).get('texte') } });
            location.hash = `#/messages/${res.id}`;
          } catch (err) { const z = r.querySelector('[data-err]'); z.textContent = err.message; z.hidden = false; }
        });
      },
    };
  }

  // Conversation
  let minuteur;
  async function charger() { return api(`/api/conversations/${id}`); }
  let c;
  try { c = await charger(); } catch (e) { return { html: `${entete('Conversation', { retour: '#/messages' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const bulles = (msgs) => msgs.map((m) => `<div style="display:flex;justify-content:${m.deMoi ? 'flex-end' : 'flex-start'}"><div style="max-width:80%;padding:10px 12px;border-radius:14px;background:${m.deMoi ? 'var(--primaire)' : 'var(--surface)'};color:${m.deMoi ? '#fff' : 'var(--texte)'};box-shadow:var(--ombre)">
    <p style="white-space:pre-wrap">${esc(m.texte)}</p><span class="tres-petit" style="opacity:.6">${F.dateCourte(m.creeLe)} ${F.heure(m.creeLe)}</span>
    ${!m.deMoi ? `<button class="lien-btn tres-petit" data-signaler="${m.id}" style="min-height:auto;padding:0 0 0 8px">Signaler</button>` : ''}</div></div>`).join('');
  return {
    html: `${entete(c.autre.nom, { retour: '#/messages', actions: `<a class="btn-icone" href="#/membre/${c.autre.id}" aria-label="Profil">${icone('vous')}</a>` })}<div class="contenu">
      <div class="pile" data-fil>${bulles(c.messages)}</div>
      ${c.peutEcrire ? `<form class="pile" data-envoi style="position:sticky;bottom:calc(var(--nav) + var(--bas) + 8px);background:var(--fond);padding-top:8px">
        <div class="ligne"><label class="sr" for="m">Message</label><textarea id="m" name="texte" maxlength="2000" placeholder="Écrire un message" style="min-height:50px"></textarea><button class="btn" type="submit" style="width:auto">Envoyer</button></div></form>`
        : `<p class="message alerte petit">${esc(c.raison || 'Tu ne peux pas écrire dans cette conversation.')}</p>`}
    </div>`,
    async apres(r) {
      await chargerMoi().catch(() => {});
      const fil = r.querySelector('[data-fil]');
      window.scrollTo(0, document.body.scrollHeight);
      minuteur = setInterval(async () => {
        try { const n = await charger(); if (n.messages.length !== c.messages.length) { c = n; fil.innerHTML = bulles(c.messages); window.scrollTo(0, document.body.scrollHeight); } } catch { /* réseau indisponible */ }
      }, 10000);
      r.querySelector('[data-envoi]')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const t = e.target.texte.value.trim();
        if (!t) return;
        try {
          await api(`/api/conversations/${id}/messages`, { methode: 'POST', corps: { texte: t } });
          e.target.reset(); c = await charger(); fil.innerHTML = bulles(c.messages); window.scrollTo(0, document.body.scrollHeight);
        } catch (err) { toast(err.message, 'erreur'); }
      });
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-signaler]');
        if (!b) return;
        const motif = await dialogue(`<h2>Signaler ce message</h2><form class="pile"><div class="champ"><label for="mo">Raison</label><textarea id="mo" maxlength="300"></textarea></div><button class="btn" type="button" data-ok>Envoyer à l’équipe RUNAX</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
          { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', () => fermer(d.querySelector('#mo').value.trim())) });
        if (motif) { try { await api('/api/signalements', { methode: 'POST', corps: { type: 'message', id: b.dataset.signaler, motif } }); toast('Signalement transmis.'); } catch (err) { toast(err.message, 'erreur'); } }
      });
    },
    quitter() { clearInterval(minuteur); },
  };
}
