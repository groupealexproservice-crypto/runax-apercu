/**
 * Jetons de session. Le navigateur reçoit un jeton aléatoire dans un cookie HttpOnly ;
 * le serveur ne garde que son empreinte SHA-256, donc un fichier de données volé ne permet pas de se connecter.
 */

import { createHash, randomBytes } from 'node:crypto';

export const NOM_COOKIE = 'runax-session';
export const DUREE_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export function nouveauJeton(): string {
  return randomBytes(32).toString('base64url');
}

export function empreinteJeton(jeton: string): string {
  return createHash('sha256').update(jeton).digest('hex');
}
