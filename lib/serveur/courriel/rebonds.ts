/**
 * Rebonds et plaintes SES. L’adresse n’est jamais journalisée : seule une empreinte est gardée, en mémoire
 * dans ce processus. Un destinataire en rebond permanent ou en plainte n’est plus servi.
 */
import { createHash } from 'node:crypto';

export type MotifSuppression = 'rebond' | 'plainte';

export interface EntreeSuppression {
  empreinte: string;
  motif: MotifSuppression;
  depuis: string;
}

const registre = new Map<string, EntreeSuppression>();

export function empreinteAdresse(adresse: string): string {
  return createHash('sha256').update(adresse.trim().toLowerCase(), 'utf8').digest('hex');
}

export function supprimerDestinataire(adresse: string, motif: MotifSuppression, maintenant = new Date()): void {
  const empreinte = empreinteAdresse(adresse);
  registre.set(empreinte, { empreinte, motif, depuis: maintenant.toISOString() });
}

export function destinataireSupprime(adresse: string): boolean {
  return registre.has(empreinteAdresse(adresse));
}

export function listerSuppressions(): readonly EntreeSuppression[] {
  return [...registre.values()];
}

export function viderSuppressions(): void {
  registre.clear();
}

interface DestinataireSes {
  emailAddress?: unknown;
}

function adressesDe(liste: unknown): string[] {
  if (!Array.isArray(liste)) return [];
  return liste.flatMap((element) => {
    const adresse = (element as DestinataireSes).emailAddress;
    return typeof adresse === 'string' ? [adresse] : [];
  });
}

export interface AvisSes {
  notificationType?: unknown;
  eventType?: unknown;
  bounce?: { bounceType?: unknown; bouncedRecipients?: unknown };
  complaint?: { complainedRecipients?: unknown };
}

/** Applique un avis SES. Rend le nombre d’adresses ajoutées, sans les citer. */
export function appliquerAvisSes(
  avis: AvisSes,
  maintenant = new Date(),
): { ajoutes: number; motif: MotifSuppression | null } {
  const type = String(avis.notificationType ?? avis.eventType ?? '');
  if (type === 'Bounce') {
    const permanent = String(avis.bounce?.bounceType ?? '') === 'Permanent';
    if (!permanent) return { ajoutes: 0, motif: null };
    const adresses = adressesDe(avis.bounce?.bouncedRecipients);
    for (const adresse of adresses) supprimerDestinataire(adresse, 'rebond', maintenant);
    return { ajoutes: adresses.length, motif: 'rebond' };
  }
  if (type === 'Complaint') {
    const adresses = adressesDe(avis.complaint?.complainedRecipients);
    for (const adresse of adresses) supprimerDestinataire(adresse, 'plainte', maintenant);
    return { ajoutes: adresses.length, motif: 'plainte' };
  }
  return { ajoutes: 0, motif: null };
}
