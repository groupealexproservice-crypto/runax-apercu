/**
 * Témoin du journal des révocations : un dossier hors de la base, un fichier chiffré par entrée (AES-256-GCM).
 *
 * - Un numéro ne s'écrit qu'une fois : le fichier définitif est posé par un lien, qui échoue s'il existe déjà.
 * - Le fichier et le dossier sont forcés sur le disque avant de répondre : une entrée annoncée est durable.
 * - Le numéro est authentifié avec le contenu : un fichier renommé ne se déchiffre pas.
 * - Tous les fichiers ont la même taille : elle ne dit pas ce qui a été révoqué.
 * - Après la validation en base, un second petit fichier la confirme. Une entrée en trop SANS confirmation est un retrait
 *   interrompu ; AVEC confirmation, la base l'a eue et l'a perdue : c'est une base ancienne.
 *
 * Ce dossier ne prouve son indépendance que s'il est monté ailleurs que la base ; sinon il protège d'une ancienne
 * sauvegarde, pas de la perte de la machine.
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { link, mkdir, open, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { trousseau, type ClesRevocations, type EntreeRevocation } from './journal';

const NOM = /^(\d{12})\.revocation$/;
const NOM_CONFIRMATION = /^(\d{12})\.valide$/;
/** Taille du texte clair, complété par des espaces : une entrée en compte environ 450. */
const TAILLE = 768;
/** Fichiers lus ensemble par une lecture complète. */
const LECTURES = 32;
const MAGIE = 'RUNAXRV1';

export interface LectureTemoin {
  /** Entrées lisibles, dans l'ordre des numéros. */
  entrees: EntreeRevocation[];
  /** Numéros dont le fichier est illisible, tronqué ou altéré. */
  illisibles: number[];
  /** Dernier numéro dont la validation en base est confirmée ; 0 sans confirmation. */
  confirme: number;
}

export interface Temoin {
  /** Écrit une entrée. Faux si ce numéro est déjà pris : rien n'est alors changé. */
  ajouter(entree: EntreeRevocation): Promise<boolean>;
  /** L'entrée de ce numéro, ou null si elle n'existe pas. Lève une erreur si elle est illisible. */
  lire(numero: number): Promise<EntreeRevocation | null>;
  /** Dernier numéro présent, 0 si le témoin est vide. */
  dernier(): Promise<number>;
  toutLire(): Promise<LectureTemoin>;
  /** La base a validé cette entrée. À n'appeler qu'après la validation. */
  confirmer(entree: Pick<EntreeRevocation, 'numero' | 'empreinte'>): Promise<void>;
  /** Dernier numéro confirmé, 0 sans confirmation. Lève une erreur si cette confirmation est fausse. */
  dernierConfirme(): Promise<number>;
}

export const nomDEntree = (numero: number) => `${String(numero).padStart(12, '0')}.revocation`;

export function chiffrerEntree(cles: ClesRevocations, entree: EntreeRevocation): Buffer {
  const iv = randomBytes(12);
  const chiffreur = createCipheriv('aes-256-gcm', cles.chiffrement, iv);
  chiffreur.setAAD(Buffer.from(`${MAGIE}\0${entree.numero}`));
  const { numero, id, type, compte, objet, le, precedente, empreinte, finLot } = entree;
  const clair = JSON.stringify({ numero, id, type, compte, objet, le, precedente, empreinte, finLot }).padEnd(TAILLE);
  if (clair.length !== TAILLE) throw new Error('Entrée trop longue.');
  const corps = Buffer.concat([chiffreur.update(clair, 'utf8'), chiffreur.final()]);
  return Buffer.concat([Buffer.from(MAGIE), iv, corps, chiffreur.getAuthTag()]);
}

/** Avec la clé courante, ou une clé remplacée. */
export function dechiffrerEntree(cles: ClesRevocations, numero: number, octets: Buffer): EntreeRevocation {
  for (const c of trousseau(cles)) {
    try {
      return dechiffrerAvec(c, numero, octets);
    } catch {
      // Autre clé, ou fichier altéré : la suivante le dira.
    }
  }
  throw new Error('Entrée illisible.');
}

function dechiffrerAvec(cles: ClesRevocations, numero: number, octets: Buffer): EntreeRevocation {
  if (octets.length < 36 || octets.subarray(0, 8).toString() !== MAGIE) throw new Error('Entrée illisible.');
  const dechiffreur = createDecipheriv('aes-256-gcm', cles.chiffrement, octets.subarray(8, 20));
  dechiffreur.setAAD(Buffer.from(`${MAGIE}\0${numero}`));
  dechiffreur.setAuthTag(octets.subarray(-16));
  const clair = Buffer.concat([dechiffreur.update(octets.subarray(20, -16)), dechiffreur.final()]);
  return JSON.parse(clair.toString('utf8')) as EntreeRevocation;
}

async function forcerDossier(dossier: string): Promise<void> {
  const poignee = await open(dossier, 'r');
  try {
    await poignee.sync();
  } finally {
    await poignee.close();
  }
}

const absent = (erreur: unknown) => (erreur as NodeJS.ErrnoException).code === 'ENOENT';

