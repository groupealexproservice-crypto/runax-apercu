// Mes segments : ceux que j'ai créés et les segments partagés que j'ai parcourus, avec mon record.
import { api } from '../api.mjs';
import { unites } from '../etat.mjs';
import { entete, visuel, esc, erreurBloc, vide, icone } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue() {
  let liste;
  try { liste = await api('/api/troncons'); } catch (e) { return { html: `${entete('Segments', { retour: '#/vous' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const u = unites();
  const ligne = (t) => `<li><a class="element" href="#/segment/${t.id}"><span class="ico">${icone('drapeau')}</span><span class="flex1"><strong>${esc(t.nom)}</strong><br>
    <span class="doux petit">${F.distance(t.distanceM, u)} · ${t.public ? 'partagé' : 'privé'} · ${t.mesPassages} passage${t.mesPassages > 1 ? 's' : ''}</span></span>${t.monRecordMs ? `<strong>${F.duree(t.monRecordMs)}</strong>` : ''}${icone('chevron', 'chevron')}</a></li>`;
  return {
    html: `${entete('Segments', { retour: '#/vous' })}<div class="contenu">
      ${visuel('segments', '<h3>Tes portions de parcours</h3><p>Ton temps est noté à chaque passage complet.</p>', { hauteur: 160 })}
      <p class="petit doux">Un segment est une portion de parcours que tu choisis dans une de tes sorties (page de la sortie › Créer un segment). Chaque fois que tu le reparcours en entier, dans le même sens, ton temps est enregistré automatiquement.</p>
      ${liste.length ? `<section class="bloc compact"><ul class="liste">${liste.map(ligne).join('')}</ul></section>`
        : `<div class="bloc">${vide('drapeau', 'Aucun segment', 'Ouvre une de tes sorties avec un tracé GPS, puis « Créer un segment ».', '<a class="btn" href="#/historique" style="width:auto">Voir mes sorties</a>')}</div>`}
    </div>`,
  };
}
