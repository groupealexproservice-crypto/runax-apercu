/**
 * Manifestes, dossier et rotation des sauvegardes (A3).
 *
 * - Nom : runax-<source>-<AAAAMMJJ>T<HHMMSSmmm>Z, commun au fichier chiffré (.sauvegarde) et au manifeste (.json).
 * - Écritures atomiques : fichier « .partiel » puis renommage ; droits 0600 ; dossier en 0700.
 * - Rotation, après une sauvegarde réussie seulement : les sauvegardes de plus de 30 jours sont retirées, sauf les
 *   7 plus récentes, gardées quel que soit leur âge (si les sauvegardes s'arrêtent, les dernières ne disparaissent
 *   pas). Seuls les fichiers qui portent un nom de sauvegarde BENEX ATHLETIC sont touchés.
 * - etat.json garde la dernière tentative (réussie ou en échec), pour le contrôle et l'alerte.
 */
import { randomBytes } from 'node:crypto';
import { mkdir, open, readdir, readFile, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { empreinteFichier } from './chiffrement';
import {
  ErreurSauvegarde,
  FORMAT_MANIFESTE,
  RAISONS_SAUVEGARDE,
  SOURCES_SAUVEGARDE,
  VERSION_MANIFESTE,
  type Manifeste,
  type SourceSauvegarde,
} from './types';

export const EXTENSION_SAUVEGARDE = '.sauvegarde';
export const EXTENSION_MANIFESTE = '.json';
export const EXTENSION_PARTIEL = '.partiel';
export const NOM_ETAT = 'etat.json';

const JOUR_MS = 24 * 60 * 60 * 1000;
export const RETENTION_JOURS_PAR_DEFAUT = 30;
export const GARDER_AU_MOINS = 7;

const MOTIF_NOM = /^runax-(postgres|fichier)-(\d{8})T(\d{9})Z$/;

function deuxChiffres(n: number, longueur = 2): string {
  return String(n).padStart(longueur, '0');
}

/** Nom d'une sauvegarde faite à cet instant. */
export function nomSauvegarde(source: SourceSauvegarde, instant: Date): string {
  const date = `${instant.getUTCFullYear()}${deuxChiffres(instant.getUTCMonth() + 1)}${deuxChiffres(instant.getUTCDate())}`;
  const heure = `${deuxChiffres(instant.getUTCHours())}${deuxChiffres(instant.getUTCMinutes())}${deuxChiffres(instant.getUTCSeconds())}${deuxChiffres(instant.getUTCMilliseconds(), 3)}`;
  return `runax-${source}-${date}T${heure}Z`;
}

/** Instant encodé dans un nom de sauvegarde, ou null si le nom n'en est pas un. */
export function instantDuNom(nom: string): Date | null {
  const morceaux = MOTIF_NOM.exec(nom);
  if (!morceaux) return null;
  const [, , date = '', heure = ''] = morceaux;
  const iso = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}T${heure.slice(0, 2)}:${heure.slice(2, 4)}:${heure.slice(4, 6)}.${heure.slice(6, 9)}Z`;
  const instant = new Date(iso);
  return Number.isNaN(instant.getTime()) ? null : instant;
}

/** Crée le dossier des sauvegardes s'il manque (droits 0700). */
export async function preparerDossier(dossier: string): Promise<void> {
  await mkdir(dossier, { recursive: true, mode: 0o700 });
}

/** Écrit un fichier texte de façon atomique (fichier partiel, synchronisation, renommage), droits 0600. */
export async function ecrireAtomiquement(chemin: string, texte: string): Promise<void> {
  const partiel = `${chemin}.${randomBytes(4).toString('hex')}${EXTENSION_PARTIEL}`;
  const fichier = await open(partiel, 'wx', 0o600);
  try {
    await fichier.writeFile(texte, 'utf8');
    await fichier.sync();
  } finally {
    await fichier.close();
  }
  try {
    await rename(partiel, chemin);
  } catch (erreur) {
    await rm(partiel, { force: true });
    throw erreur;
  }
}

export function cheminSauvegarde(dossier: string, nom: string): string {
  return path.join(dossier, `${nom}${EXTENSION_SAUVEGARDE}`);
}

export function cheminManifeste(dossier: string, nom: string): string {
  return path.join(dossier, `${nom}${EXTENSION_MANIFESTE}`);
}

export async function ecrireManifeste(dossier: string, manifeste: Manifeste): Promise<void> {
  await ecrireAtomiquement(cheminManifeste(dossier, manifeste.nom), `${JSON.stringify(manifeste, null, 2)}\n`);
}

function estChaine(valeur: unknown): valeur is string {
  return typeof valeur === 'string';
}

function estEntier(valeur: unknown): valeur is number {
  return typeof valeur === 'number' && Number.isInteger(valeur) && valeur >= 0;
}

/** Valide la forme d'un manifeste lu sur disque. Renvoie null s'il n'est pas conforme. */
export function validerManifeste(brut: unknown): Manifeste | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const m = brut as Record<string, unknown>;
  const fichier = m.fichier as Record<string, unknown> | undefined;
  const chiffrement = m.chiffrement as Record<string, unknown> | undefined;
  const tables = m.tables as Record<string, unknown> | undefined;
  if (m.format !== FORMAT_MANIFESTE || m.version !== VERSION_MANIFESTE) return null;
  if (!estChaine(m.nom) || instantDuNom(m.nom) === null) return null;
  if (!SOURCES_SAUVEGARDE.includes(m.source as never) || !RAISONS_SAUVEGARDE.includes(m.raison as never)) return null;
  if (!estChaine(m.creeLe) || Number.isNaN(Date.parse(m.creeLe)) || !estEntier(m.dureeMs)) return null;
  if (!fichier || !estChaine(fichier.nom) || !estEntier(fichier.taille) || !estChaine(fichier.sha256)) return null;
  if (fichier.nom !== `${m.nom}${EXTENSION_SAUVEGARDE}` || !/^[0-9a-f]{64}$/.test(fichier.sha256)) return null;
  if (!chiffrement || chiffrement.algorithme !== 'AES-256-GCM' || !estChaine(chiffrement.cle)) return null;
  if (!Array.isArray(m.migrations) || !m.migrations.every(estChaine)) return null;
  if (typeof tables !== 'object' || tables === null) return null;
  for (const table of Object.values(tables)) {
    const t = table as Record<string, unknown> | null;
    if (!t || !estEntier(t.lignes) || !estChaine(t.empreinte)) return null;
  }
  if (typeof m.sequences !== 'object' || m.sequences === null || Array.isArray(m.sequences)) return null;
  for (const valeur of Object.values(m.sequences)) {
    if (valeur !== null && (typeof valeur !== 'string' || !/^-?\d{1,20}$/.test(valeur))) return null;
  }
  return brut as Manifeste;
}

/** Lit et valide un manifeste ; refuse un manifeste absent ou non conforme. */
export async function lireManifeste(chemin: string): Promise<Manifeste> {
  let brut: unknown;
  try {
    brut = JSON.parse(await readFile(chemin, 'utf8')) as unknown;
  } catch (erreur) {
    if ((erreur as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new ErreurSauvegarde(`Manifeste introuvable : ${path.basename(chemin)}.`, 'format');
    }
    throw new ErreurSauvegarde(`Manifeste illisible : ${path.basename(chemin)}.`, 'format');
  }
  const manifeste = validerManifeste(brut);
  if (!manifeste) throw new ErreurSauvegarde(`Manifeste non conforme : ${path.basename(chemin)}.`, 'format');
  return manifeste;
}

/** Manifeste qui accompagne un fichier .sauvegarde (même nom, dans le même dossier). */
export async function manifesteDe(cheminFichier: string): Promise<Manifeste> {
  const base = path.basename(cheminFichier);
  if (!base.endsWith(EXTENSION_SAUVEGARDE)) {
    throw new ErreurSauvegarde(`Fichier attendu en ${EXTENSION_SAUVEGARDE} : ${base}.`, 'format');
  }
  const nom = base.slice(0, -EXTENSION_SAUVEGARDE.length);
  const manifeste = await lireManifeste(cheminManifeste(path.dirname(cheminFichier), nom));
  if (manifeste.nom !== nom) {
    throw new ErreurSauvegarde(`Le manifeste ne décrit pas ${base}.`, 'format');
  }
  return manifeste;
}

export interface ContenuDossier {
  /** Sauvegardes complètes, de la plus récente à la plus ancienne. */
  sauvegardes: Manifeste[];
  /** Manifestes portant un nom de sauvegarde mais illisibles ou non conformes. */
  invalides: string[];
}

/** Sauvegardes du dossier, d'après leurs manifestes. */
export async function listerSauvegardes(dossier: string): Promise<ContenuDossier> {
  let fichiers: string[];
  try {
    fichiers = await readdir(dossier);
  } catch (erreur) {
    if ((erreur as NodeJS.ErrnoException).code === 'ENOENT') return { sauvegardes: [], invalides: [] };
    throw erreur;
  }
  const sauvegardes: Manifeste[] = [];
  const invalides: string[] = [];
  for (const fichier of fichiers.sort()) {
    if (!fichier.endsWith(EXTENSION_MANIFESTE)) continue;
    const nom = fichier.slice(0, -EXTENSION_MANIFESTE.length);
    if (instantDuNom(nom) === null) continue;
    try {
      const manifeste = await lireManifeste(path.join(dossier, fichier));
      if (manifeste.nom === nom) sauvegardes.push(manifeste);
      else invalides.push(fichier);
    } catch {
      invalides.push(fichier);
    }
  }
  sauvegardes.sort((a, b) => Date.parse(b.creeLe) - Date.parse(a.creeLe) || b.nom.localeCompare(a.nom));
  return { sauvegardes, invalides };
}

export interface ReglesRotation {
  retentionJours?: number;
  garderAuMoins?: number;
}

/** Sauvegardes à retirer : plus vieilles que la rétention, hors des plus récentes toujours gardées. */
export function aRetirer(
  sauvegardes: readonly Manifeste[],
  maintenant: Date,
  regles: ReglesRotation = {},
): Manifeste[] {
  const retention = (regles.retentionJours ?? RETENTION_JOURS_PAR_DEFAUT) * JOUR_MS;
  const garder = regles.garderAuMoins ?? GARDER_AU_MOINS;
  const triees = [...sauvegardes].sort((a, b) => Date.parse(b.creeLe) - Date.parse(a.creeLe));
  return triees.slice(garder).filter((m) => maintenant.getTime() - Date.parse(m.creeLe) > retention);
}

/**
 * Applique la rotation : retire les sauvegardes trop anciennes (fichier chiffré, puis manifeste), puis les restes
 * d'opérations interrompues portant un nom de sauvegarde (fichiers partiels de plus d'un jour, fichiers chiffrés
 * sans manifeste plus vieux que la rétention). Renvoie les noms retirés.
 */
export async function appliquerRotation(
  dossier: string,
  maintenant: Date,
  regles: ReglesRotation = {},
): Promise<string[]> {
  const { sauvegardes } = await listerSauvegardes(dossier);
  const retirees: string[] = [];
  for (const manifeste of aRetirer(sauvegardes, maintenant, regles)) {
    await rm(cheminSauvegarde(dossier, manifeste.nom), { force: true });
    await rm(cheminManifeste(dossier, manifeste.nom), { force: true });
    retirees.push(manifeste.nom);
  }
  const connus = new Set(sauvegardes.map((m) => m.nom));
  const retention = (regles.retentionJours ?? RETENTION_JOURS_PAR_DEFAUT) * JOUR_MS;
  for (const fichier of await readdir(dossier)) {
    const nom = fichier.split('.')[0] ?? '';
    const instant = instantDuNom(nom);
    if (instant === null) continue;
    const age = maintenant.getTime() - instant.getTime();
    const partiel = fichier.endsWith(EXTENSION_PARTIEL) && age > JOUR_MS;
    const orphelin = fichier === `${nom}${EXTENSION_SAUVEGARDE}` && !connus.has(nom) && age > retention;
    if (partiel || orphelin) {
      await rm(path.join(dossier, fichier), { force: true });
      retirees.push(fichier);
    }
  }
  return retirees;
}

export interface EtatSauvegardes {
  derniereTentative: {
    le: string;
    resultat: 'reussie' | 'echec';
    /** Nom de la sauvegarde réussie. */
    nom?: string;
    /** Étape en échec (code d'erreur), jamais un message brut d'outil. */
    etape?: string;
  };
}

export async function ecrireEtat(dossier: string, etat: EtatSauvegardes): Promise<void> {
  await ecrireAtomiquement(path.join(dossier, NOM_ETAT), `${JSON.stringify(etat, null, 2)}\n`);
}

export async function lireEtat(dossier: string): Promise<EtatSauvegardes | null> {
  try {
    const brut = JSON.parse(await readFile(path.join(dossier, NOM_ETAT), 'utf8')) as EtatSauvegardes;
    const tentative = brut?.derniereTentative;
    if (!tentative || !estChaine(tentative.le) || !['reussie', 'echec'].includes(tentative.resultat)) return null;
    return brut;
  } catch {
    return null;
  }
}

/** Vrai si le chemin existe. */
export async function existe(chemin: string): Promise<boolean> {
  try {
    await stat(chemin);
    return true;
  } catch {
    return false;
  }
}

/** Vérifie qu'un fichier chiffré correspond à son manifeste (taille et SHA-256), sans clé. */
export async function verifierFichierSauvegarde(fichier: string, manifeste: Manifeste): Promise<void> {
  let lu;
  try {
    lu = await empreinteFichier(fichier);
  } catch {
    throw new ErreurSauvegarde(`Fichier de sauvegarde introuvable : ${path.basename(fichier)}.`, 'integrite');
  }
  if (lu.taille !== manifeste.fichier.taille || lu.sha256 !== manifeste.fichier.sha256) {
    throw new ErreurSauvegarde(
      'Le fichier de sauvegarde ne correspond pas à son manifeste (taille ou SHA-256) : il a été modifié ou abîmé.',
      'integrite',
    );
  }
}
