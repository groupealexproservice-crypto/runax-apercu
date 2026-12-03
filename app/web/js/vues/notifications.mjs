// Notifications dans l'application (réactions, commentaires, Club, événements, plan).
// Lot S8 : pagination par curseur et regroupement (bravo / commentaires / réponses).

import { api } from '../api.mjs';
import { etat } from '../etat.mjs';
import { entete, esc, vide, erreurBloc } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

function ligne(n) {
  const compte = n.compte > 1
    ? `<span class="etiquette info" aria-label="${n.compte} notifications regroupées">${n.compte}</span>`
    : '';
  return `<li class="notif-item ${n.lu ? '' : 'non-lue'}">
    <a class="element" href="${esc(n.lien || '#/accueil')}">
      <span class="flex1">${n.lu ? '' : '<strong class="point-non-lu" aria-hidden="true">• </strong>'}${esc(n.texte)}
        <br><span class="tres-petit doux">${F.dateCourte(n.creeLe)} ${F.heure(n.creeLe)}</span></span>
      ${compte}
    </a></li>`;
}

function zoneSuite(curseur) {
  return curseur
    ? `<button class="btn contour" type="button" data-plus>Charger plus anciennes</button>`
    : '<p class="tres-petit doux centre">Fin des notifications</p>';
}

export default async function vue() {
  let page;
  try { page = await api('/api/notifications'); } catch (e) {
    return { html: `${entete('Notifications', { retour: '#/accueil' })}<div class="contenu">${erreurBloc(e)}</div>` };
  }
  const elements = page.elements || [];
  const ids = elements.flatMap((n) => n.ids || [n.id]);
  if (ids.length && elements.some((n) => !n.lu)) {
    api('/api/notifications/lues', { methode: 'POST', corps: { ids } }).then((r) => {
      if (etat.moi) etat.moi.notificationsNonLues = r.nonLues ?? 0;
    }).catch(() => {});
    if (etat.moi) etat.moi.notificationsNonLues = 0;
  }

  return {
    html: `${entete('Notifications', { retour: '#/accueil' })}<div class="contenu">
      ${elements.length
        ? `<ul class="liste bloc compact notif-liste" data-liste>${elements.map(ligne).join('')}</ul>
           <div class="fin-fil" data-suite>${zoneSuite(page.curseur)}</div>`
        : `<div class="bloc">${vide('cloche', 'Aucune notification', 'Les réactions, commentaires et nouvelles du Club apparaîtront ici.')}</div>`}
      <p class="tres-petit doux">Ces notifications s’affichent dans l’application. Plusieurs réactions ou commentaires sur la même sortie sont regroupés. Les notifications sur l’écran verrouillé demandent l’application native ou un service d’envoi configuré (voir Réglages).</p>
    </div>`,
    apres(racine) {
      let curseur = page.curseur;
      const brancher = () => {
        const btn = racine.querySelector('[data-plus]');
        if (!btn) return;
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            const suite = await api(`/api/notifications?curseur=${encodeURIComponent(curseur)}`);
            racine.querySelector('[data-liste]').insertAdjacentHTML('beforeend', (suite.elements || []).map(ligne).join(''));
            curseur = suite.curseur;
            const zone = racine.querySelector('[data-suite]');
            zone.innerHTML = zoneSuite(curseur);
            brancher();
          } catch (err) {
            btn.disabled = false;
            racine.querySelector('[data-suite]')?.insertAdjacentHTML('beforebegin', erreurBloc(err, false));
          }
        });
      };
      brancher();
    },
  };
}
