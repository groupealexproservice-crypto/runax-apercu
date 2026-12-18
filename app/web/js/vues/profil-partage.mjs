// Profil ouvert par un lien partagé : page publique, sans connexion. Rien d'autre que les
// éléments choisis par la personne ; un lien retiré ou un profil devenu privé n'affiche rien.

import { api } from '../api.mjs';
import { entete, esc, erreurBloc } from '../ui.mjs';
import { SPORTS } from '../../../shared/sports.mjs';
import { objectif } from '../../../shared/plan.mjs';

export default async function vue({ jeton }) {
  let p;
  try { p = await api(`/api/p/${encodeURIComponent(jeton)}`); } catch (e) { return { sansNav: true, html: `${entete('Profil BENEX ATHLETIC')}<div class="contenu">${erreurBloc(e, false)}<a class="btn" href="#/bienvenue">Découvrir BENEX ATHLETIC</a></div>` }; }
  return {
    sansNav: true,
    html: `${entete('Profil BENEX ATHLETIC')}<div class="contenu pile">
      <section class="vedette pile"><h3 style="font-size:26px">${esc(p.nom)}</h3>${p.ville ? `<p>${esc(p.ville)}</p>` : ''}</section>
      ${p.bio ? `<p>${esc(p.bio)}</p>` : ''}
      ${p.sports.length ? `<div class="puces">${p.sports.map((s) => `<span class="etiquette">${esc(SPORTS.find((x) => x.id === s)?.libelle || s)}</span>`).join('')}</div>` : ''}
      ${p.objectifs.length ? `<p class="petit"><strong>Objectifs :</strong> ${p.objectifs.map((o) => esc(objectif(o)?.libelle || o)).join(', ')}</p>` : ''}
      <a class="btn" href="#/bienvenue">Rejoindre BENEX ATHLETIC</a>
    </div>`,
  };
}
