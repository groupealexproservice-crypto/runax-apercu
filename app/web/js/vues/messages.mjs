// Messages privés : conversations, lecture, envoi, suppression de ses messages, masquage, signalement.
// Règles appliquées par le serveur (« qui peut m'écrire », blocage, comptes de test séparés, limites).
// « Vu » n'apparaît que si le serveur le fournit : accusés de lecture activés par les DEUX membres (Réglages › Partage).

import { api } from '../api.mjs';
import { etat, chargerMoi, urlPhotoMembre } from '../etat.mjs';
import { entete, icone, esc, avatar, toast, vide, erreurBloc, confirmer } from '../ui.mjs';
import { signaler } from '../signaler.mjs';
import * as F from '../../../shared/format.mjs';

/** Carte d'une sortie jointe à un message (résumé seulement, jamais la trace). */
function carteSortie(s) {
  if (!s) return '';
  if (s.indisponible) return '<p class="petit doux" style="margin:4px 0">Sortie partagée · plus visible (retirée ou redevenue privée).</p>';
  const mesures = [s.distanceM ? F.distance(s.distanceM) : '', s.dureeMs ? F.duree(s.dureeMs) : ''].filter(Boolean).join(' · ');
  return `<a class="bloc compact" href="#/activite/${esc(s.id)}" style="display:block;margin:4px 0;color:var(--texte);text-decoration:none;min-height:44px">
    <strong class="petit">${icone('route')} ${esc(s.titre)}</strong><br><span class="tres-petit doux">${esc(s.auteur?.nom || '')}${s.jour ? ` · ${F.dateCourte(Date.parse(s.jour))}` : ''}${mesures ? ` · ${esc(mesures)}` : ''}</span></a>`;
}

const recharger = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
const messageEnvoi = (err) => (err?.statut === 429 ? 'Tu envoies beaucoup de messages : patiente un peu avant de réessayer.' : err?.message || 'Envoi impossible.');

