/**
 * Chiffrement des jetons de connecteurs partenaires (AES-256-GCM).
 * Clé : RUNAX_CLE_CONNECTEURS, 32 octets en base64, distincte de celle du second facteur.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

type Env = Record<string, string | undefined>;

const PREFIXE = 'v1:';
const ALGORITHME = 'aes-256-gcm';
const LONGUEUR_IV = 12;
const LONGUEUR_ETIQUETTE = 16;
const DONNEES_ASSOCIEES = Buffer.from('runax-jetons-connecteurs', 'utf8');

export class ErreurCleConnecteurs extends Error {}

export function lireCleConnecteurs(env: Env = process.env): Buffer | null {
  const brute = env.RUNAX_CLE_CONNECTEURS?.trim();
  if (!brute) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(brute)) {
    throw new ErreurCleConnecteurs('RUNAX_CLE_CONNECTEURS doit être écrite en base64.');
  }
  const cle = Buffer.from(brute, 'base64');
  if (cle.length !== 32) {
    throw new ErreurCleConnecteurs(`RUNAX_CLE_CONNECTEURS doit faire 32 octets (elle en fait ${cle.length}).`);
  }
  return cle;
}

export function jetonAGarder(clair: string, env: Env = process.env): string {
  const cle = lireCleConnecteurs(env);
  if (!cle) throw new ErreurCleConnecteurs('RUNAX_CLE_CONNECTEURS manque.');
  const iv = randomBytes(LONGUEUR_IV);
  const chiffreur = createCipheriv(ALGORITHME, cle, iv);
  chiffreur.setAAD(DONNEES_ASSOCIEES);
  const chiffre = Buffer.concat([chiffreur.update(clair, 'utf8'), chiffreur.final()]);
  return PREFIXE + Buffer.concat([iv, chiffreur.getAuthTag(), chiffre]).toString('base64');
}

export function jetonLisible(stocke: string, env: Env = process.env): string | null {
  if (!stocke.startsWith(PREFIXE)) return null;
  const cle = lireCleConnecteurs(env);
  if (!cle) return null;
  try {
    const octets = Buffer.from(stocke.slice(PREFIXE.length), 'base64');
    if (octets.length <= LONGUEUR_IV + LONGUEUR_ETIQUETTE) return null;
    const iv = octets.subarray(0, LONGUEUR_IV);
    const etiquette = octets.subarray(LONGUEUR_IV, LONGUEUR_IV + LONGUEUR_ETIQUETTE);
    const dechiffreur = createDecipheriv(ALGORITHME, cle, iv);
    dechiffreur.setAAD(DONNEES_ASSOCIEES);
    dechiffreur.setAuthTag(etiquette);
    return Buffer.concat([
      dechiffreur.update(octets.subarray(LONGUEUR_IV + LONGUEUR_ETIQUETTE)),
      dechiffreur.final(),
    ]).toString('utf8');
  } catch {
    return null;
  }
}
