/**
 * Hachage des mots de passe : scrypt (bibliothèque standard de Node), sel aléatoire par mot de passe,
 * comparaison à temps constant. Le mot de passe en clair n'est jamais stocké ni journalisé.
 *
 * Format stocké : scrypt$N$r$p$sel$clé (sel et clé en base64).
 */

import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const COUT_N = 16384;
const COUT_R = 8;
const COUT_P = 1;
const LONGUEUR_CLE = 64;
const LONGUEUR_SEL = 16;
const MEMOIRE_MAX = 64 * 1024 * 1024;

function deriver(motDePasse: string, sel: Buffer, n: number, r: number, p: number, longueur: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(motDePasse, sel, longueur, { N: n, r, p, maxmem: MEMOIRE_MAX }, (erreur, cle) =>
      erreur ? reject(erreur) : resolve(cle),
    );
  });
}

export async function hacherMotDePasse(motDePasse: string): Promise<string> {
  const sel = randomBytes(LONGUEUR_SEL);
  const cle = await deriver(motDePasse, sel, COUT_N, COUT_R, COUT_P, LONGUEUR_CLE);
  return [
    'scrypt',
    String(COUT_N),
    String(COUT_R),
    String(COUT_P),
    sel.toString('base64'),
    cle.toString('base64'),
  ].join('$');
}

export async function verifierMotDePasse(motDePasse: string, stocke: string): Promise<boolean> {
  const morceaux = stocke.split('$');
  if (morceaux.length !== 6 || morceaux[0] !== 'scrypt') return false;
  const n = Number(morceaux[1]);
  const r = Number(morceaux[2]);
  const p = Number(morceaux[3]);
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) return false;
  if (n < 2 || n > 1048576 || r < 1 || r > 32 || p < 1 || p > 8) return false;
  const sel = Buffer.from(morceaux[4] ?? '', 'base64');
  const attendu = Buffer.from(morceaux[5] ?? '', 'base64');
  if (attendu.length === 0) return false;
  const calcule = await deriver(motDePasse, sel, n, r, p, attendu.length);
  return calcule.length === attendu.length && timingSafeEqual(calcule, attendu);
}

let hachageFictif: Promise<string> | null = null;

/**
 * Quand le courriel n'existe pas, on fait tout de même le calcul : la réponse prend le même temps,
 * et on ne peut pas deviner les comptes existants en chronométrant la connexion.
 */
export async function calculFictif(motDePasse: string): Promise<boolean> {
  hachageFictif ??= hacherMotDePasse('ceci-nest-pas-un-vrai-mot-de-passe');
  const fictif = await hachageFictif;
  await verifierMotDePasse(motDePasse, fictif);
  return false;
}
