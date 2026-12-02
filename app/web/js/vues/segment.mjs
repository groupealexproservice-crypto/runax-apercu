// Page d'un segment : carte, distance, record personnel, classement (sorties visibles seulement),
// historique de mes passages, gestion (renommer, rendre privé, supprimer).
import { api } from '../api.mjs';
import { etat, unites } from '../etat.mjs';
import { entete, esc, erreurBloc, toast, confirmer, avatar, vide, icone } from '../ui.mjs';
import { creerCarte } from '../carte.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue({ id }) {
  let s;
  try { s = await api(`/api/troncons/${encodeURIComponent(id)}`); } catch (e) { return { html: `${entete('Segment', { retour: '#/segments' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const u = unites();
  const allure = (ms) => (s.distanceM ? F.allure(ms / 1000 / (s.distanceM / 1000)) : '—');
  let carte = null;
  return {
    html: `${entete(s.nom, { retour: '#/segments' })}<div class="contenu">
      <div class="carte haute" data-carte></div>
      <section class="vedette" style="--couleur:#ff4f86"><span class="tres-petit" style="letter-spacing:.1em;text-transform:uppercase;font-weight:800">Segment ${s.public ? 'partagé' : 'privé'}</span>
        <h3 style="font-size:26px">${esc(s.nom)}</h3>
        <div class="stats"><div class="stat"><div class="l">Distance</div><div class="v">${F.distanceValeur(s.distanceM, u)}<small>${F.uniteDistance(u)}</small></div></div>
          <div class="stat"><div class="l">Mon record</div><div class="v">${s.monRecordMs ? F.duree(s.monRecordMs) : '—'}</div></div>
          <div class="stat"><div class="l">Passages</div><div class="v">${s.mesEfforts.length}</div></div></div>
        <p class="petit">Créé par ${esc(s.createur.nom)} · ${F.dateLongue(s.creeLe)}</p></section>
      <section class="bloc pile"><h2 class="section">Classement</h2>
        ${s.classement.length ? `<table class="tableau"><thead><tr><th>Rang</th><th>Athlète</th><th>Temps</th><th>Allure</th></tr></thead><tbody>
          ${s.classement.map((c) => `<tr${c.moi ? ' class="moi"' : ''}><td>${c.rang}</td><td><a href="#/activite/${c.activiteId}" class="ligne" style="text-decoration:none;color:inherit;gap:8px">${avatar(c.athlete)}${esc(c.athlete.nom)}</a></td><td>${F.duree(c.dureeMs)}</td><td class="petit">${allure(c.dureeMs)}</td></tr>`).join('')}</tbody></table>`
          : vide('drapeau', 'Pas encore de temps', 'Le premier passage enregistré apparaîtra ici.')}
        <p class="tres-petit doux">Seuls les passages de sorties que tu peux voir figurent ici (sorties publiées, selon leur visibilité). Temps écoulé entre le début et la fin du segment, mesuré par le GPS de chaque téléphone.</p></section>
      <section class="bloc pile"><h2 class="section">Mes passages</h2>
        ${s.mesEfforts.length ? `<ul class="liste">${s.mesEfforts.map((e) => `<li><a class="element" href="#/activite/${e.activiteId}"><span class="flex1">${F.dateHeure(e.le)}</span><strong>${F.duree(e.dureeMs)}</strong>${e.dureeMs === s.monRecordMs ? '<span class="etiquette ok">Record</span>' : ''}${icone('chevron', 'chevron')}</a></li>`).join('')}</ul>` : '<p class="petit doux">Aucun passage pour l’instant : il sera détecté automatiquement dans tes prochaines sorties.</p>'}</section>
      ${s.proprietaire ? `<section class="bloc pile"><h2 class="section">Gérer</h2>
        ${s.public ? '<button class="btn contour" data-action="prive">Rendre privé (retirer le partage)</button>' : '<p class="petit doux">Segment privé : visible par toi seulement. Pour le partager, crée-le à nouveau depuis une sortie en cochant « Partager ».</p>'}
        <button class="btn danger" data-action="supprimer">Supprimer le segment</button></section>` : ''}
    </div>`,
    apres(r) {
      carte = creerCarte(r.querySelector('[data-carte]'));
      carte.surligner(s.points);
      carte.ajuster([s.points]);
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action]');
        if (!b) return;
        try {
          if (b.dataset.action === 'prive') { await api(`/api/troncons/${s.id}`, { methode: 'PATCH', corps: { public: false } }); toast('Le segment est maintenant privé.'); window.dispatchEvent(new HashChangeEvent('hashchange')); }
          if (b.dataset.action === 'supprimer') {
            if (!(await confirmer('Supprimer ce segment ?', 'Le segment, son classement et l’historique des passages sont supprimés. Tes sorties ne changent pas.', { oui: 'Supprimer', danger: true }))) return;
            await api(`/api/troncons/${s.id}`, { methode: 'DELETE' }); toast('Segment supprimé.'); location.hash = '#/segments';
          }
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
    detruire() { carte?.detruire(); },
  };
}
