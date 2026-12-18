// Aide, limites connues et contact.

import { etat } from '../etat.mjs';
import { entete, esc, icone } from '../ui.mjs';
import { sourceGps } from '../gps.mjs';

const Q = [
  ['Comment BENEX ATHLETIC mesure-t-il ma sortie ?', 'Avec le GPS de ton téléphone. Les positions trop imprécises (plus de 50 m) et les sauts impossibles sont rejetés. Si le signal manque plus de 20 secondes, la distance de ce passage n’est pas comptée et la perte est indiquée dans le résumé.'],
  ['Pourquoi garder l’écran allumé ?', 'Dans un navigateur, le téléphone peut suspendre le GPS quand l’écran se verrouille ou que tu changes d’application, surtout sur iPhone. BENEX ATHLETIC le détecte et le signale. L’application native lève cette limite.'],
  ['Que se passe-t-il sans réseau ?', 'La sortie est enregistrée et gardée sur ton téléphone, puis envoyée automatiquement au retour du réseau. Le fond de carte, lui, a besoin du réseau.'],
  ['Qu’est-ce qu’une sortie incomplète ?', 'Une sortie trop courte, avec une longue perte de signal ou une interruption de l’application. Elle compte dans ton volume, jamais dans tes records.'],
  ['Qui voit mes sorties ?', 'Par défaut, toi seul. À la fin de chaque sortie tu choisis : privé, Club BENEX ATHLETIC ou membres BENEX ATHLETIC. Le début et la fin du tracé sont masqués pour les autres (200 m par défaut).'],
  ['Qui est Alex ?', 'Alex est l’assistant IA de BENEX ATHLETIC : une intelligence artificielle, gratuite, qui explique ton plan et te donne des repères. Ce n’est pas un coach humain. Le coaching BENEX ATHLETIC payant (Plan 49 $, Suivi avancé 109 $, Complet 199 $ CA par mois, taxes applicables en sus) est assuré par un coach humain. Le Club BENEX ATHLETIC est gratuit.'],
  ['Les allures de mon plan sont-elles validées ?', 'Non, sauf mention « Validé par » suivie du nom de ton coach BENEX ATHLETIC. Le plan gratuit est calculé par les règles BENEX ATHLETIC (« Plan IA actif ») ; les allures affichées sont des repères indicatifs. Seul un coach peut valider des allures cibles.'],
  ['Comment ajouter une course à mon plan ?', 'Entraînement → « Ajouter une compétition », ou demande-le à l’assistant. BENEX ATHLETIC montre un aperçu des séances et volumes qui changent ; rien ne change avant ta confirmation (ou la validation de ton coach BENEX ATHLETIC si tu es suivi). Signale la course au moins 14 jours avant pour un affûtage complet.'],
  ['Le journal de ressentis remplace-t-il un avis médical ?', 'Non. C’est une auto-évaluation pour suivre tes sensations. En cas de douleur forte, persistante ou qui s’aggrave, consulte un professionnel de santé.'],
];

export default async function vue() {
  const contact = etat.config?.contact;
  return {
    html: `${entete('Aide et contact', { retour: '#/vous' })}<div class="contenu">
      ${Q.map(([q, r]) => `<details class="bloc compact"><summary><strong>${esc(q)}</strong></summary><p class="petit" style="margin-top:8px">${esc(r)}</p></details>`).join('')}
      <section class="bloc"><h3>Limites de cette version</h3><ul class="petit" style="margin-left:18px">
        <li>Version ${sourceGps() === 'native' ? 'native' : 'web'} : ${sourceGps() === 'native' ? 'suivi en arrière-plan par l’extension native.' : 'pas de suivi GPS fiable écran verrouillé.'}</li>
        <li>Montres et applications de santé : non connectées (voir Appareils et santé).</li>
        <li>Notifications sur l’écran verrouillé : non disponibles.</li>
        <li>Le dessin de parcours relie les points en ligne droite, sans suivre les rues.</li>
        <li>Annonces vocales : dépendent de la voix installée sur ton appareil.</li></ul></section>
      <section class="bloc"><h3>Contacter BENEX ATHLETIC</h3>
        ${contact ? `<p class="petit">Écris à l’équipe BENEX ATHLETIC. Réponse selon la disponibilité de l’équipe : il n’y a pas de service d’assistance permanent.</p><a class="btn secondaire" href="mailto:${esc(contact)}">${icone('commentaire')} ${esc(contact)}</a>` : '<p class="petit doux">Aucune adresse de contact n’est configurée.</p>'}
        <p class="petit doux">La messagerie avec un coach dans l’application n’est pas encore en service.</p></section>
      <section class="bloc compact"><h3>Documents légaux</h3><ul class="liste">
        ${[['conditions', 'Conditions d’utilisation'], ['confidentialite', 'Politique de confidentialité'], ['remboursement', 'Annulation et remboursement']].map(([k, l]) => `<li><a class="element" href="#/legal/${k}"><span class="ico">${icone('info')}</span><span class="flex1">${l}</span>${icone('chevron', 'chevron')}</a></li>`).join('')}
      </ul></section>
    </div>`,
  };
}
