/**
 * Gestion des clés du journal des révocations (SEC-P0-B, décision D6). Génération, rotation simulée, double contrôle.
 * Les deux responsables humains restent « à désigner » : ce fichier n’en nomme aucun.
 *
 * Aucune clé n’est écrite dans le dépôt. Aucune activation avec des données réelles.
 */
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { deriverCles, defautsDeSuite, empreinteEntree, rangDeCle, type EntreeRevocation } from './journal';
import { chiffrerEntree, creerTemoinDossier, dechiffrerEntree } from './temoin';

export const MARQUE_ESSAI = '.runax-essai';
export const CONTENU_MARQUE_ESSAI = 'synthetique';
export const GARDIEN_A_DESIGNER = 'à désigner';

const BASE64_32_OCTETS = /^[A-Za-z0-9+/]{43}=$/;

export class ErreurGestionCles extends Error {}

/** Tire 32 octets. L’appelant les garde hors du dépôt ; cette fonction n’écrit rien. */
export function genererCle(): Buffer {
  return randomBytes(32);
}

export function encoderCle(cle: Uint8Array): string {
  if (cle.byteLength !== 32) throw new ErreurGestionCles('La clé doit faire 32 octets.');
  return Buffer.from(cle).toString('base64');
}

export function decoderCle(texte: string): Buffer {
  const propre = texte.trim();
  if (!BASE64_32_OCTETS.test(propre)) throw new ErreurGestionCles('Clé attendue : 32 octets en base64.');
  return Buffer.from(propre, 'base64');
}

/** Deux personnes distinctes, déjà désignées. Un champ vide ou « à désigner » refuse le geste. */
export function exigerDoubleControle(gardienA: string | undefined, gardienB: string | undefined): [string, string] {
  const a = gardienA?.trim() ?? '';
  const b = gardienB?.trim() ?? '';
  if (!a || !b) throw new ErreurGestionCles('Double contrôle : deux gardiens distincts sont exigés.');
  if (a.toLowerCase() === GARDIEN_A_DESIGNER || b.toLowerCase() === GARDIEN_A_DESIGNER) {
    throw new ErreurGestionCles('Double contrôle : les gardiens sont encore à désigner.');
  }
  if (a === b) throw new ErreurGestionCles('Double contrôle : les deux gardiens doivent être distincts.');
  if (BASE64_32_OCTETS.test(a) || BASE64_32_OCTETS.test(b)) {
    throw new ErreurGestionCles('Double contrôle : un identifiant de gardien ne peut pas être une clé.');
  }
  return [a, b];
}

export function racineDepot(depuis = process.cwd()): string {
  return path.resolve(depuis);
}

/** Une clé, un journal d’accès ou un témoin d’essai n’entrent jamais dans le dépôt. */
export function exigerHorsDepot(cible: string, racine = racineDepot()): void {
  const resolu = path.resolve(cible);
  const relatif = path.relative(racine, resolu);
  if (relatif === '' || (!relatif.startsWith('..') && !path.isAbsolute(relatif))) {
    throw new ErreurGestionCles('Refus : ce chemin est dans le dépôt.');
  }
}

export function rotationSimulee(actuelle: Uint8Array, precedentes: readonly Uint8Array[] = []) {
  const suivante = genererCle();
  return {
    suivante,
    cles: deriverCles(suivante, [actuelle, ...precedentes]),
  };
}

function entree(
  cles: ReturnType<typeof deriverCles>,
  numero: number,
  type: EntreeRevocation['type'],
  le: string,
  precedente: string,
): EntreeRevocation {
  const corps = {
    id: `essai-${numero}`,
    numero,
    type,
    compte: 'c'.repeat(64),
    objet: 'd'.repeat(64),
    le,
    precedente,
    finLot: numero,
  };
  return { ...corps, empreinte: empreinteEntree(cles, corps) };
}

export interface BilanRotationEssai {
  dossier: string;
  lisibleAncienne: boolean;
  nouvellesSigneesParNouvelle: boolean;
  ancienneNEcritPlus: boolean;
  suiteEntiere: boolean;
}

/**
 * Rotation K1 → K2 sur un témoin d’essai jetable, hors dépôt. Les clés restent en mémoire. Le dossier est à détruire
 * par l’appelant.
 */
export async function executerRotationEssai(racineEssai?: string): Promise<BilanRotationEssai> {
  const dossier = racineEssai ?? (await mkdtemp(path.join(os.tmpdir(), 'runax-rotation-essai-')));
  await mkdir(dossier, { recursive: true, mode: 0o700 });
  await writeFile(path.join(dossier, MARQUE_ESSAI), 'essai\n', { mode: 0o600 });
  const k1 = genererCle();
  const anciennes = deriverCles(k1);
  const t0 = '2026-10-01T10:00:00.000Z';
  const t1 = '2026-10-01T11:00:00.000Z';
  const e1 = entree(anciennes, 1, 'ouverture', t0, '');
  const e2 = entree(anciennes, 2, 'sante', t1, e1.empreinte);
  const temoinK1 = creerTemoinDossier(dossier, anciennes);
  if (!(await temoinK1.ajouter(e1)) || !(await temoinK1.ajouter(e2))) {
    throw new ErreurGestionCles('Rotation d’essai : écriture initiale refusée.');
  }
  await temoinK1.confirmer(e1);
  await temoinK1.confirmer(e2);

  const { cles } = rotationSimulee(k1);
  const t2 = '2026-10-01T12:00:00.000Z';
  const e3 = entree(cles, 3, 'battement', t2, e2.empreinte);
  const temoin = creerTemoinDossier(dossier, cles);
  if (!(await temoin.ajouter(e3))) throw new ErreurGestionCles('Rotation d’essai : écriture après rotation refusée.');
  await temoin.confirmer(e3);

  const lecture = await temoin.toutLire();
  const chiffre = chiffrerEntree(cles, e3);
  const relu = dechiffrerEntree(cles, 3, chiffre);
  let ancienneNEcritPlus = false;
  try {
    dechiffrerEntree(anciennes, 3, chiffre);
  } catch {
    ancienneNEcritPlus = true;
  }
  return {
    dossier,
    lisibleAncienne: lecture.entrees[0]?.empreinte === e1.empreinte && lecture.entrees[1]?.empreinte === e2.empreinte,
    nouvellesSigneesParNouvelle: rangDeCle(cles, e3) === 0 && relu.empreinte === e3.empreinte,
    ancienneNEcritPlus: ancienneNEcritPlus && rangDeCle(cles, e3) === 0 && rangDeCle(deriverCles(k1), e3) < 0,
    suiteEntiere: defautsDeSuite(cles, lecture.entrees).length === 0 && lecture.illisibles.length === 0,
  };
}

export async function detruireDossierEssai(dossier: string): Promise<void> {
  await rm(dossier, { recursive: true, force: true });
}
