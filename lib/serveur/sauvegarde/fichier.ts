/**
 * Sauvegarde et restauration du stockage fichier JSON (A3), pour les installations qui n'utilisent pas encore
 * PostgreSQL. Le magasin écrit son fichier par renommage atomique : une lecture voit toujours une version complète.
 *
 * Sauvegarde : les octets du fichier sont chiffrés tels quels ; le manifeste donne, pour chaque collection, le nombre
 * d'éléments et le SHA-256 de sa forme JSON.
 * Restauration : vers un dossier sans fichier de données (aucun écrasement). Le clair est écrit dans un fichier
 * partiel du dossier cible, vérifié (étiquette GCM, JSON lisible, collections identiques au manifeste), ses partages
 * encore ouverts sont fermés, puis il est renommé.
 */
import { createHash } from 'node:crypto';
import { open, readFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import type { LabRapportPartageStocke, PartageSuiviStocke } from '../modele-decrit';
import { NOM_FICHIER, NOM_FICHIER_REPRISE } from '../stockage';
import { chiffrerVersFichier, dechiffrerVersFichier, type CleSauvegarde } from './chiffrement';
import {
  cheminSauvegarde,
  ecrireManifeste,
  existe,
  EXTENSION_PARTIEL,
  EXTENSION_SAUVEGARDE,
  manifesteDe,
  nomSauvegarde,
  preparerDossier,
  verifierFichierSauvegarde,
} from './manifeste';
import {
  chronometrer,
  ErreurSauvegarde,
  type EmpreinteTable,
  type Manifeste,
  type RaisonSauvegarde,
  type RapportRestauration,
  type SuiviEtapes,
} from './types';

/** Nombre d'éléments et SHA-256 de chaque collection (liste de premier niveau) du fichier de données. */
export function empreintesCollections(texte: string): Record<string, EmpreinteTable> {
  let donnees: unknown;
  try {
    donnees = JSON.parse(texte) as unknown;
  } catch {
    throw new ErreurSauvegarde(`Le fichier ${NOM_FICHIER} n'est pas un JSON lisible.`, 'verification');
  }
  if (typeof donnees !== 'object' || donnees === null || Array.isArray(donnees)) {
    throw new ErreurSauvegarde(`Le fichier ${NOM_FICHIER} n'a pas la forme attendue.`, 'verification');
  }
  const collections: Record<string, EmpreinteTable> = {};
  for (const [nom, valeur] of Object.entries(donnees).sort(([a], [b]) => a.localeCompare(b))) {
    if (!Array.isArray(valeur)) continue;
    collections[nom] = {
      lignes: valeur.length,
      empreinte: createHash('sha256').update(JSON.stringify(valeur), 'utf8').digest('hex'),
    };
  }
  return collections;
}

export interface OptionsSauvegardeFichier {
  dossierDonnees: string;
  dossier: string;
  cle: CleSauvegarde;
  raison: RaisonSauvegarde;
  maintenant?: () => Date;
}

export async function sauvegarderFichier(options: OptionsSauvegardeFichier): Promise<Manifeste> {
  const debut = performance.now();
  const creeLe = (options.maintenant ?? (() => new Date()))();
  const nom = nomSauvegarde('fichier', creeLe);
  let octets: Buffer;
  try {
    octets = await readFile(path.join(options.dossierDonnees, NOM_FICHIER));
  } catch (erreur) {
    if ((erreur as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new ErreurSauvegarde(`Aucun fichier ${NOM_FICHIER} dans le dossier des données.`, 'source');
    }
    throw erreur;
  }
  const tables = empreintesCollections(octets.toString('utf8'));
  await preparerDossier(options.dossier);
  const final = cheminSauvegarde(options.dossier, nom);
  const partiel = `${final}${EXTENSION_PARTIEL}`;
  const chiffre = await chiffrerVersFichier([octets], partiel, options.cle);
  await rename(partiel, final);
  const manifeste: Manifeste = {
    format: 'runax-sauvegarde',
    version: 1,
    nom,
    source: 'fichier',
    raison: options.raison,
    creeLe: creeLe.toISOString(),
    dureeMs: Math.round(performance.now() - debut),
    fichier: { nom: `${nom}${EXTENSION_SAUVEGARDE}`, taille: chiffre.taille, sha256: chiffre.sha256 },
    chiffrement: { algorithme: 'AES-256-GCM', cle: options.cle.id },
    base: null,
    versions: null,
    migrations: [],
    tables,
    sequences: {},
  };
  try {
    await ecrireManifeste(options.dossier, manifeste);
  } catch (erreur) {
    await rm(final, { force: true });
    throw erreur;
  }
  return manifeste;
}

export interface OptionsRestaurationFichier {
  fichier: string;
  versDossier: string;
  cles: readonly CleSauvegarde[];
  suivi?: SuiviEtapes;
}

/** Marque la copie en quarantaine. Même règle que pour PostgreSQL : aucun partage ne revient ouvert, il a pu être retiré depuis la sauvegarde. */
async function fermerPartagesEtMarquer(chemin: string, sha256: string): Promise<number> {
  const donnees = JSON.parse(await readFile(chemin, 'utf8')) as {
    partagesSuivi?: Partial<PartageSuiviStocke>[];
    labRapportsPartages?: Partial<LabRapportPartageStocke>[];
  };
  const partages = [...(donnees.partagesSuivi ?? []), ...(donnees.labRapportsPartages ?? [])];
  const ouverts = partages.filter((partage) => !partage.retireLe);
  const instant = new Date().toISOString();
  for (const partage of ouverts) partage.retireLe = instant;
  const fichier = await open(chemin, 'w', 0o600);
  try {
    await fichier.writeFile(JSON.stringify({ ...donnees, reprise: { sha256 } }, null, 2));
    await fichier.sync();
  } finally {
    await fichier.close();
  }
  return ouverts.length;
}

export async function restaurerFichier(options: OptionsRestaurationFichier): Promise<RapportRestauration> {
  const manifeste = await manifesteDe(options.fichier);
  if (manifeste.source !== 'fichier') {
    throw new ErreurSauvegarde("Cette sauvegarde n'est pas celle du stockage fichier.", 'format');
  }
  await chronometrer(options.suivi, 'vérification du fichier', () =>
    verifierFichierSauvegarde(options.fichier, manifeste),
  );
  const cible = path.join(options.versDossier, NOM_FICHIER_REPRISE);
  await preparerDossier(options.versDossier);
  const present = (await existe(cible)) ? NOM_FICHIER_REPRISE : NOM_FICHIER;
  if (await existe(path.join(options.versDossier, present))) {
    throw new ErreurSauvegarde(
      `Le dossier cible contient déjà ${present} : la restauration n'écrase rien. Rien n'a été fait.`,
      'cible',
    );
  }
  const partiel = path.join(options.versDossier, `.${manifeste.nom}.restauration${EXTENSION_PARTIEL}`);
  await rm(partiel, { force: true });
  try {
    await chronometrer(options.suivi, 'déchiffrement', () =>
      dechiffrerVersFichier(options.fichier, options.cles, partiel),
    );
    const lues = await chronometrer(options.suivi, 'vérification des données', async () =>
      empreintesCollections(await readFile(partiel, 'utf8')),
    );
    const ecarts: string[] = [];
    const noms = new Set([...Object.keys(manifeste.tables), ...Object.keys(lues)]);
    for (const nom of [...noms].sort()) {
      const a = manifeste.tables[nom];
      const b = lues[nom];
      if (!a || !b || a.lignes !== b.lignes || a.empreinte !== b.empreinte) ecarts.push(nom);
    }
    if (ecarts.length > 0) {
      throw new ErreurSauvegarde(
        `Les données restaurées diffèrent du manifeste pour : ${ecarts.join(', ')}.`,
        'verification',
      );
    }
    const partagesFermes = await fermerPartagesEtMarquer(partiel, manifeste.fichier.sha256);
    await rename(partiel, cible);
    const dossier = await open(options.versDossier, 'r');
    try {
      await dossier.sync();
    } finally {
      await dossier.close();
    }
    const tables = Object.values(lues);
    return {
      manifeste,
      tables: tables.length,
      lignes: tables.reduce((somme, t) => somme + t.lignes, 0),
      partagesFermes,
    };
  } finally {
    await rm(partiel, { force: true });
  }
}
