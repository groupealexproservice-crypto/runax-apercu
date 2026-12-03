// Messages privés : conversations, lecture, envoi. Règles appliquées par le serveur
// (réglage « qui peut m'écrire », blocage, comptes de test séparés).

import { api } from '../api.mjs';
import { etat, chargerMoi, urlPhotoMembre } from '../etat.mjs';
import { entete, icone, esc, avatar, toast, vide, erreurBloc, dialogue } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

/** Carte d'une sortie jointe à un message (résumé seulement, jamais la trace). */
function carteSortie(s) {
  if (!s) return '';
  if (s.indisponible) return '<p class="petit doux" style="margin:4px 0">Sortie partagée · plus visible (retirée ou redevenue privée).</p>';
  const mesures = [s.distanceM ? F.distance(s.distanceM) : '', s.dureeMs ? F.duree(s.dureeMs) : ''].filter(Boolean).join(' · ');
  return `<a class="bloc compact" href="#/activite/${esc(s.id)}" style="display:block;margin:4px 0;color:var(--texte);text-decoration:none;min-height:44px">
    <strong class="petit">${icone('route')} ${esc(s.titre)}</strong><br><span class="tres-petit doux">${esc(s.auteur?.nom || '')}${s.jour ? ` · ${F.dateCourte(Date.parse(s.jour))}` : ''}${mesures ? ` · ${esc(mesures)}` : ''}</span></a>`;
}

export default async function vue({ id, uid, aid }) {
  // Envoyer une sortie à un ami : choix d'une conversation existante.
  if (aid) {
    let convs;
    try { convs = await api('/api/conversations'); } catch (e) { return { html: `${entete('Envoyer à un ami', { retour: `#/activite/${aid}` })}<div class="contenu">${erreurBloc(e)}</div>` }; }
    return {
      html: `${entete('Envoyer à un ami', { retour: `#/activite/${aid}` })}<div class="contenu pile">
        <p class="petit doux">Choisis une conversation. Ton ami ne voit la sortie que si elle lui est déjà visible (publiée pour tes abonnés, le Club ou les membres) : RUNAX ne rend jamais une sortie privée visible par un message.</p>
        ${convs.length ? `<ul class="liste bloc compact">${convs.map((c) => `<li><button class="element lien-btn" style="width:100%;color:inherit;min-height:44px" data-conv="${esc(c.id)}">${avatar(c.autre, '', urlPhotoMembre(c.autre))}<span class="flex1"><strong>${esc(c.autre.nom)}</strong></span>${icone('partager')}</button></li>`).join('')}</ul>`
          : `<div class="bloc">${vide('commentaire', 'Aucune conversation', 'Écris d’abord à un ami depuis son profil, puis reviens partager ta sortie.')}</div>`}
        <p class="message erreur" data-err hidden role="alert"></p></div>`,
      apres(r) {
        r.addEventListener('click', async (e) => {
          const b = e.target.closest('[data-conv]');
          if (!b) return;
          b.disabled = true;
          try {
            await api(`/api/conversations/${b.dataset.conv}/messages`, { methode: 'POST', corps: { activite: aid, cle: `partage-${crypto.randomUUID()}` } });
            toast('Sortie envoyée.');
            location.hash = `#/messages/${b.dataset.conv}`;
          } catch (err) { const z = r.querySelector('[data-err]'); z.textContent = err.message; z.hidden = false; b.disabled = false; }
        });
      },
    };
  }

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
            const res = await api('/api/conversations', { methode: 'POST', corps: { destinataire: uid, texte: new FormData(e.target).get('texte'), cle: e.target.dataset.cle || (e.target.dataset.cle = `msg-${crypto.randomUUID()}`) } });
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
  const dernierDeMoi = (msgs) => [...msgs].reverse().find((m) => m.deMoi)?.id;
  const bulles = (msgs) => `${c.plusAnciens ? '<button class="btn contour petit" data-anciens type="button">Messages plus anciens</button>' : ''}${msgs.map((m) => `<div style="display:flex;justify-content:${m.deMoi ? 'flex-end' : 'flex-start'}"><div style="max-width:80%;padding:10px 12px;border-radius:14px;background:${m.deMoi ? 'var(--primaire)' : 'var(--surface)'};color:${m.deMoi ? '#fff' : 'var(--texte)'};box-shadow:var(--ombre)">
    ${carteSortie(m.activite)}${m.texte ? `<p style="white-space:pre-wrap">${esc(m.texte)}</p>` : ''}<span class="tres-petit" style="opacity:.75">${F.dateCourte(m.creeLe)} ${F.heure(m.creeLe)}${m.deMoi && m.id === dernierDeMoi(msgs) ? (m.vu ? ' · Vu' : ' · Envoyé') : ''}</span>
    ${!m.deMoi ? `<button class="lien-btn tres-petit" data-signaler="${m.id}" style="min-height:auto;padding:0 0 0 8px">Signaler</button>` : ''}</div></div>`).join('')}`;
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
        try {
          const n = await charger();
          const change = n.messages.at(-1)?.id !== c.messages.at(-1)?.id || n.messages.at(-1)?.vu !== c.messages.at(-1)?.vu;
          if (change) { const anciens = c.anciens || []; c = n; c.anciens = anciens; fil.innerHTML = bulles([...anciens, ...c.messages]); window.scrollTo(0, document.body.scrollHeight); }
        } catch { /* réseau indisponible */ }
      }, 10000);
      r.querySelector('[data-envoi]')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const t = e.target.texte.value.trim();
        if (!t) return;
        // Clé d'envoi gardée jusqu'au succès : un nouvel essai après une coupure réseau n'envoie pas de doublon.
        const cle = e.target.dataset.cle || (e.target.dataset.cle = `msg-${crypto.randomUUID()}`);
        try {
          await api(`/api/conversations/${id}/messages`, { methode: 'POST', corps: { texte: t, cle } });
          delete e.target.dataset.cle;
          e.target.reset(); c = await charger(); fil.innerHTML = bulles(c.messages); window.scrollTo(0, document.body.scrollHeight);
        } catch (err) { toast(err.message, 'erreur'); }
      });
      r.addEventListener('click', async (e) => {
        if (e.target.closest('[data-anciens]')) {
          try {
            const tous = [...(c.anciens || []), ...c.messages];
            const p = await api(`/api/conversations/${id}?avant=${tous[0].creeLe}`);
            c.anciens = [...p.messages, ...(c.anciens || [])];
            c.plusAnciens = p.plusAnciens;
            fil.innerHTML = bulles([...c.anciens, ...c.messages]);
          } catch (err) { toast(err.message, 'erreur'); }
          return;
        }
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