/** Pose un fichier entier et durable, ou rien ; faux si le nom est déjà pris. */
export async function poserFichier(dossier: string, nom: string, octets: Buffer): Promise<boolean> {
  const provisoire = path.join(dossier, `.${nom}.${randomBytes(6).toString('hex')}`);
  const poignee = await open(provisoire, 'wx', 0o600);
  try {
    try {
      await poignee.writeFile(octets);
      await poignee.sync();
    } finally {
      await poignee.close();
    }
    await link(provisoire, path.join(dossier, nom));
  } catch (erreur) {
    if ((erreur as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw erreur;
  } finally {
    await rm(provisoire, { force: true });
  }
  await forcerDossier(dossier);
  return true;
}

async function numerosDe(dossier: string, motif = NOM): Promise<number[]> {
  const noms = await readdir(dossier);
  return noms.flatMap((nom) => (motif.test(nom) ? [Number(nom.slice(0, 12))] : [])).sort((a, b) => a - b);
}

export const nomDeConfirmation = (numero: number) => nomDEntree(numero).replace('.revocation', '.valide');

function contenuDeConfirmation(cles: ClesRevocations, numero: number, empreinte: string): string {
  const preuve = createHmac('sha256', cles.signature).update(`runax:revocation:valide:v1\0${numero}\0${empreinte}`);
  return `${empreinte}.${preuve.digest('hex')}`;
}

/** Le dossier doit exister : un montage absent ne doit pas être remplacé par un dossier local vide. */
export function creerTemoinDossier(dossier: string, cles: ClesRevocations): Temoin {
  const lire = async (numero: number) => {
    let octets: Buffer;
    try {
      octets = await readFile(path.join(dossier, nomDEntree(numero)));
    } catch (erreur) {
      if (absent(erreur)) return null;
      throw erreur;
    }
    return dechiffrerEntree(cles, numero, octets);
  };
  const dernierConfirme = async () => {
    const numero = (await numerosDe(dossier, NOM_CONFIRMATION)).at(-1);
    if (numero === undefined) return 0;
    const lu = await readFile(path.join(dossier, nomDeConfirmation(numero)));
    const empreinte = lu.toString('latin1').split('.')[0] ?? '';
    const juste = trousseau(cles).some((c) => {
      const attendu = Buffer.from(contenuDeConfirmation(c, numero, empreinte));
      return lu.length === attendu.length && timingSafeEqual(lu, attendu);
    });
    if (!juste) throw new Error('Confirmation fausse.');
    return numero;
  };
  return {
    lire,
    dernierConfirme,
    ajouter: (entree) => poserFichier(dossier, nomDEntree(entree.numero), chiffrerEntree(cles, entree)),
    async confirmer({ numero, empreinte }) {
      const octets = Buffer.from(contenuDeConfirmation(cles, numero, empreinte));
      await poserFichier(dossier, nomDeConfirmation(numero), octets);
    },
    dernier: async () => (await numerosDe(dossier)).at(-1) ?? 0,
    async toutLire() {
      const entrees: EntreeRevocation[] = [];
      const illisibles: number[] = [];
      const confirme = await dernierConfirme();
      const numeros = await numerosDe(dossier);
      for (let i = 0; i < numeros.length; i += LECTURES) {
        const lus = await Promise.all(
          numeros.slice(i, i + LECTURES).map((numero) => lire(numero).catch(() => ({ illisible: numero }))),
        );
        for (const lu of lus) {
          if (lu === null) continue;
          if ('illisible' in lu) illisibles.push(lu.illisible);
          else entrees.push(lu);
        }
      }
      return { entrees, illisibles, confirme };
    },
  };
}

export interface BilanCopie {
  copies: number;
  /** Déjà copiée, mais avec un autre contenu : laissée telle quelle. */
  desaccords: number[];
  /** Illisible à la source : non copiée. */
  illisibles: number[];
  /** Présente dans la copie, disparue de la source. */
  disparues: number[];
}

/**
 * Copie les fichiers chiffrés vers un autre dossier, hors de l'hébergement. Rien n'est remplacé ni supprimé. La clé sert à
 * vérifier ce qui part et à reconnaître une même entrée chiffrée deux fois ; elle n'est pas copiée.
 */
export async function copierTemoin(de: string, vers: string, cles: ClesRevocations): Promise<BilanCopie> {
  await mkdir(vers, { recursive: true, mode: 0o700 });
  const bilan: BilanCopie = { copies: 0, desaccords: [], illisibles: [], disparues: [] };
  const lireDans = async (dossier: string, numero: number) => {
    const octets = await readFile(path.join(dossier, nomDEntree(numero)));
    try {
      return { octets, texte: JSON.stringify(dechiffrerEntree(cles, numero, octets)) };
    } catch {
      return { octets, texte: null };
    }
  };
  // Les confirmations d'abord : une entrée confirmée après ce point peut manquer à la copie, jamais l'inverse.
  const confirmees = await numerosDe(de, NOM_CONFIRMATION);
  const source = await numerosDe(de);
  for (const numero of source) {
    const { octets, texte } = await lireDans(de, numero);
    if (texte === null) bilan.illisibles.push(numero);
    else if (await poserFichier(vers, nomDEntree(numero), octets)) bilan.copies += 1;
    else if ((await lireDans(vers, numero)).texte !== texte) bilan.desaccords.push(numero);
  }
  for (const numero of confirmees) {
    const nom = nomDeConfirmation(numero);
    await poserFichier(vers, nom, await readFile(path.join(de, nom)));
  }
  const presents = new Set(source);
  bilan.disparues = (await numerosDe(vers)).filter((numero) => !presents.has(numero));
  return bilan;
}
