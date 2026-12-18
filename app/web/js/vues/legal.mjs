// Pages légales (conditions d'utilisation, confidentialité, remboursement) au thème Zénith.
// Les textes officiels ne sont PAS encore validés par un juriste : tant que TEXTES[doc] est vide,
// la page l'indique honnêtement et donne le contact. Aucun brouillon n'est publié ici.

import { etat } from '../etat.mjs';
import { entete, esc, icone } from '../ui.mjs';

const DOCS = {
  conditions: { titre: 'Conditions d’utilisation', court: 'Conditions' },
  confidentialite: { titre: 'Politique de confidentialité', court: 'Confidentialité' },
  remboursement: { titre: 'Annulation et remboursement', court: 'Remboursement' },
};
// Texte HTML validé à insérer ici après relecture juridique (titres h2, paragraphes, listes, tableaux).
const TEXTES = { conditions: '', confidentialite: '', remboursement: '' };

export default async function vue(params) {
  const doc = DOCS[params.doc] ? params.doc : 'conditions';
  const d = DOCS[doc];
  const contact = etat.config?.contact || 'contact@runax.ca';
  const retour = etat.moi?.connecte ? '#/aide' : '#/compte/inscription';
  return {
    titre: d.titre,
    html: `${entete(d.titre, { retour })}<div class="contenu">
      <nav class="segment" aria-label="Documents légaux">${Object.entries(DOCS).map(([k, v]) => `<a href="#/legal/${k}" ${k === doc ? 'aria-current="page"' : ''}>${esc(v.court)}</a>`).join('')}</nav>
      ${TEXTES[doc] ? `<article class="bloc texte-legal">${TEXTES[doc]}</article>` : `
      <section class="bloc texte-legal en-preparation" aria-labelledby="leg-t">
        <span class="pastille-ico">${icone('info')}</span>
        <h2 id="leg-t">Version officielle en préparation</h2>
        <p>Ce document est en cours de relecture juridique. Il sera publié ici, daté et versionné, avant l’ouverture publique de BENEX ATHLETIC.</p>
        <p>Une question sur tes données ou sur ces règles d’ici là ? Écris-nous : <a href="mailto:${esc(contact)}">${esc(contact)}</a>.</p>
      </section>`}
    </div>`,
  };
}
