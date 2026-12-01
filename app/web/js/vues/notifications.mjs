// Notifications dans l'application (réactions, commentaires, Club, événements, plan).

import { api } from '../api.mjs';
import { etat } from '../etat.mjs';
import { entete, esc, vide, erreurBloc } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue() {
  let liste;
  try { liste = await api('/api/notifications'); } catch (e) { return { html: `${entete('Notifications', { retour: '#/accueil' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  if (liste.some((n) => !n.lu)) { api('/api/notifications/lues', { methode: 'POST' }).catch(() => {}); etat.moi.notificationsNonLues = 0; }
  return {
    html: `${entete('Notifications', { retour: '#/accueil' })}<div class="contenu">
      ${liste.length ? `<ul class="liste bloc compact">${liste.map((n) => `<li><a class="element" href="${esc(n.lien || '#/accueil')}"><span class="flex1">${n.lu ? '' : '<strong>• </strong>'}${esc(n.texte)}<br><span class="tres-petit doux">${F.dateCourte(n.creeLe)} ${F.heure(n.creeLe)}</span></span></a></li>`).join('')}</ul>`
        : `<div class="bloc">${vide('cloche', 'Aucune notification', 'Les réactions, commentaires et nouvelles du Club apparaîtront ici.')}</div>`}
      <p class="tres-petit doux">Ces notifications s’affichent dans l’application. Les notifications sur l’écran verrouillé demandent l’application native ou un service d’envoi configuré (voir Réglages).</p>
    </div>`,
  };
}
