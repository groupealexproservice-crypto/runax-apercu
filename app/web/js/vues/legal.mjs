// Pages légales (accessibles sans compte) : confidentialité et conditions d'utilisation.
import { etat } from '../etat.mjs';
import { entete } from '../ui.mjs';
import { DOCUMENTS, STATUT_LEGAL, VERSION_LEGALE } from '../legal.mjs';

export default async function vue({ doc }) {
  const d = DOCUMENTS[doc] || DOCUMENTS.confidentialite;
  return {
    sansNav: !etat.moi,
    html: `${entete(d.titre, { retour: etat.moi ? '#/aide' : '#/bienvenue' })}<div class="contenu">
      <p class="message alerte petit">${STATUT_LEGAL}</p>
      <article class="bloc texte-legal">${d.texte(etat.config?.contact)}<p class="tres-petit doux">Version ${VERSION_LEGALE}</p></article>
      <p class="petit" style="text-align:center"><a href="#/legal/${doc === 'conditions' ? 'confidentialite' : 'conditions'}">${doc === 'conditions' ? DOCUMENTS.confidentialite.titre : DOCUMENTS.conditions.titre}</a></p>
    </div>`,
  };
}
