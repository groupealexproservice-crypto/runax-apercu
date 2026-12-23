/**
 * Chiffrement des sauvegardes (A3) : AES-256-GCM, avec une clé de 32 octets lue dans l'environnement, jamais écrite
 * sur disque ni affichée.
 *
 * Format d'un fichier .sauvegarde (version 1) :
 *   en-tête : « RUNAXSV1 » (8 octets) | identifiant de la clé (16 octets) | vecteur d'initialisation aléatoire (12 octets)
 *   corps   : les données chiffrées
 *   fin     : l'étiquette d'authentification GCM (16 octets)
 * L'en-tête entier est authentifié (données associées) : un identifiant de clé ou un vecteur modifié fait échouer le
 * déchiffrement. L'identifiant de la clé est un condensé SHA-256 de la clé : il désigne la clé sans rien en révéler.
 *
 * Un flux GCM produit du clair avant que l'étiquette puisse être vérifiée. Le clair est donc écrit dans un fichier
 * (droits 0600) qui n'est utilisé qu'après la vérification ; si elle échoue, le fichier est effacé.
 * GCM avec un vecteur de 96 bits supporte 64 Gio par message : la sauvegarde refuse au-delà de 32 Gio.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, rm, stat } from 'node:fs/promises';
import { ErreurSauvegarde, type Env } from './types';
import { MARQUE } from '@/lib/ecosysteme/marque';

export const LONGUEUR_CLE = 32;
const MAGIE = Buffer.from('RUNAXSV1', 'ascii');
const TAILLE_ID = 16;
const TAILLE_IV = 12;
const TAILLE_ETIQUETTE = 16;
export const TAILLE_ENTETE = MAGIE.length + TAILLE_ID + TAILLE_IV;
export const TAILLE_MAX_CLAIR = 32 * 1024 ** 3;

export interface CleSauvegarde {
  /** Identifiant public (32 caractères hexadécimaux), écrit dans l'en-tête et le manifeste. */
  id: string;
  cle: Buffer;
}

/** Identifiant public d'une clé : début du SHA-256 de la clé, préfixé pour ne servir qu'à cet usage. */
export function identifiantCle(cle: Buffer): string {
  return createHash('sha256')
    .update('runax-sauvegarde-cle-v1\0')
    .update(cle)
    .digest()
    .subarray(0, TAILLE_ID)
    .toString('hex');
}

const BASE64_32_OCTETS = /^[A-Za-z0-9+/]{43}=$/;

function decoderCle(brute: string, variable: string): CleSauvegarde {
  const texte = brute.trim();
  if (!BASE64_32_OCTETS.test(texte)) {
    throw new ErreurSauvegarde(
      `${variable} doit contenir une clé de 32 octets encodée en base64 (44 caractères, par exemple produite par « openssl rand -base64 32 »).`,
      'configuration',
    );
  }
  const cle = Buffer.from(texte, 'base64');
  return { id: identifiantCle(cle), cle };
}

/**
 * Clés de l'environnement : RUNAX_SAUVEGARDE_CLE chiffre les nouvelles sauvegardes ; RUNAX_SAUVEGARDE_CLES_PRECEDENTES
 * (facultative, séparées par des virgules) permet encore de restaurer les sauvegardes faites avant un changement de clé.
 */
export function lireCles(env: Env = process.env): CleSauvegarde[] {
  const principale = env.RUNAX_SAUVEGARDE_CLE?.trim();
  if (!principale) {
    throw new ErreurSauvegarde(
      'RUNAX_SAUVEGARDE_CLE est absente : aucune clé pour chiffrer ou déchiffrer les sauvegardes.',
      'configuration',
    );
  }
  const cles = [decoderCle(principale, 'RUNAX_SAUVEGARDE_CLE')];
  for (const precedente of (env.RUNAX_SAUVEGARDE_CLES_PRECEDENTES ?? '').split(',')) {
    if (precedente.trim() === '') continue;
    const cle = decoderCle(precedente, 'RUNAX_SAUVEGARDE_CLES_PRECEDENTES');
    if (!cles.some((c) => c.id === cle.id)) cles.push(cle);
  }
  return cles;
}

export interface ResultatChiffrement {
  /** Taille du fichier chiffré, en-tête et étiquette compris. */
  taille: number;
  /** SHA-256 du fichier chiffré tel qu'écrit. */
  sha256: string;
  tailleClaire: number;
}

/**
 * Chiffre un flux dans un nouveau fichier (refus s'il existe déjà, droits 0600). En cas d'échec, le fichier partiel
 * est effacé et l'erreur est relancée.
 */
