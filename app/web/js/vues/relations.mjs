// Abonnés, abonnements, demandes d'abonnement et recherche de membres.

import { api } from '../api.mjs';
import { etat, chargerMoi, urlPhotoMembre } from '../etat.mjs';
import { entete, esc, avatar, toast, vide, erreurBloc, chargement } from '../ui.mjs';
import { boutonSuivre, brancherSuivre } from './membre.mjs';

const ligne = (m, actions = '') => `<li class="ligne" style="padding:10px 0"><a class="ligne flex1" href="#/membre/${m.id}" style="text-decoration:none;color:inherit">${avatar(m, '', urlPhotoMembre(m))}
  <span class="flex1"><strong>${esc(m.nom)}</strong>${m.test ? ' <span class="etiquette test">Test</span>' : ''}<br><span class="doux petit">${m.public ? 'Profil public' : 'Profil privé'}</span></span></a>${actions}</li>`;

export default async function vue({ onglet = 'recherche', id }) {
  const soi = !id || id === etat.moi.id;
  const cible = id || etat.moi.id;
  const onglets = soi ? [['recherche', 'Rechercher'], ['abonnes', 'Abonnés'], ['abonnements', 'Abonnements'], ['demandes', `Demandes${etat.moi.demandes ? ` (${etat.moi.demandes})` : ''}`]] : [];
  return {
    html: `${entete(soi ? 'Membres' : 'Relations', { retour: soi ? '#/club' : `#/membre/${cible}` })}<div class="contenu">
      ${soi ? `<div class="segment" role="tablist">${onglets.map(([o, l]) => `<a href="#/relations/${o}" ${o === onglet ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</div>` : `<h2 class="section">${onglet === 'abonnes' ? 'Abonnés' : 'Abonnements'}</h2>`}
      ${onglet === 'recherche' ? '<input type="search" placeholder="Nom d’un membre (2 lettres au moins)" data-q aria-label="Rechercher un membre">' : ''}
      <ul class="liste bloc compact" data-liste>${onglet === 'recherche' ? '<li class="doux petit" style="padding:10px 0">Recherche les membres RUNAX par leur nom. Les comptes que tu as bloqués, ou qui t’ont bloqué, n’apparaissent pas.</li>' : chargement()}</ul>
    </div>`,
    async apres(r) {
      const liste = r.querySelector('[data-liste]');
      async function charger() {
        try {
          if (onglet === 'demandes') {
            const d = await api('/api/demandes');
            liste.innerHTML = d.length ? d.map((m) => ligne(m, `<button class="btn petit" data-dec="accepter" data-id="${m.id}">Accepter</button><button class="btn petit contour" data-dec="refuser" data-id="${m.id}">Refuser</button>`)).join('')
              : `<li>${vide('vous', 'Aucune demande', 'Quand ton profil est privé, les personnes qui veulent te suivre apparaissent ici.')}</li>`;
          } else if (onglet !== 'recherche') {
            const l = await api(`/api/membres/${cible}/${onglet}`);
            liste.innerHTML = l.length ? l.map((m) => ligne(m, m.relation ? boutonSuivre(m) + (soi && onglet === 'abonnes' ? `<button class="btn petit contour" data-retirer="${m.id}">Retirer</button>` : '') : '')).join('')
              : `<li>${vide('vous', onglet === 'abonnes' ? 'Aucun abonné' : 'Aucun abonnement', soi ? 'Recherche des membres pour les suivre.' : '')}</li>`;
          }
        } catch (e) { liste.innerHTML = `<li>${erreurBloc(e, false)}</li>`; }
      }
      await charger();
      let minut;
      r.querySelector('[data-q]')?.addEventListener('input', (e) => {
        clearTimeout(minut);
        const q = e.target.value.trim();
        minut = setTimeout(async () => {
          if (q.length < 2) return;
          try {
            const res = await api(`/api/membres?q=${encodeURIComponent(q)}`);
            liste.innerHTML = res.length ? res.map((m) => ligne(m, boutonSuivre(m))).join('') : '<li class="doux petit" style="padding:10px 0">Aucun membre trouvé.</li>';
          } catch (err) { toast(err.message, 'erreur'); }
        }, 300);
      });
      brancherSuivre(r, () => { if (onglet === 'recherche') r.querySelector('[data-q]').dispatchEvent(new Event('input')); else charger(); });
      r.addEventListener('click', async (e) => {
        const d = e.target.closest('[data-dec]');
        const ret = e.target.closest('[data-retirer]');
        try {
          if (d) { await api(`/api/demandes/${d.dataset.id}`, { methode: 'POST', corps: { decision: d.dataset.dec } }); await chargerMoi(); toast(d.dataset.dec === 'accepter' ? 'Demande acceptée.' : 'Demande refusée.'); charger(); }
          if (ret) { await api(`/api/abonnes/${ret.dataset.retirer}`, { methode: 'DELETE' }); toast('Abonné retiré.'); charger(); }
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
