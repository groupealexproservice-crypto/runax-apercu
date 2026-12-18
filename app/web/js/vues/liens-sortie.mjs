// Liens de sortie : créer (durée choisie), copier, partager, retirer. Une sortie privée ne se partage jamais par lien.
// Le serveur ne garde que l'empreinte du jeton : l'adresse complète n'est visible qu'au moment de la création.

import { api } from '../api.mjs';
import { entete, icone, esc, toast, confirmer, erreurBloc, vide } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

const DUREES = [[1, '1 jour'], [7, '7 jours'], [30, '30 jours']];

function restant(ms) {
  const j = Math.ceil((ms - Date.now()) / 864e5);
  return j <= 1 ? 'expire dans moins d’un jour' : `expire dans ${j} jours`;
}

export default async function vue({ id }) {
  let a; let liens;
  try { [a, liens] = await Promise.all([api(`/api/activites/${id}`), api(`/api/activites/${id}/liens`)]); } catch (e) {
    return { html: `${entete('Partager par lien', { retour: `#/activite/${id}` })}<div class="contenu">${erreurBloc(e)}</div>` };
  }
  const privee = a.visibilite === 'prive';
  const ligne = (l) => `<li class="lien-sortie" data-lien="${esc(l.id)}"><span class="pastille-ico">${icone('lien')}</span>
    <span class="flex1"><strong>Lien créé le ${F.dateCourte(l.creeLe)}</strong><br><span class="petit doux">${restant(l.expireLe)} · ${F.dateLongue(l.expireLe)} à ${F.heure(l.expireLe)}</span></span>
    <button class="btn petit contour" type="button" data-retirer="${esc(l.id)}">Retirer</button></li>`;
  const listeHtml = (ls) => `<div class="ligne espace"><h3>Liens actifs</h3>${ls.length > 1 ? '<button class="lien-btn petit" type="button" data-action="tout-retirer">Tout retirer</button>' : ''}</div>
        ${ls.length ? `<ul class="liste">${ls.map(ligne).join('')}</ul>` : '<p class="petit doux">Aucun lien actif pour cette sortie.</p>'}`;
  return {
    html: `${entete('Partager par lien', { retour: `#/activite/${id}` })}<div class="contenu">
      <section class="bloc pile"><div class="ligne"><span class="pastille-ico grande">${icone('lien')}</span><div class="flex1"><h2 class="titre-bloc">${esc(a.titre)}</h2><span class="petit doux">${a.debut ? `${F.dateLongue(a.debut)} à ${F.heure(a.debut)}` : ''}</span></div></div>
        <p class="petit">Toute personne qui a le lien voit <strong>le résumé</strong> (distance, durée, allure) et <strong>le tracé masqué</strong> au départ et à l’arrivée, sans compte BENEX ATHLETIC. Jamais tes pauses, pertes de signal, séries, photos, fréquence cardiaque ni ton courriel.</p></section>
      ${privee ? `<section class="bloc">${vide('verrou', 'Sortie privée', 'Une sortie privée ne se partage jamais par lien. Publie-la d’abord (abonnés, Club ou membres), puis reviens ici.', `<a class="btn secondaire petit" href="#/publier/${esc(id)}">Publier la sortie</a>`)}</section>` : `
      <section class="bloc pile" data-creer><h3>Nouveau lien</h3>
        <fieldset class="segment-choix"><legend class="petit">Expiration</legend>
          <div class="segment">${DUREES.map(([j, l]) => `<button type="button" data-jours="${j}" aria-pressed="${j === 7}">${l}</button>`).join('')}</div></fieldset>
        <button class="btn" type="button" data-action="creer">${icone('lien')} Créer le lien</button>
        <div class="lien-cree" data-nouveau hidden>
          <label class="petit" for="url-lien"><strong>Ton lien</strong> (copie-le maintenant : BENEX ATHLETIC ne pourra plus l’afficher)</label>
          <div class="ligne"><input id="url-lien" readonly data-url><button class="btn-icone" type="button" data-action="copier" aria-label="Copier le lien">${icone('copier')}</button></div>
          ${navigator.share ? `<button class="btn secondaire" type="button" data-action="partager">${icone('partager')} Partager…</button>` : ''}
          <p class="tres-petit doux" data-expire></p></div>
        <p class="message erreur" data-err hidden role="alert"></p></section>`}
      <section class="bloc pile"><div data-liste>${listeHtml(liens)}</div>
        <p class="tres-petit doux">5 liens actifs au plus par sortie. Retirer un lien le rend inutilisable tout de suite ; repasser la sortie en privé coupe aussi tous ses liens.</p></section>
    </div>`,
    apres(r) {
      let jours = 7;
      const recharger = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const err = r.querySelector('[data-err]');
        if (b.dataset.jours) { jours = Number(b.dataset.jours); r.querySelectorAll('[data-jours]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); return; }
        try {
          if (b.dataset.action === 'creer') {
            b.disabled = true; if (err) err.hidden = true;
            const l = await api(`/api/activites/${id}/liens`, { methode: 'POST', corps: { jours } });
            const z = r.querySelector('[data-nouveau]');
            z.hidden = false; z.querySelector('[data-url]').value = l.url;
            z.querySelector('[data-expire]').textContent = `Valable jusqu’au ${F.dateLongue(l.expireLe)} à ${F.heure(l.expireLe)}.`;
            z.querySelector('[data-url]').select();
            toast('Lien créé.', 'succes');
            api(`/api/activites/${id}/liens`).then((ls) => { r.querySelector('[data-liste]').innerHTML = listeHtml(ls); }).catch(() => {});
            b.disabled = false;
          }
          if (b.dataset.action === 'copier') {
            const v = r.querySelector('[data-url]').value;
            try { await navigator.clipboard.writeText(v); toast('Lien copié.'); } catch { r.querySelector('[data-url]').select(); toast('Sélectionne le lien et copie-le.'); }
          }
          if (b.dataset.action === 'partager') await navigator.share({ title: a.titre, url: r.querySelector('[data-url]').value }).catch(() => {});
          if (b.dataset.retirer && await confirmer('Retirer ce lien ?', 'Les personnes qui l’ont reçu ne verront plus la sortie.', { oui: 'Retirer', danger: true })) {
            await api(`/api/activites/${id}/liens/${b.dataset.retirer}`, { methode: 'DELETE' }); toast('Lien retiré.'); recharger();
          }
          if (b.dataset.action === 'tout-retirer' && await confirmer('Retirer tous les liens ?', 'Plus personne ne pourra ouvrir cette sortie par un lien.', { oui: 'Tout retirer', danger: true })) {
            await api(`/api/activites/${id}/liens`, { methode: 'DELETE' }); toast('Liens retirés.'); recharger();
          }
        } catch (x) {
          b.disabled = false;
          const msg = x.statut === 429 ? 'Tu as créé beaucoup de liens : réessaie dans une heure.' : x.message;
          if (err) { err.textContent = msg; err.hidden = false; } else toast(msg, 'erreur');
        }
      });
    },
  };
}