export async function chiffrerVersFichier(
  source: AsyncIterable<Buffer | string> | Iterable<Buffer | string>,
  destination: string,
  cle: CleSauvegarde,
): Promise<ResultatChiffrement> {
  const iv = randomBytes(TAILLE_IV);
  const entete = Buffer.concat([MAGIE, Buffer.from(cle.id, 'hex'), iv]);
  const chiffreur = createCipheriv('aes-256-gcm', cle.cle, iv);
  chiffreur.setAAD(entete);
  const condense = createHash('sha256');
  const fichier = await open(destination, 'wx', 0o600);
  let taille = 0;
  let tailleClaire = 0;
  const ecrire = async (morceau: Buffer) => {
    if (morceau.length === 0) return;
    condense.update(morceau);
    taille += morceau.length;
    await fichier.write(morceau);
  };
  try {
    await ecrire(entete);
    for await (const brut of source) {
      const morceau = typeof brut === 'string' ? Buffer.from(brut, 'utf8') : brut;
      tailleClaire += morceau.length;
      if (tailleClaire > TAILLE_MAX_CLAIR) {
        throw new ErreurSauvegarde('Sauvegarde de plus de 32 Gio : hors des limites de ce format.', 'source');
      }
      await ecrire(chiffreur.update(morceau));
    }
    await ecrire(chiffreur.final());
    await ecrire(chiffreur.getAuthTag());
    await fichier.sync();
    await fichier.close();
  } catch (erreur) {
    await fichier.close().catch(() => {});
    await rm(destination, { force: true });
    throw erreur;
  }
  return { taille, sha256: condense.digest('hex'), tailleClaire };
}

/** SHA-256 et taille d'un fichier, lu en flux. */
export async function empreinteFichier(chemin: string): Promise<{ taille: number; sha256: string }> {
  const condense = createHash('sha256');
  let taille = 0;
  for await (const morceau of createReadStream(chemin)) {
    condense.update(morceau as Buffer);
    taille += (morceau as Buffer).length;
  }
  return { taille, sha256: condense.digest('hex') };
}

/** Identifiant de la clé qui a chiffré un fichier, lu dans son en-tête ; refus si ce n'est pas une sauvegarde du site. */
export async function lireIdentifiantCle(chemin: string): Promise<string> {
  const { entete } = await lireEnteteEtEtiquette(chemin);
  return entete.subarray(MAGIE.length, MAGIE.length + TAILLE_ID).toString('hex');
}

async function lireEnteteEtEtiquette(chemin: string) {
  const { size } = await stat(chemin);
  if (size < TAILLE_ENTETE + TAILLE_ETIQUETTE) {
    throw new ErreurSauvegarde('Fichier de sauvegarde tronqué : déchiffrement refusé.', 'format');
  }
  const fichier = await open(chemin, 'r');
  try {
    const entete = Buffer.alloc(TAILLE_ENTETE);
    const etiquette = Buffer.alloc(TAILLE_ETIQUETTE);
    await fichier.read(entete, 0, TAILLE_ENTETE, 0);
    await fichier.read(etiquette, 0, TAILLE_ETIQUETTE, size - TAILLE_ETIQUETTE);
    if (!entete.subarray(0, MAGIE.length).equals(MAGIE)) {
      throw new ErreurSauvegarde(
        `Ce fichier n'est pas une sauvegarde ${MARQUE} (format 1) : déchiffrement refusé.`,
        'format',
      );
    }
    return { taille: size, entete, etiquette };
  } finally {
    await fichier.close();
  }
}

/**
 * Déchiffre un fichier .sauvegarde dans un nouveau fichier (refus s'il existe déjà, droits 0600). La clé est choisie
 * d'après l'identifiant de l'en-tête. Si l'étiquette ne correspond pas (fichier modifié, abîmé, ou autre clé), le
 * fichier produit est effacé et rien n'est gardé.
 */
export async function dechiffrerVersFichier(
  source: string,
  cles: readonly CleSauvegarde[],
  destination: string,
): Promise<{ tailleClaire: number; cle: string }> {
  const { taille, entete, etiquette } = await lireEnteteEtEtiquette(source);
  const id = entete.subarray(MAGIE.length, MAGIE.length + TAILLE_ID).toString('hex');
  const cle = cles.find((c) => c.id === id);
  if (!cle) {
    throw new ErreurSauvegarde(
      `Aucune clé configurée ne correspond à cette sauvegarde (clé ${id.slice(0, 8)}…) : ajoutez l'ancienne clé dans RUNAX_SAUVEGARDE_CLES_PRECEDENTES.`,
      'cle',
    );
  }
  const dechiffreur = createDecipheriv('aes-256-gcm', cle.cle, entete.subarray(MAGIE.length + TAILLE_ID));
  dechiffreur.setAAD(entete);
  dechiffreur.setAuthTag(etiquette);
  const fichier = await open(destination, 'wx', 0o600);
  let tailleClaire = 0;
  try {
    const fin = taille - TAILLE_ETIQUETTE - 1;
    if (fin >= TAILLE_ENTETE) {
      for await (const morceau of createReadStream(source, { start: TAILLE_ENTETE, end: fin })) {
        const clair = dechiffreur.update(morceau as Buffer);
        tailleClaire += clair.length;
        if (clair.length > 0) await fichier.write(clair);
      }
    }
    let dernier: Buffer;
    try {
      dernier = dechiffreur.final();
    } catch {
      throw new ErreurSauvegarde(
        "Le fichier de sauvegarde a été modifié ou abîmé (étiquette d'authentification invalide) : rien n'a été gardé.",
        'integrite',
      );
    }
    if (dernier.length > 0) await fichier.write(dernier);
    tailleClaire += dernier.length;
    await fichier.sync();
    await fichier.close();
  } catch (erreur) {
    await fichier.close().catch(() => {});
    await rm(destination, { force: true });
    throw erreur;
  }
  return { tailleClaire, cle: id };
}
