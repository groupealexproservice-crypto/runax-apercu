// Notifications sur l'écran du téléphone par Web Push (RFC 8030), avec :
// - identification du serveur VAPID (RFC 8292) : jeton ES256 signé par la clé privée RUNAX ;
// - contenu chiffré pour le seul appareil abonné (RFC 8291, aes128gcm) : le service d'envoi
//   (Google, Apple, Mozilla, Microsoft) ne lit pas le texte.
// Les clés viennent des variables d'environnement (RUNAX_VAPID_PUBLIQUE / _PRIVEE / _CONTACT).

import { createECDH, createHmac, createCipheriv, createPrivateKey, randomBytes, sign } from 'node:crypto';

const b64u = (b) => Buffer.from(b).toString('base64url');
const deB64u = (t) => Buffer.from(String(t || ''), 'base64url');

// Services d'envoi des navigateurs (adresses fournies par le navigateur à l'abonnement).
const HOTES_PUSH = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com', 'push.apple.com', 'notify.windows.com'];

export function lireClesVapid(env) {
  const pub = deB64u(env.RUNAX_VAPID_PUBLIQUE), priv = deB64u(env.RUNAX_VAPID_PRIVEE);
  if (!env.RUNAX_VAPID_PUBLIQUE && !env.RUNAX_VAPID_PRIVEE) return null;
  if (pub.length !== 65 || pub[0] !== 4 || priv.length !== 32) throw new Error('Clés VAPID invalides : lancer « npm run cles-vapid » pour en créer.');
  const contact = env.RUNAX_VAPID_CONTACT || '';
  if (!/^(mailto:|https:\/\/)/.test(contact)) throw new Error('RUNAX_VAPID_CONTACT : adresse « mailto:… » ou « https://… » attendue.');
  return { publique: pub, privee: priv, contact };
}

/** Adresse d'abonnement acceptée : HTTPS chez un service d'envoi connu (ou origine d'essai explicitement autorisée). */
export function adresseAutorisee(endpoint, originesEssai = []) {
  let u;
  try { u = new URL(endpoint); } catch { return false; }
  if (originesEssai.includes(u.origin)) return true;
  if (u.protocol !== 'https:' || u.port) return false;
  return HOTES_PUSH.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
}

/** Chiffrement aes128gcm du contenu pour un abonnement (clé p256dh et secret auth du navigateur). */
export function chiffrerCharge({ p256dh, auth }, texte, { sel = randomBytes(16), ephemere } = {}) {
  const cleUa = deB64u(p256dh), secret = deB64u(auth);
  if (cleUa.length !== 65 || secret.length !== 16) throw new Error('Abonnement invalide.');
  const ecdh = ephemere || createECDH('prime256v1');
  if (!ephemere) ecdh.generateKeys();
  const cleAs = ecdh.getPublicKey();
  const partage = ecdh.computeSecret(cleUa);
  const hmac = (cle, donnees) => createHmac('sha256', cle).update(donnees).digest();
  const prkCle = hmac(secret, partage);
  const ikm = hmac(prkCle, Buffer.concat([Buffer.from('WebPush: info\0'), cleUa, cleAs, Buffer.from([1])])).subarray(0, 32);
  const prk = hmac(sel, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])])).subarray(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])])).subarray(0, 12);
  const c = createCipheriv('aes-128-gcm', cek, nonce);
  const chiffre = Buffer.concat([c.update(Buffer.concat([Buffer.from(texte, 'utf8'), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([sel, rs, Buffer.from([cleAs.length]), cleAs, chiffre]);
}

/** Jeton VAPID (JWT ES256) pour l'origine du service d'envoi. */
export function jetonVapid(cles, audience, maintenant = Date.now()) {
  const x = cles.publique.subarray(1, 33), y = cles.publique.subarray(33, 65);
  const cle = createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: b64u(cles.privee), x: b64u(x), y: b64u(y) }, format: 'jwk' });
  const entete = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const charge = b64u(JSON.stringify({ aud: audience, exp: Math.floor(maintenant / 1000) + 12 * 3600, sub: cles.contact }));
  const signature = sign('sha256', Buffer.from(`${entete}.${charge}`), { key: cle, dsaEncoding: 'ieee-p1363' });
  return `${entete}.${charge}.${b64u(signature)}`;
}

/** Envoie une notification. Renvoie 'envoye', 'expire' (abonnement à supprimer) ou 'echec'. */
export async function envoyerPush(cles, abonnement, donnees, { ttl = 86400, urgence = 'normal' } = {}) {
  const corps = chiffrerCharge(abonnement, JSON.stringify(donnees));
  const audience = new URL(abonnement.endpoint).origin;
  const r = await fetch(abonnement.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jetonVapid(cles, audience)}, k=${b64u(cles.publique)}`,
      'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: urgence,
    },
    body: corps, signal: AbortSignal.timeout(10000),
  });
  if (r.status === 404 || r.status === 410) return 'expire';
  return r.ok ? 'envoye' : 'echec';
}
