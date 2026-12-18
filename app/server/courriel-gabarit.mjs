// Gabarit HTML des courriels BENEX ATHLETIC au thème « Zénith » (sombre, accent lime), sans image ni ressource
// externe : le lettrage BENEX ATHLETIC est du texte, les styles sont en ligne (compatibilité des messageries).
// La version texte reste envoyée telle quelle ; le HTML n'en est qu'une mise en forme fidèle.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const URL_RE = /(https?:\/\/[^\s<]+)/g;
const P = 'margin:0 0 16px;font-size:16px;line-height:1.6;color:#d4dbd1';

const para = (t) => `<p style="${P}">${esc(t).replace(URL_RE, (u) => `<a href="${u}" style="color:#c8f03c">${u}</a>`).replace(/\n/g, '<br>')}</p>`;
const bouton = (url, lib) => `<div style="margin:6px 0 22px"><a href="${esc(url)}" style="display:inline-block;background:#c8f03c;color:#0b0f06;font-weight:800;font-size:16px;line-height:1.3;text-decoration:none;padding:15px 26px;border-radius:999px">${esc(lib)}</a>
  <p style="margin:12px 0 0;font-size:12px;line-height:1.5;color:#a0aa9d">Si le bouton ne fonctionne pas, copie ce lien : <span style="color:#d4dbd1;word-break:break-all">${esc(url)}</span></p></div>`;

const libelleAction = (url) => (/verifier/.test(url) ? 'Confirmer mon courriel' : /reinitialiser/.test(url) ? 'Choisir un nouveau mot de passe' : /oubli/.test(url) ? 'Récupérer mon mot de passe'
  : /#\/coach$/.test(url) ? 'Ouvrir mon tableau de bord' : /coaching/.test(url) ? 'Ouvrir mon coaching' : 'Ouvrir BENEX ATHLETIC');

/** Met en forme le texte du courriel : paragraphes, liens cliquables ; le premier lien placé seul en fin de bloc devient un bouton. */
export function htmlCourriel({ objet, texte, contact = 'contact@runax.ca' }) {
  let bouton1 = false;
  const corps = String(texte || '').split(/\n{2,}/).map((bloc) => {
    const lignes = bloc.trim().split('\n');
    const m = !bouton1 && lignes[lignes.length - 1].match(/^(.*?)\s*:?\s*(https?:\/\/\S+)$/);
    if (!m) return para(bloc);
    bouton1 = true;
    const avant = lignes.slice(0, -1);
    // Libellé : la consigne qui précède le lien sur la même ligne (« Réponds dans BENEX ATHLETIC : … »),
    // sinon un libellé d'action selon la destination ; le texte d'annonce reste un paragraphe.
    // Consigne longue (une phrase entière) : elle reste un paragraphe et le bouton prend un libellé court.
    const consigne = m[1].trim();
    const court = consigne && consigne.length <= 45;
    const texteAvant = [...avant, ...(consigne && !court ? [`${consigne}.`.replace(/[.:]+\.$/, '.')] : [])];
    return (texteAvant.length ? para(texteAvant.join('\n')) : '') + bouton(m[2], court ? consigne : libelleAction(m[2]));
  }).join('');
  return `<!doctype html><html lang="fr-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="dark light"><title>${esc(objet)}</title></head>
<body style="margin:0;padding:0;background:#070908">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#070908"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#0f1311;border:1px solid #232b26;border-radius:22px;font-family:Inter,-apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<tr><td style="padding:28px 32px 6px"><span style="font-size:22px;font-weight:900;font-style:italic;letter-spacing:.02em;color:#f2f6ee">BENEX ATHLETIC</span>
  <span style="display:block;margin-top:6px;font-size:11px;font-weight:800;letter-spacing:.3em;color:#c8f03c">BEYOND YOUR LIMITS</span></td></tr>
<tr><td style="padding:18px 32px 8px"><h1 style="margin:0 0 18px;font-size:24px;line-height:1.2;color:#f2f6ee">${esc(objet)}</h1>${corps}</td></tr>
<tr><td style="padding:18px 32px 26px;border-top:1px solid #232b26;font-size:12px;line-height:1.6;color:#a0aa9d">BENEX ATHLETIC · course à pied<br>Questions : <a href="mailto:${esc(contact)}" style="color:#c8f03c">${esc(contact)}</a></td></tr>
</table></td></tr></table></body></html>`;
}
