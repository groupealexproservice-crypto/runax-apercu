/**
 * Chiffrement du secret du second facteur dans la base (AES-256-GCM).
 *
 * La clé vient de RUNAX_CLE_SECOND_FACTEUR : 32 octets écrits en base64, gardés hors de la base (variable de
 * l'hébergeur). Un secret chiffré s'écrit « v1:<base64 de iv | étiquette | texte chiffré> » ; un secret écrit avant ce
 * chiffrement (base32, sans deux-points) reste lisible tel quel et est rechiffré au prochain code accepté.
 *
 * Sans clé, hors production, le secret reste gardé tel quel, comme avant. En production, le démarrage refuse une clé
 * absente ; partout, il refuse une clé mal formée (lib/serveur/demarrage.ts).
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

type Env = Record<string, string | undefined>;

const PREFIXE = 'v1:';
const ALGORITHME = 'aes-256-gcm';
const LONGUEUR_IV = 12;
const LONGUEUR_ETIQUETTE = 16;
/**
 * Lie le texte chiffré à son usage : il ne peut pas être recopié dans une autre colonne chiffrée avec la même clé. Garde
 * l'ancien nom de la plateforme : le changer rendrait illisible chaque secret déjà chiffré.
 */
const DONNEES_ASSOCIEES = Buffer.from('benex-second-facteur', 'utf8');

export class ErreurCleSecondFacteur extends Error {}

/** La clé lue dans l'environnement, ou null si la variable est vide. Une valeur mal formée lève une erreur. */
export function lireCleSecondFacteur(env: Env = process.env): Buffer | null {
  const brute = env.RUNAX_CLE_SECOND_FACTEUR?.trim();
  if (!brute) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(brute)) {
    throw new ErreurCleSecondFacteur('RUNAX_CLE_SECOND_FACTEUR doit être écrite en base64.');
  }
  const cle = Buffer.from(brute, 'base64');
  if (cle.length !== 32) {
    throw new ErreurCleSecondFacteur(`RUNAX_CLE_SECOND_FACTEUR doit faire 32 octets (elle en fait ${cle.length}).`);
  }
  return cle;
}

export function estChiffre(stocke: string): boolean {
  return stocke.startsWith(PREFIXE);
}

/** Ce qui est écrit dans la base : chiffré si une clé est réglée, sinon le secret tel quel. */
export function secretAGarder(clair: string, env: Env = process.env): string {
  const cle = lireCleSecondFacteur(env);
  if (!cle) return clair;
  const iv = randomBytes(LONGUEUR_IV);
  const chiffreur = createCipheriv(ALGORITHME, cle, iv);
  chiffreur.setAAD(DONNEES_ASSOCIEES);
  const chiffre = Buffer.concat([chiffreur.update(clair, 'utf8'), chiffreur.final()]);
  return PREFIXE + Buffer.concat([iv, chiffreur.getAuthTag(), chiffre]).toString('base64');
}

/**
 * Le secret en clair, pour vérifier un code. Null si le secret est chiffré et qu'aucune clé ne permet de le lire
 * (clé absente, changée ou valeur abîmée) : le code est alors refusé, jamais accepté par défaut.
 */
export function secretLisible(stocke: string, env: Env = process.env): string | null {
  if (!estChiffre(stocke)) return stocke;
  const cle = lireCleSecondFacteur(env);
  if (!cle) return null;
  try {
    const octets = Buffer.from(stocke.slice(PREFIXE.length), 'base64');
    if (octets.length <= LONGUEUR_IV + LONGUEUR_ETIQUETTE) return null;
    const iv = octets.subarray(0, LONGUEUR_IV);
    const etiquette = octets.subarray(LONGUEUR_IV, LONGUEUR_IV + LONGUEUR_ETIQUETTE);
    const dechiffreur = createDecipheriv(ALGORITHME, cle, iv);
    dechiffreur.setAAD(DONNEES_ASSOCIEES);
    dechiffreur.setAuthTag(etiquette);
    const clair = Buffer.concat([
      dechiffreur.update(octets.subarray(LONGUEUR_IV + LONGUEUR_ETIQUETTE)),
      dechiffreur.final(),
    ]);
    return clair.toString('utf8');
  } catch {
    return null;
  }
}
