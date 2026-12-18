// Signalement commun (sortie, commentaire, membre, message, discussion) : motif guidé, envoi à l'équipe BENEX ATHLETIC,
// et messages clairs pour les refus du serveur (contenu plus visible, propre contenu, trop de signalements).
import { api } from './api.mjs';
import { dialogue, toast, esc } from './ui.mjs';

const MOTIFS = ['Harcèlement ou propos haineux', 'Contenu inapproprié', 'Arnaque ou indésirable', 'Atteinte à la vie privée'];
const NOMS = { activite: 'cette sortie', commentaire: 'ce commentaire', membre: 'ce compte', message: 'ce message', discussion: 'ce message' };

/** Message lisible pour une erreur de signalement (404, 400, 429). */
export function messageSignalement(err) {
  if (err?.statut === 429 || err?.code === 'trop_de_signalements') return 'Tu as envoyé beaucoup de signalements : réessaie un peu plus tard. Les précédents sont bien reçus.';
  if (err?.code === 'propre_contenu') return 'Tu ne peux pas signaler ton propre contenu : tu peux le supprimer.';
  if (err?.statut === 404) return 'Ce contenu n’est plus visible (retiré, devenu privé ou supprimé) : rien à signaler.';
  if (err?.code === 'motif_requis') return 'Choisis ou écris une raison.';
  return err?.message || 'Le signalement n’a pas pu être envoyé.';
}

/** Ouvre la fenêtre de signalement ; renvoie true si le signalement est transmis. */
export async function signaler(type, id) {
  const motif = await dialogue(`<h2>Signaler ${esc(NOMS[type] || 'ce contenu')}</h2>
    <p class="petit doux">L’équipe BENEX ATHLETIC reçoit une copie du contenu au moment du signalement. La personne n’est pas prévenue.</p>
    <form class="pile" data-signalement>
      <fieldset class="pile" style="gap:8px"><legend class="petit"><strong>Raison</strong></legend>
        ${MOTIFS.map((m, i) => `<label class="option"><input type="radio" name="m" value="${esc(m)}"${i ? '' : ''}><span>${esc(m)}</span></label>`).join('')}
        <label class="option"><input type="radio" name="m" value="autre"><span>Autre</span></label></fieldset>
      <div class="champ"><label for="sig-detail">Précisions (facultatif)</label><textarea id="sig-detail" maxlength="250" placeholder="Ce qui pose problème"></textarea></div>
      <p class="message erreur" data-sig-err hidden role="alert"></p>
      <button class="btn" type="button" data-ok>Envoyer à l’équipe BENEX ATHLETIC</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
  { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', () => {
    const choix = d.querySelector('[name=m]:checked')?.value;
    const detail = d.querySelector('#sig-detail').value.trim();
    const texte = choix && choix !== 'autre' ? `${choix}${detail ? ` — ${detail}` : ''}` : detail;
    if (!texte) { const z = d.querySelector('[data-sig-err]'); z.textContent = 'Choisis une raison ou écris quelques mots.'; z.hidden = false; return; }
    fermer(texte.slice(0, 300));
  }) });
  if (!motif) return false;
  try {
    await api('/api/signalements', { methode: 'POST', corps: { type, id, motif } });
    toast('Merci : le signalement a été transmis à l’équipe BENEX ATHLETIC.', 'succes');
    return true;
  } catch (err) { toast(messageSignalement(err), 'erreur'); return false; }
}
