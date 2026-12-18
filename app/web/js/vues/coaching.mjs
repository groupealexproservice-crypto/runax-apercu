// « Coaching BENEX ATHLETIC » (coach humain, jamais Alex, qui est l'assistant IA) : présentation des offres (montants documentés, contenus à confirmer),
// différence gratuit / payant, état du suivi. L'achat se fait dans la boutique Shopify BENEX ATHLETIC existante ;
// le serveur active le suivi à la réception du webhook signé « commande payée ». Tant que la boutique
// n'est pas reliée (secret et SKU absents), l'activation se fait en mode test par l'équipe BENEX ATHLETIC.
// Dans l'application native, aucun lien d'achat n'est affiché (règles des magasins à confirmer).

import { api } from '../api.mjs';
import { etat, chargerPlan } from '../etat.mjs';
import { entete, esc, icone, toast, visuel } from '../ui.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue() {
  await chargerPlan({ forcer: true }).catch(() => null);
  let fil = await api('/api/coaching/fil').catch(() => ({ statut: 'gratuit', messages: [] }));
  const coachNom = etat.planMeta?.coachNom || etat.config?.coachNom || 'Coach BENEX ATHLETIC';
  const coaching = etat.planMeta?.coaching || { statut: 'gratuit' };
  const offres = etat.config?.offres || [];
  const taxes = etat.config?.mentionTaxes || 'taxes applicables en sus';
  const prix = (o) => (o.prix ? `${o.prix} $ CA / ${o.periode}, ${taxes}` : o.prixListe?.length ? `${o.prixListe.join(' $, ')} $ CA, ${taxes}` : o.prixMax ? `${o.prixMax} $ CA au plus, ${taxes}` : 'À confirmer');
  const formules = offres.filter((o) => o.type === 'coaching');
  const formation = offres.find((o) => o.type === 'formation');
  const paiement = etat.config?.paiement || { actif: false, liens: {} };
  const natif = !!window.Capacitor?.isNativePlatform?.();
  const lienAchat = (o) => (paiement.actif && !natif ? paiement.liens?.[o.formule] : null);
  function blocFil() {
    const bulles = (fil.messages || []).map((m) => `<div class="bulle ${m.role === 'coach' ? 'coach' : m.role === 'assistant' ? 'assistant' : 'athlete'}"><span class="auteur">${esc(m.signature || 'Toi')}</span>${esc(m.texte).replace(/\n/g, '<br>')}<br><span class="tres-petit">${F.dateHeure(m.creeLe)}</span></div>`).join('');
    return `<div class="fil-discussion" data-bulles>${bulles || '<p class="petit doux">Aucun message pour l’instant. Ton coach reçoit une notification et un courriel ; il te répond ici.</p>'}</div>
      ${fil.peutEcrire ? '<form class="pile" data-ecrire><textarea name="texte" rows="3" maxlength="2000" required placeholder="Ta question, ton ressenti, ta prochaine course…" aria-label="Message au coach"></textarea><button class="btn" type="submit">Envoyer</button></form>' : ''}`;
  }

  return {
    apres(r) {
      r.addEventListener('submit', async (e) => {
        if (!e.target.matches('[data-ecrire]')) return;
        e.preventDefault();
        const b = e.target.querySelector('[type=submit]');
        b.disabled = true;
        try {
          await api('/api/coaching/fil', { methode: 'POST', corps: { texte: new FormData(e.target).get('texte'), cle: `coach-${crypto.randomUUID()}` } });
          fil = await api('/api/coaching/fil');
          r.querySelector('[data-fil-coach]').innerHTML = `<h2 class="section">Écrire à ${esc(coaching.coach || coachNom)}</h2>${blocFil()}`;
          toast('Message envoyé.');
        } catch (err) { toast(err.message, 'erreur'); b.disabled = false; }
      });
    },
    html: `${entete('Coaching BENEX ATHLETIC', { retour: '#/entrainement' })}<div class="contenu pile">
      ${coaching.statut === 'actif'
    ? `<section class="vedette pile"><h3>Ton suivi est actif</h3><p>${coaching.coach ? `${esc(coaching.coach)} suit ton dossier : il valide la version exacte de tes changements de plan et précise tes allures.` : 'Paiement confirmé : l’équipe BENEX ATHLETIC t’assigne ton coach.'}</p>${coaching.fin ? `<p class="petit">Payé jusqu’au ${F.jourIso(new Date(coaching.fin).toISOString().slice(0, 10))}. Sans renouvellement, le suivi s’arrête ; ton plan et ton historique restent à toi.</p>` : coaching.source === 'test' ? '<p class="petit"><span class="etiquette test">Mode test</span> Suivi activé par l’équipe BENEX ATHLETIC, sans paiement.</p>' : ''}<a class="btn" href="#/entrainement">Voir mon plan</a></section>
      <section class="bloc pile" data-fil-coach><h2 class="section">Écrire à ${esc(coaching.coach || coachNom)}</h2>${blocFil()}</section>`
    : fil.messages?.length ? `<section class="bloc pile"><h2 class="section">Historique avec ton coach</h2>${blocFil()}<p class="petit doux">Ton suivi est terminé : l’historique reste consultable, sans nouveaux messages.</p></section>`
    : visuel('coach', `<h3>Un coach humain derrière ton plan</h3><p>Ton coach BENEX ATHLETIC consulte ton dossier, donne son avis, décide de tes objectifs et de tes allures, ajuste et valide ton plan.</p>`, { hauteur: 250 })}
      <table class="tableau"><thead><tr><th>Gratuit · Alex, assistant IA</th><th>Payant · Coaching BENEX ATHLETIC (coach humain)</th></tr></thead><tbody>
        <tr><td>Plan calculé après le questionnaire, discussion, explications, ajustements avec aperçu.</td><td>Ton coach consulte le dossier autorisé, donne son avis et valide le plan.</td></tr>
        <tr><td>« Plan IA actif » et « Repère indicatif ».</td><td>Messages signés « coach » et mention « Validé par » suivie du nom de ton coach.</td></tr>
        <tr><td>GPS, historique, progression, communauté.</td><td>Fil privé, notifications par courriel, compte rendu de suivi (selon la formule).</td></tr></tbody></table>
      <h2 class="section">Offres</h2>
      ${formules.map((o) => `<div class="bloc pile"><div class="ligne espace"><strong>Coaching · ${esc(o.libelle)}</strong><span class="etiquette">${esc(prix(o))}</span></div>
        <p class="petit doux">${o.formule === 'personnalise' ? 'Ton coach étudie ton dossier, adapte ton plan et répond dans ta messagerie privée.' : 'Modalités de suivi à confirmer avant la vente.'}</p>
        ${lienAchat(o) && coaching.statut !== 'actif' ? `<a class="btn" href="${esc(lienAchat(o))}" target="_blank" rel="noopener">Souscrire dans la boutique BENEX ATHLETIC</a>` : ''}</div>`).join('')}
      ${formation ? `<div class="bloc pile"><div class="ligne espace"><strong>Formations</strong><span class="etiquette">${esc(prix(formation))}</span></div><p class="petit doux">Offre distincte du coaching. Prix par formation et modalités à confirmer.</p></div>` : ''}
      ${paiement.actif
    ? `<p class="message info petit">${icone('info')} Le paiement se fait dans la boutique BENEX ATHLETIC, qui affiche taxes, renouvellement et conditions d’annulation avant l’achat. Utilise la même adresse courriel que ton compte BENEX ATHLETIC${etat.moi?.courriel ? ` (${esc(etat.moi.courriel)})` : ''}, confirmée : ton suivi s’active dès que la boutique confirme le paiement.${natif ? ' L’achat ne se fait pas dans l’application mobile.' : ''}</p>`
    : `<p class="message info petit">${icone('info')} La boutique n’est pas encore reliée à l’application : pour un essai, l’équipe BENEX ATHLETIC active le suivi en mode test. Taxes, renouvellement et conditions d’annulation seront affichés avant tout achat.</p>`}
      <a class="btn contour" href="#/aide">Contacter BENEX ATHLETIC</a>
    </div>`,
  };
}
