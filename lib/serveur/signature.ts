/**
 * Signature horodatée d'un message reçu (« t=secondes,v1=HMAC-SHA-256 de "t.corps" ») : la forme de Stripe, reprise par
 * les connecteurs. Le corps vérifié est le corps brut. Un en-tête mal formé, trop ancien ou en avance est refusé.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

const TOLERANCE_MS = 300_000;

function empreinte(secret: string, temps: string, corps: string): string {
  return createHmac('sha256', secret).update(`${temps}.${corps}`).digest('hex');
}

/** En-tête à envoyer avec ce corps, à cet instant. */
export function signer(secret: string, corps: string, instantMs: number): string {
  const temps = String(Math.floor(instantMs / 1000));
  return `t=${temps},v1=${empreinte(secret, temps, corps)}`;
}

export function signatureValide(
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
  const reference = Buffer.from(empreinte(secret, temps, corps));
  return signatures.some((signature) => {
    const candidat = Buffer.from(signature);
    return candidat.length === reference.length && timingSafeEqual(candidat, reference);
  });
}