export default async function vue({ id, uid, aid }) {
  // Envoyer une sortie à un ami : choix d'une conversation existante.
  if (aid) {
    let convs;
    try { convs = await api('/api/conversations'); } catch (e) { return { html: `${entete('Envoyer à un ami', { retour: `#/activite/${aid}` })}<div class="contenu">${erreurBloc(e)}</div>` }; }
    return {
      html: `${entete('Envoyer à un ami', { retour: `#/activite/${aid}` })}<div class="contenu pile">
        <p class="petit doux">Choisis une conversation. Ton ami ne voit la sortie que si elle lui est déjà visible (publiée pour tes abonnés, le Club ou les membres) : BENEX ATHLETIC ne rend jamais une sortie privée visible par un message.</p>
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
        ${convs.length ? `<ul class="liste bloc compact conversations">${convs.map((c) => `<li class="conversation${c.nonLus ? ' non-lue' : ''}"><a class="element" href="#/messages/${c.id}">${avatar(c.autre, '', urlPhotoMembre(c.autre))}
          <span class="flex1"><strong>${esc(c.autre.nom)}</strong>${c.autre.test ? ' <span class="etiquette test">Test</span>' : ''}${c.bloque ? ' <span class="etiquette">Bloqué</span>' : ''}<br><span class="doux petit apercu-message">${c.dernier.deMoi ? 'Toi : ' : ''}${esc(c.dernier.texte)}</span></span>
          <span class="pile" style="justify-items:end"><span class="tres-petit doux">${F.dateCourte(c.dernier.creeLe)}</span>${c.nonLus ? `<span class="pastille" style="position:static" aria-label="${c.nonLus} non lu${c.nonLus > 1 ? 's' : ''}">${c.nonLus}</span>` : ''}</span></a>
          <span class="actions-conversation">${c.nonLus ? `<button class="btn-icone" type="button" data-lu="${c.id}" aria-label="Marquer comme lu : ${esc(c.autre.nom)}" title="Marquer comme lu">${icone('lu')}</button>` : ''}<button class="btn-icone" type="button" data-masquer="${c.id}" aria-label="Masquer la conversation avec ${esc(c.autre.nom)}" title="Masquer">${icone('masquer')}</button></span></li>`).join('')}</ul>`
          : `<div class="bloc">${vide('commentaire', 'Aucun message', 'Écris à un membre depuis son profil. Par défaut, chacun ne reçoit des messages que des personnes qu’il suit.')}</div>`}
        <p class="tres-petit doux">Une conversation masquée revient si un nouveau message arrive. Accusés de lecture : Réglages › Vie privée et partage. Les messages ne sont pas chiffrés de bout en bout : l’équipe BENEX ATHLETIC peut lire un message qui lui est signalé.</p></div>`,
      apres(r) {
        r.addEventListener('click', async (e) => {
          const lu = e.target.closest('[data-lu]'); const masq = e.target.closest('[data-masquer]');
          try {
            if (lu) { await api(`/api/conversations/${lu.dataset.lu}/lu`, { methode: 'POST' }); toast('Conversation marquée comme lue.'); recharger(); }
            if (masq && await confirmer('Masquer cette conversation ?', 'Elle disparaît de ta liste, sans prévenir l’autre membre ni effacer les messages. Elle revient si un nouveau message arrive.', { oui: 'Masquer' })) {
              await api(`/api/conversations/${masq.dataset.masquer}/masquer`, { methode: 'POST' }); toast('Conversation masquée.'); recharger();
            }
          } catch (err) { toast(err.message, 'erreur'); }
        });
      },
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
          } catch (err) { const z = r.querySelector('[data-err]'); z.textContent = err?.code === 'trop_de_conversations' ? 'Tu as ouvert beaucoup de nouvelles conversations : réessaie dans une heure.' : messageEnvoi(err); z.hidden = false; }
        });
      },
    };
  }

  // Conversation
  let minuteur;
  let tours = 0;
  async function charger() { return api(`/api/conversations/${id}`); }
  let c;
  try { c = await charger(); } catch (e) { return { html: `${entete('Conversation', { retour: '#/messages' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  let tous = c.messages;
  const curseurDe = (msgs) => { const m = msgs.filter((x) => x.creeLe).at(-1); return m ? `${m.creeLe}:${m.id}` : '0:'; };
  let curseur = curseurDe(tous);
  const dernierDeMoi = (msgs) => [...msgs].reverse().find((m) => m.deMoi && !m.supprime)?.id;
  const etatEnvoi = (m) => ('vu' in m ? (m.vu ? ' · Vu' : ' · Envoyé') : ' · Envoyé');
  const bulle = (m, dernier) => (m.supprime
    ? `<div class="message-prive supprime${m.deMoi ? ' moi' : ''}" data-mid="${m.id}"><div><p>${m.deMoi ? 'Tu as supprimé ce message.' : 'Message supprimé.'}</p><span class="tres-petit">${F.dateCourte(m.creeLe)} ${F.heure(m.creeLe)}</span></div></div>`
    : `<div class="message-prive${m.deMoi ? ' moi' : ''}" data-mid="${m.id}"><div>
    ${carteSortie(m.activite)}${m.texte ? `<p style="white-space:pre-wrap">${esc(m.texte)}</p>` : ''}<span class="meta-message tres-petit">${F.dateCourte(m.creeLe)} ${F.heure(m.creeLe)}${m.deMoi && m.id === dernier ? etatEnvoi(m) : ''}</span>
    <span class="actions-message">${m.deMoi ? `<button class="lien-btn tres-petit" data-supprimer="${m.id}">Supprimer</button>` : `<button class="lien-btn tres-petit" data-signaler="${m.id}">Signaler</button>`}</span></div></div>`);
  const bulles = (msgs) => { const d = dernierDeMoi(msgs); return `${c.plusAnciens ? '<button class="btn contour petit" data-anciens type="button">Messages plus anciens</button>' : ''}${msgs.map((m) => bulle(m, d)).join('')}`; };
  const accuses = c.messages.some((m) => 'vu' in m);
  return {
    html: `${entete(c.autre.nom, { retour: '#/messages', actions: `<button class="btn-icone" type="button" data-masquer-conv aria-label="Masquer la conversation">${icone('masquer')}</button><a class="btn-icone" href="#/membre/${c.autre.id}" aria-label="Profil">${icone('vous')}</a>` })}<div class="contenu">
      <p class="tres-petit doux centre">${accuses ? 'Accusés de lecture activés de part et d’autre : « Vu » s’affiche.' : 'Accusés de lecture désactivés : « Vu » ne s’affiche que si vous les activez tous les deux.'}</p>
      <div class="pile" data-fil aria-live="polite">${bulles(tous)}</div>
      ${c.peutEcrire ? `<form class="pile zone-envoi" data-envoi>
        <div class="ligne"><label class="sr" for="m">Message</label><textarea id="m" name="texte" maxlength="2000" placeholder="Écrire un message" style="min-height:50px"></textarea><button class="btn" type="submit" style="width:auto">Envoyer</button></div></form>`
        : `<p class="message alerte petit">${esc(c.raison || 'Tu ne peux pas écrire dans cette conversation.')}</p>`}
    </div>`,
    async apres(r) {
      await chargerMoi().catch(() => {});
      const fil = r.querySelector('[data-fil]');
      const redessiner = (bas = true) => { fil.innerHTML = bulles(tous); if (bas) window.scrollTo(0, document.body.scrollHeight); };
      window.scrollTo(0, document.body.scrollHeight);
      // Sondage léger toutes les 8 s (seulement les nouveaux messages) ; rechargement complet toutes les 40 s
      // pour refléter les suppressions et l'accusé « Vu ».
      minuteur = setInterval(async () => {
        if (document.hidden) return;
        try {
          tours++;
          if (tours % 5 === 0) {
            const n = await charger();
            const anciens = tous.slice(0, Math.max(0, tous.length - n.messages.length));
            const avant = JSON.stringify(tous); tous = [...anciens.filter((m) => !n.messages.some((x) => x.id === m.id)), ...n.messages]; curseur = curseurDe(tous);
            if (JSON.stringify(tous) !== avant) redessiner(false);
            return;
          }
          const n = await api(`/api/conversations/${id}/nouveaux?apres=${encodeURIComponent(curseur)}`);
          const neufs = n.messages.filter((m) => !tous.some((x) => x.id === m.id));
          if (n.curseur) curseur = n.curseur;
          if (neufs.length) {
            tous = [...tous, ...neufs]; redessiner();
            if (neufs.some((m) => !m.deMoi)) api(`/api/conversations/${id}/lu`, { methode: 'POST' }).catch(() => {});
          }
        } catch { /* réseau indisponible : nouvel essai au prochain tour */ }
      }, 8000);
      r.querySelector('[data-envoi]')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const t = e.target.texte.value.trim();
        if (!t) return;
        // Clé d'envoi gardée jusqu'au succès : un nouvel essai après une coupure réseau n'envoie pas de doublon.
        const cle = e.target.dataset.cle || (e.target.dataset.cle = `msg-${crypto.randomUUID()}`);
        try {
          await api(`/api/conversations/${id}/messages`, { methode: 'POST', corps: { texte: t, cle } });
          delete e.target.dataset.cle;
          e.target.reset(); c = await charger(); tous = c.messages; curseur = curseurDe(tous); redessiner();
        } catch (err) { toast(messageEnvoi(err), 'erreur'); }
      });
      r.addEventListener('click', async (e) => {
        if (e.target.closest('[data-anciens]')) {
          try {
            const p = await api(`/api/conversations/${id}?avant=${tous[0].creeLe}`);
            tous = [...p.messages, ...tous];
            c.plusAnciens = p.plusAnciens;
            redessiner(false);
          } catch (err) { toast(err.message, 'erreur'); }
          return;
        }
        if (e.target.closest('[data-masquer-conv]')) {
          if (await confirmer('Masquer cette conversation ?', 'Elle disparaît de ta liste, sans prévenir l’autre membre ni effacer les messages. Elle revient si un nouveau message arrive.', { oui: 'Masquer' })) {
            try { await api(`/api/conversations/${id}/masquer`, { methode: 'POST' }); toast('Conversation masquée.'); location.hash = '#/messages'; } catch (err) { toast(err.message, 'erreur'); }
          }
          return;
        }
        const sup = e.target.closest('[data-supprimer]');
        if (sup) {
          if (!await confirmer('Supprimer ce message ?', 'Son contenu est effacé pour vous deux ; une mention « message supprimé » reste à sa place. Action définitive.', { oui: 'Supprimer', danger: true })) return;
          try {
            await api(`/api/conversations/${id}/messages/${sup.dataset.supprimer}`, { methode: 'DELETE' });
            tous = tous.map((m) => (m.id === sup.dataset.supprimer ? { id: m.id, deMoi: true, supprime: true, creeLe: m.creeLe } : m));
            redessiner(false); toast('Message supprimé.');
          } catch (err) { toast(err.message, 'erreur'); }
          return;
        }
        const b = e.target.closest('[data-signaler]');
        if (b) await signaler('message', b.dataset.signaler);
      });
    },
    quitter() { clearInterval(minuteur); },
  };
}
