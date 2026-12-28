/**
 * Témoin du journal des révocations : un dossier hors de la base, un fichier chiffré par entrée (AES-256-GCM).
 *
 * - Un numéro ne s'écrit qu'une fois : le fichier définitif est posé par un lien, qui échoue s'il existe déjà.
 * - Le fichier et le dossier sont forcés sur le disque avant de répondre : une entrée annoncée est durable.
 * - Le numéro est authentifié avec le contenu : un fichier renommé ne se déchiffre pas.
 *
 * Ce dossier ne prouve son indépendance que s'il est monté ailleurs que la base ; sinon il protège d'une ancienne
 * sauvegarde, pas de la perte de la machine.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { link, mkdir, open, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import type { ClesRevocations, EntreeRevocation } from './journal';

const NOM = /^(\d{12})\.revocation$/;
const MAGIE = 'RUNAXRV1';

export interface LectureTemoin {
  /** Entrées lisibles, dans l'ordre des numéros. */
  entrees: EntreeRevocation[];
  /** Numéros dont le fichier est illisible, tronqué ou altéré. */
  illisibles: number[];
}

export interface Temoin {
  /** Écrit une entrée. Faux si ce numéro est déjà pris : rien n'est alors changé. */
  ajouter(entree: EntreeRevocation): Promise<boolean>;
  /** L'entrée de ce numéro, ou null si elle n'existe pas. Lève une erreur si elle est illisible. */
  lire(numero: number): Promise<EntreeRevocation | null>;
  /** Dernier numéro présent, 0 si le témoin est vide. */
  dernier(): Promise<number>;
  toutLire(): Promise<LectureTemoin>;
}

export const nomDEntree = (numero: number) => `${String(numero).padStart(12, '0')}.revocation`;

export function chiffrerEntree(cles: ClesRevocations, entree: EntreeRevocation): Buffer {
  const iv = randomBytes(12);
  const chiffreur = createCipheriv('aes-256-gcm', cles.chiffrement, iv);
  chiffreur.setAAD(Buffer.from(`${MAGIE}\0${entree.numero}`));
  const { numero, id, type, compte, objet, le, precedente, empreinte } = entree;
  const clair = JSON.stringify({ numero, id, type, compte, objet, le, precedente, empreinte });
  const corps = Buffer.concat([chiffreur.update(clair, 'utf8'), chiffreur.final()]);
  return Buffer.concat([Buffer.from(MAGIE), iv, corps, chiffreur.getAuthTag()]);
}

export function dechiffrerEntree(cles: ClesRevocations, numero: number, octets: Buffer): EntreeRevocation {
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

export async function numerosDe(dossier: string): Promise<number[]> {
  const noms = await readdir(dossier);
  return noms.flatMap((nom) => (NOM.test(nom) ? [Number(nom.slice(0, 12))] : [])).sort((a, b) => a - b);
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
  return {
    lire,
    ajouter: (entree) => poserFichier(dossier, nomDEntree(entree.numero), chiffrerEntree(cles, entree)),
    dernier: async () => (await numerosDe(dossier)).at(-1) ?? 0,
    async toutLire() {
      const entrees: EntreeRevocation[] = [];
      const illisibles: number[] = [];
      for (const numero of await numerosDe(dossier)) {
        try {
          const entree = await lire(numero);
          if (entree) entrees.push(entree);
        } catch {
          illisibles.push(numero);
        }
      }
      return { entrees, illisibles };
    },
  };
}

/**
 * Copie les fichiers chiffrés vers un autre dossier, hors de l'hébergement. Rien n'est remplacé : un fichier déjà copié
 * et différent est un désaccord, compté et laissé tel quel. La clé n'est pas nécessaire.
 */
export async function copierTemoin(de: string, vers: string): Promise<{ copies: number; desaccords: number[] }> {
  await mkdir(vers, { recursive: true, mode: 0o700 });
  let copies = 0;
  const desaccords: number[] = [];
  for (const numero of await numerosDe(de)) {
    const nom = nomDEntree(numero);
    const octets = await readFile(path.join(de, nom));
    if (await poserFichier(vers, nom, octets)) copies += 1;
    else if (!octets.equals(await readFile(path.join(vers, nom)))) desaccords.push(numero);
  }
  return { copies, desaccords };
}
