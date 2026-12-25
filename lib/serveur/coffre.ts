/**
 * Coffre : chiffrement des données de santé et du secret du second facteur avant qu'ils atteignent la base (AES-256-GCM).
 *
 * - La clé vit dans l'environnement du serveur (RUNAX_CLE_DONNEES, 32 octets en base64), jamais dans la base ni dans une
 *   sauvegarde. Sans elle, les valeurs chiffrées sont perdues : docs/sauvegardes.md dit où la garder.
 * - Chaque jeton est lié à sa ligne (« contexte ») : copié ailleurs ou altéré, il ne se lit plus.
 * - Pour changer de clé, l'ancienne passe dans RUNAX_CLE_DONNEES_ANCIENNES : elle sert encore à lire, plus à écrire.
 *   `npm run donnees:rechiffrer` réécrit ensuite tout avec la nouvelle (rechiffrement.ts).
 *
 * Un jeton s'écrit « c1.<clé>.<nonce>.<étiquette>.<texte chiffré> » ; <clé> est l'empreinte courte de la clé, qui dit
 * laquelle l'a écrit sans rien en révéler.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

type Env = Record<string, string | undefined>;

const VERSION = 'c1';
const TAILLE_CLE = 32;
const TAILLE_NONCE = 12;
const JETON = /^c1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]*$/;

export class ErreurCoffre extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurCoffre';
  }
}

interface Cle {
  id: string;
  octets: Buffer;
}

export interface ClesDonnees {
  courante: Cle;
  anciennes: readonly Cle[];
  /** Vrai avec la clé publique du développement : elle ne protège rien. */
  developpement: boolean;
}

function lireCle(brute: string, variable: string): Cle {
  const texte = brute.trim();
  const octets = Buffer.from(texte, 'base64');
  if (octets.length !== TAILLE_CLE || octets.toString('base64') !== texte) {
    throw new ErreurCoffre(`${variable} doit contenir 32 octets en base64 (openssl rand -base64 32).`);
  }
  return { id: identifiantDeCle(texte), octets };
}

/** Empreinte courte d'une clé : elle nomme la clé dans un jeton. */
export function identifiantDeCle(cleBase64: string): string {
  return createHash('sha256').update(Buffer.from(cleBase64, 'base64')).digest('hex').slice(0, 8);
}

const CLE_DEVELOPPEMENT = createHash('sha256').update('développement seulement, aucune protection').digest('base64');

/** Clés de l'environnement. Sans clé, celle du développement, sauf en production et sur un site ouvert à l'indexation. */
export function lireClesDonnees(env: Env = process.env): ClesDonnees {
  const brute = env.RUNAX_CLE_DONNEES?.trim() ?? '';
  const anciennes = (env.RUNAX_CLE_DONNEES_ANCIENNES ?? '')
    .split(',')
    .map((cle) => cle.trim())
    .filter(Boolean)
    .map((cle) => lireCle(cle, 'RUNAX_CLE_DONNEES_ANCIENNES'));
  if (brute !== '') {
    if (brute === env.RUNAX_SAUVEGARDE_CLE?.trim()) {
      throw new ErreurCoffre(
        'RUNAX_CLE_DONNEES doit différer de RUNAX_SAUVEGARDE_CLE : une copie volée avec sa clé rendrait tout lisible.',
      );
    }
    return { courante: lireCle(brute, 'RUNAX_CLE_DONNEES'), anciennes, developpement: false };
  }
  const ouvert =
    env.RUNAX_ENVIRONNEMENT?.trim().toLowerCase() === 'production' ||
    env.NEXT_PUBLIC_INDEXABLE?.trim().toLowerCase() === 'true';
  if (ouvert) {
    throw new ErreurCoffre(
      'RUNAX_CLE_DONNEES manque : les données de santé ne se gardent pas sans elle (openssl rand -base64 32).',
    );
  }
  return { courante: lireCle(CLE_DEVELOPPEMENT, 'RUNAX_CLE_DONNEES'), anciennes, developpement: true };
}

/** Vrai si ce texte a la forme d'un jeton du coffre, et la longueur permise par sa colonne. */
export function estJeton(texte: string, longueurMax = Number.POSITIVE_INFINITY): boolean {
  return texte.length <= longueurMax && JETON.test(texte);
}

/** Empreinte de la clé qui a écrit ce jeton. */
export function identifiantDuJeton(jeton: string): string {
  return jeton.split('.')[1] ?? '';
}

/** Identifiants de clés qui ont écrit des jetons et que cet environnement ne connaît pas. */
export function clesInconnues(identifiants: readonly string[], cles: ClesDonnees = lireClesDonnees()): string[] {
  const connues = new Set([cles.courante, ...cles.anciennes].map((cle) => cle.id));
  return identifiants.filter((id) => !connues.has(id));
}

export function chiffrer(clair: string, contexte: string, cles: ClesDonnees = lireClesDonnees()): string {
  return chiffrerAvec(randomBytes(TAILLE_NONCE), clair, contexte, cles);
}

/**
 * Le même, avec un nonce donné : pour les données fictives seulement, qui doivent être identiques d'une fois à l'autre.
 * Un nonce réutilisé avec la même clé perd le secret : l'application passe toujours par `chiffrer`.
 */
export function chiffrerAvec(
  nonce: Buffer,
  clair: string,
  contexte: string,
  cles: ClesDonnees = lireClesDonnees(),
): string {
  const chiffre = createCipheriv('aes-256-gcm', cles.courante.octets, nonce);
  chiffre.setAAD(Buffer.from(contexte, 'utf8'));
  const corps = Buffer.concat([chiffre.update(clair, 'utf8'), chiffre.final()]);
  const parties = [nonce, chiffre.getAuthTag(), corps].map((partie) => partie.toString('base64url'));
  return [VERSION, cles.courante.id, ...parties].join('.');
}

export function dechiffrer(jeton: string, contexte: string, cles: ClesDonnees = lireClesDonnees()): string {
  if (!estJeton(jeton)) throw new ErreurCoffre('Valeur illisible : ce n’est pas un jeton du coffre.');
  const [, id, nonce, etiquette, corps] = jeton.split('.') as [string, string, string, string, string];
  const cle = [cles.courante, ...cles.anciennes].find((candidate) => candidate.id === id);
  if (!cle) throw new ErreurCoffre(`Valeur illisible : la clé ${id} manque à cet environnement.`);
  try {
    const dechiffre = createDecipheriv('aes-256-gcm', cle.octets, Buffer.from(nonce, 'base64url'));
    dechiffre.setAAD(Buffer.from(contexte, 'utf8'));
    dechiffre.setAuthTag(Buffer.from(etiquette, 'base64url'));
    return Buffer.concat([dechiffre.update(Buffer.from(corps, 'base64url')), dechiffre.final()]).toString('utf8');
  } catch {
    throw new ErreurCoffre('Valeur illisible : jeton altéré, ou lu pour une autre ligne.');
  }
}
