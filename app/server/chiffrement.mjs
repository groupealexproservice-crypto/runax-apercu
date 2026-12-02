// Chiffrement des jetons OAuth au repos (AES-256-GCM). La clé vient de RUNAX_CLE_CHIFFREMENT
// (32 octets en base64 ou 64 caractères hexadécimaux) ; sans clé, aucune connexion n'est proposée.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export function lireCle(texte) {
  if (!texte) return null;
  const b = /^[0-9a-f]{64}$/i.test(texte) ? Buffer.from(texte, 'hex') : Buffer.from(texte, 'base64');
  if (b.length !== 32) throw new Error('RUNAX_CLE_CHIFFREMENT : 32 octets attendus (base64 ou hexadécimal).');
  return b;
}

export function chiffrer(cle, objet) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', cle, iv);
  const donnees = Buffer.concat([c.update(JSON.stringify(objet), 'utf8'), c.final()]);
  return `v1.${iv.toString('base64')}.${c.getAuthTag().toString('base64')}.${donnees.toString('base64')}`;
}

export function dechiffrer(cle, texte) {
  const [v, iv, tag, donnees] = String(texte).split('.');
  if (v !== 'v1') throw new Error('Format chiffré inconnu.');
  const d = createDecipheriv('aes-256-gcm', cle, Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(donnees, 'base64')), d.final()]).toString('utf8'));
}
