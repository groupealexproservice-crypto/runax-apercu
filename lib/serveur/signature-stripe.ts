/**
 * Vérifie l'en-tête Stripe-Signature (t=…,v1=…) sur le corps brut.
 * Le secret n'est jamais renvoyé. Une en-tête mal formée ou trop ancienne est refusée.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

const TOLERANCE_MS = 300_000;

export function signatureStripeValide(
  secret: string,
  entete: string,
  corps: string,
  maintenantMs: number,
  toleranceMs = TOLERANCE_MS,
): boolean {
  if (secret === '' || entete === '') return false;
  const parties = new Map<string, string[]>();
  for (const morceau of entete.split(',')) {
    const egal = morceau.indexOf('=');
    if (egal <= 0) continue;
    const cle = morceau.slice(0, egal);
    const valeur = morceau.slice(egal + 1);
    const liste = parties.get(cle) ?? [];
    liste.push(valeur);
    parties.set(cle, liste);
  }
  const temps = parties.get('t')?.[0];
  const signatures = parties.get('v1') ?? [];
  if (temps === undefined || !/^\d+$/.test(temps) || signatures.length === 0) return false;
  const ecart = Math.abs(maintenantMs - Number(temps) * 1000);
  if (ecart > toleranceMs) return false;
  const attendu = createHmac('sha256', secret).update(`${temps}.${corps}`).digest('hex');
  const reference = Buffer.from(attendu);
  return signatures.some((signature) => {
    const candidat = Buffer.from(signature);
    return candidat.length === reference.length && timingSafeEqual(candidat, reference);
  });
}
