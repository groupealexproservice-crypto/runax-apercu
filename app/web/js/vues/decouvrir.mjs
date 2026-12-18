// Découvrir : athlètes qui ont choisi d'apparaître ici (profil public + choix explicite) et groupes.
// Filtres par sport et ville approximative. Aucune position en direct.

import { api } from '../api.mjs';
import { etat, urlPhotoMembre } from '../etat.mjs';
import { entete, esc, toast, avatar, vide, erreurBloc } from '../ui.mjs';
import { SPORTS } from '../../../shared/sports.mjs';

export default async function vue() {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const sport = q.get('sport') || '', ville = q.get('ville') || '';
  let d;
  try { d = await api(`/api/decouvrir?${new URLSearchParams({ sport, ville })}`); } catch (e) { return { html: `${entete('Découvrir', { retour: '#/club' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const admin = etat.moi.role === 'admin';
  const visible = etat.moi.profil?.profilPublic && etat.moi.profil?.decouvrable;
  return {
    html: `${entete('Découvrir', { retour: '#/club' })}<div class="contenu pile">
      <p class="message info petit">${visible ? 'Tu apparais ici.' : 'Tu n’apparais pas ici.'} <a href="#/partage-profil">Choisir ce que les autres voient</a></p>
      <form class="ligne" data-filtres style="gap:8px;flex-wrap:wrap"><select name="sport" aria-label="Sport"><option value="">Tous les sports</option>${SPORTS.map((s) => `<option value="${s.id}" ${s.id === sport ? 'selected' : ''}>${s.libelle}</option>`).join('')}</select>
        <input name="ville" type="search" placeholder="Ville" value="${esc(ville)}" aria-label="Ville" style="flex:1;min-width:120px"><button class="btn petit" type="submit" style="width:auto">Filtrer</button></form>
      <h2 class="section">Athlètes</h2>
      ${d.athletes.length ? `<ul class="pile">${d.athletes.map((a) => `<li class="bloc compact ligne" style="gap:12px">${avatar(a, '', urlPhotoMembre(a))}
        <span class="flex1"><a href="#/membre/${a.id}"><strong>${esc(a.nom)}</strong></a>${a.test ? ' <span class="etiquette test">Test</span>' : ''}<br><span class="petit doux">${a.sports.map((s) => esc(SPORTS.find((x) => x.id === s)?.libelle || s)).join(', ') || 'Sports non indiqués'}${a.ville ? ` · ${esc(a.ville)}` : ''}</span></span>
        ${a.suivi ? '<span class="etiquette ok">Suivi·e</span>' : `<button class="btn petit secondaire" data-suivre="${a.id}" style="width:auto">Suivre</button>`}
        ${admin && a.ouvertInvitations ? `<button class="btn petit contour" data-inviter="${a.id}" style="width:auto">Inviter au Club</button>` : ''}</li>`).join('')}</ul>` : vide('vous', 'Personne pour l’instant', 'Seuls les profils publics qui ont choisi d’apparaître dans Découvrir sont montrés.')}
      <h2 class="section">Groupes</h2>
      ${d.groupes.length ? `<ul class="pile">${d.groupes.map((g) => `<li><a class="bloc compact ligne espace" href="#/groupe/${g.id}"><span><strong>${esc(g.nom)}</strong><br><span class="petit doux">${g.membres} membre${g.membres > 1 ? 's' : ''}${g.surDemande ? ' · sur demande' : ''}</span></span></a></li>`).join('')}</ul>` : '<p class="petit doux">Aucun groupe.</p>'}
      <p class="tres-petit doux">${esc(d.note)}</p>
    </div>`,
    apres(r) {
      r.querySelector('[data-filtres]').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        location.hash = `#/decouvrir?${new URLSearchParams({ sport: f.get('sport'), ville: f.get('ville') })}`;
      });
      r.addEventListener('click', async (e) => {
        const s = e.target.closest('[data-suivre]');
        const i = e.target.closest('[data-inviter]');
        try {
          if (s) { const res = await api(`/api/membres/${s.dataset.suivre}/suivre`, { methode: 'POST' }); s.replaceWith(Object.assign(document.createElement('span'), { className: 'etiquette ok', textContent: res.statut === 'demande' ? 'Demande envoyée' : 'Suivi·e' })); }
          if (i) { await api('/api/invitations', { methode: 'POST', corps: { destinataireId: i.dataset.inviter, message: 'L’équipe BENEX ATHLETIC t’invite à rejoindre le Club.' } }); i.replaceWith(Object.assign(document.createElement('span'), { className: 'etiquette info', textContent: 'Invitation envoyée' })); toast('Invitation envoyée.'); }
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
