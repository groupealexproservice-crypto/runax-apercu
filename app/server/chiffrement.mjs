// Chiffrement des jetons OAuth au repos (AES-256-GCM). La clé active vient de RUNAX_CLE_CHIFFREMENT
// (32 octets en base64 ou 64 caractères hexadécimaux) ; sans clé, aucune connexion n'est proposée.
// Rotation : l'ancienne clé reste en lecture (RUNAX_CLE_CHIFFREMENT_ANCIENNE) le temps de rechiffrer la base
// (scripts/rotation-cle.mjs) ; chaque valeur chiffrée porte l'empreinte courte de sa clé (format v2).
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export function lireCle(texte) {
  if (!texte) return null;
  const b = /^[0-9a-f]{64}$/i.test(texte) ? Buffer.from(texte, 'hex') : Buffer.from(texte, 'base64');
  if (b.length !== 32) throw new Error('RUNAX_CLE_CHIFFREMENT : 32 octets attendus (base64 ou hexadécimal).');
  return b;
}

/** Identifiant public (non secret) d'une clé : 8 premiers caractères de l'empreinte SHA-256 de son empreinte. */
export const idCle = (cle) => createHash('sha256').update(createHash('sha256').update(cle).digest()).digest('hex').slice(0, 8);

export function chiffrer(cle, objet) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', cle, iv);
  const donnees = Buffer.concat([c.update(JSON.stringify(objet), 'utf8'), c.final()]);
  return `v2.${idCle(cle)}.${iv.toString('base64')}.${c.getAuthTag().toString('base64')}.${donnees.toString('base64')}`;
}

/** `cles` : une clé (Buffer) ou une liste (active d'abord). Le format v1 (sans identifiant) essaie chaque clé. */
export function dechiffrer(cles, texte) {
  const liste = (Array.isArray(cles) ? cles : [cles]).filter(Boolean);
  const morceaux = String(texte).split('.');
  const v = morceaux[0];
  if (v !== 'v1' && v !== 'v2') throw new Error('Format chiffré inconnu.');
  const [kid, iv, tag, donnees] = v === 'v2' ? morceaux.slice(1) : [null, ...morceaux.slice(1)];
  const candidates = kid ? liste.filter((k) => idCle(k) === kid) : liste;
  if (!candidates.length) throw new Error('Clé de chiffrement introuvable pour cette valeur (ancienne clé retirée trop tôt ?).');
  let derniere;
  for (const cle of candidates) {
    try {
      const d = createDecipheriv('aes-256-gcm', cle, Buffer.from(iv, 'base64'));
      d.setAuthTag(Buffer.from(tag, 'base64'));
      return JSON.parse(Buffer.concat([d.update(Buffer.from(donnees, 'base64')), d.final()]).toString('utf8'));
    } catch (e) { derniere = e; }
  }
  throw derniere;
}

/** Vrai si la valeur n'est pas chiffrée avec la clé active (à rechiffrer). */
export const aRechiffrer = (cleActive, texte) => !String(texte).startsWith(`v2.${idCle(cleActive)}.`);
