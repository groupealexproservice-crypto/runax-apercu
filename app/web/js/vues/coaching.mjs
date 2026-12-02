// « Coaching avec Alex » : présentation des offres (montants documentés, contenus à confirmer),
// différence gratuit / payant, état du suivi. Le paiement n'est pas branché : l'activation se fait
// en mode test par l'équipe RUNAX, jusqu'au choix du prestataire de paiement.

import { etat, chargerPlan } from '../etat.mjs';
import { entete, esc, icone } from '../ui.mjs';

export default async function vue() {
  await chargerPlan({ forcer: true }).catch(() => null);
  const coachNom = etat.planMeta?.coachNom || etat.config?.coachNom || 'Alex';
  const coaching = etat.planMeta?.coaching || { statut: 'gratuit' };
  const offres = etat.config?.offres || [];
  const prix = (o) => (o.prix ? `${o.prix} $ CA / ${o.periode}` : o.prixMax ? `${o.prixMax} $ CA au plus` : 'À confirmer');
  const formules = offres.filter((o) => o.type === 'coaching');
  const formation = offres.find((o) => o.type === 'formation');
  return {
    html: `${entete(`Coaching avec ${coachNom}`, { retour: '#/entrainement' })}<div class="contenu pile">
      ${coaching.statut === 'actif'
    ? `<section class="vedette pile"><h3>Ton suivi est actif</h3><p>${esc(coaching.coach || coachNom)} suit ton dossier : il valide la version exacte de tes changements de plan et précise tes allures.</p><a class="btn" href="#/entrainement">Voir mon plan</a></section>`
    : `<section class="vedette pile"><h3>Un humain derrière ton plan</h3><p>${esc(coachNom)} consulte ton dossier, donne son avis, décide de tes objectifs et de tes allures, ajuste et valide ton plan.</p></section>`}
      <table class="tableau"><thead><tr><th>Gratuit · Assistant RUNAX</th><th>Payant · Coaching avec ${esc(coachNom)}</th></tr></thead><tbody>
        <tr><td>Plan calculé après le questionnaire, discussion, explications, ajustements avec aperçu.</td><td>${esc(coachNom)} consulte le dossier autorisé, donne son avis et valide le plan.</td></tr>
        <tr><td>« Plan IA actif » et « Repère indicatif ».</td><td>« ${esc(coachNom)} · coach » et « Validé par ${esc(coachNom)} ».</td></tr>
        <tr><td>GPS, historique, progression, communauté.</td><td>Fil privé, notifications par courriel, compte rendu de suivi (selon la formule).</td></tr></tbody></table>
      <h2 class="section">Offres</h2>
      ${formules.map((o, i) => `<div class="bloc pile"><div class="ligne espace"><strong>Coaching · formule ${i + 1}</strong><span class="etiquette">${prix(o)}</span></div>
        <p class="petit doux">Nom, nombre de bilans, fréquence du suivi, délai de réponse, services inclus et capacité : à confirmer par RUNAX avant la vente.</p></div>`).join('')}
      ${formation ? `<div class="bloc pile"><div class="ligne espace"><strong>Formations</strong><span class="etiquette">${prix(formation)}</span></div><p class="petit doux">Offre distincte du coaching. Prix par formation et modalités à confirmer.</p></div>` : ''}
      <p class="message info petit">${icone('info')} Le paiement n’est pas encore branché dans l’application : pour un essai, l’équipe RUNAX active le suivi en mode test. Taxes, renouvellement et conditions d’annulation seront affichés avant tout achat.</p>
      <a class="btn contour" href="#/aide">Contacter RUNAX</a>
    </div>`,
  };
}
