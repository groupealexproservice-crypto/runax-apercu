// Envoi des courriels. Mode « console » : rien n'est envoyé, le message est écrit
// dans la sortie du serveur (développement seulement). Mode « resend » : envoi réel par l'API Resend.

export function creerCourrier(conf, journal = console) {
  return async function envoyer({ a, objet, texte }) {
    if (conf.courriel.mode === 'console') {
      journal.log(`[courriel non envoyé — mode console] À : ${a}\nObjet : ${objet}\n${texte}\n`);
      return { envoye: false };
    }
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${conf.courriel.cle}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: conf.courriel.expediteur, to: [a], subject: objet, text: texte }),
    });
    if (!r.ok) throw new Error(`Envoi du courriel refusé (${r.status}).`);
    return { envoye: true };
  };
}
