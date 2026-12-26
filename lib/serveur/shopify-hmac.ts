/**
 * Vérification HMAC des avis Shopify. Aucun appel réseau.
 * Le secret ne sort pas de cette fonction et n’est jamais journalisé.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export function hmacShopifyValide(secret: string, corps: string, entete: string): boolean {
  if (secret === '' || entete.trim() === '') return false;
  const attendu = createHmac('sha256', secret).update(corps, 'utf8').digest('base64');
  const recu = Buffer.from(entete.trim(), 'utf8');
  const calcule = Buffer.from(attendu, 'utf8');
  if (recu.length !== calcule.length) return false;
  return timingSafeEqual(recu, calcule);
}
