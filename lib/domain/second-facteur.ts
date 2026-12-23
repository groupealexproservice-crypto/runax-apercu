/**
 * Second facteur (TOTP, RFC 6238) et codes de secours.
 * Le secret et les codes en clair ne sont jamais écrits par ce module : il calcule, il ne stocke rien.
 * SHA-1 et 6 chiffres : c'est ce que lisent les applications d'authentification courantes.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { MARQUE } from '@/lib/ecosysteme/marque';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PERIODE_S = 30;
const CHIFFRES = 6;
const FENETRE = 1;
export const NOMBRE_CODES_SECOURS = 8;

export function secretSecondFacteur(): string {
  return encoderBase32(randomBytes(20));
}

export function codesSecours(): { clairs: string[]; haches: string[] } {
  const clairs = Array.from({ length: NOMBRE_CODES_SECOURS }, () => {
    // 16 octets : l'empreinte SHA-256 ne se retrouve pas par essai si le fichier est lu.
    const brut = encoderBase32(randomBytes(16)).toLowerCase();
    return brut.replace(/(.{4})(?=.)/g, '$1-');
  });
  return { clairs, haches: clairs.map(empreinteCodeSecours) };
}

/** Empreinte d'un code de secours : les espaces et le tiret ne comptent pas, ni la casse. */
export function empreinteCodeSecours(code: string): string {
  return createHash('sha256').update(normaliserCodeSecours(code)).digest('hex');
}

export function normaliserCodeSecours(code: string): string {
  return code.replace(/[\s-]/g, '').toLowerCase();
}

/** Code à 6 chiffres pour cet instant. `decalage` décale d'autant de périodes de 30 secondes. */
export function codeTotp(secret: string, instant: Date, decalage = 0): string {
  const compteur = BigInt(Math.floor(instant.getTime() / 1000 / PERIODE_S) + decalage);
  const tampon = Buffer.alloc(8);
  tampon.writeBigUInt64BE(compteur);
  const mac = createHmac('sha1', decoderBase32(secret)).update(tampon).digest();
  const depart = mac[mac.length - 1]! & 0x0f;
  const binaire = ((mac[depart]! & 0x7f) << 24) | (mac[depart + 1]! << 16) | (mac[depart + 2]! << 8) | mac[depart + 3]!;
  return String(binaire % 10 ** CHIFFRES).padStart(CHIFFRES, '0');
}

/** Période de 30 secondes. `decalage` décale d'autant de périodes. */
export function pasTotp(instant: Date, decalage = 0): number {
  return Math.floor(instant.getTime() / 1000 / PERIODE_S) + decalage;
}

/**
 * Période acceptée, ou null. La fenêtre est la période courante, la précédente et la suivante.
 * Une période déjà acceptée, ou plus ancienne, est refusée : le même code ne sert qu'une fois.
 */
export function pasTotpValide(secret: string, code: string, instant: Date, dernierPas: number | null): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  for (let decalage = -FENETRE; decalage <= FENETRE; decalage++) {
    const pas = pasTotp(instant, decalage);
    if (dernierPas !== null && pas <= dernierPas) continue;
    if (egaux(code, codeTotp(secret, instant, decalage))) return pas;
  }
  return null;
}

/** Vrai si le code est celui de la période courante, de la précédente ou de la suivante. */
export function totpValide(secret: string, code: string, instant: Date): boolean {
  return pasTotpValide(secret, code, instant, null) !== null;
}

export function uriTotp(secret: string, courriel: string): string {
  const libelle = encodeURIComponent(`${MARQUE}:${courriel}`);
  const emetteur = encodeURIComponent(MARQUE);
  return `otpauth://totp/${libelle}?secret=${secret}&issuer=${emetteur}&algorithm=SHA1&digits=6&period=30`;
}

export function serialiserCodes(haches: readonly string[]): string {
  return JSON.stringify(haches);
}

export function lireCodes(json: string | null): string[] {
  if (json === null) return [];
  try {
    const valeur: unknown = JSON.parse(json);
    if (!Array.isArray(valeur) || !valeur.every((element) => typeof element === 'string')) return [];
    return valeur;
  } catch {
    return [];
  }
}

function egaux(a: string, b: string): boolean {
  const gauche = Buffer.from(a);
  const droite = Buffer.from(b);
  return gauche.length === droite.length && timingSafeEqual(gauche, droite);
}

function encoderBase32(octets: Buffer): string {
  let valeur = 0;
  let bits = 0;
  let sortie = '';
  for (const octet of octets) {
    valeur = (valeur << 8) | octet;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      sortie += ALPHABET[(valeur >> bits) & 31];
    }
  }
  if (bits > 0) sortie += ALPHABET[(valeur << (5 - bits)) & 31];
  return sortie;
}

function decoderBase32(texte: string): Buffer {
  let valeur = 0;
  let bits = 0;
  const octets: number[] = [];
  for (const caractere of texte.toUpperCase().replace(/=+$/g, '')) {
    const index = ALPHABET.indexOf(caractere);
    if (index < 0) continue;
    valeur = (valeur << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      octets.push((valeur >> bits) & 255);
    }
  }
  return Buffer.from(octets);
}
