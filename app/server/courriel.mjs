// Envoi des courriels. Mode « console » : rien n'est envoyé, le message est écrit
// dans la sortie du serveur (développement seulement). Mode « resend » : envoi réel par l'API Resend,
// en texte et en HTML au thème Zénith (courriel-gabarit.mjs).
import { htmlCourriel } from './courriel-gabarit.mjs';

export function creerCourrier(conf, journal = console) {
  return async function envoyer({ a, objet, texte, cle }) {
    if (conf.courriel.mode === 'console') {
      journal.log(`[courriel non envoyé — mode console] À : ${a}\nObjet : ${objet}\n${texte}\n`);
      return { envoye: false };
    }
    const r = await fetch(conf.courriel.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${conf.courriel.cle}`, 'Content-Type': 'application/json', ...(cle ? { 'Idempotency-Key': cle } : {}) },
      body: JSON.stringify({ from: conf.courriel.expediteur, to: [a], subject: objet, text: texte, html: htmlCourriel({ objet, texte, contact: conf.contact }) }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw new Error(`Envoi du courriel refusé (${r.status}).`);
    return { envoye: true };
  };
}
