/**
 * Magasin de données de l'adaptateur local : un fichier JSON dans le dossier RUNAX_DATA_DIR.
 *
 * - Les écritures passent une à une (file d'attente) : deux modifications simultanées ne se perdent pas. La file est
 *   commune à tout le processus : Next.js compile ce module en plusieurs exemplaires (instrumentation et tâches
 *   planifiées d'un côté, pages et actions de l'autre), et une file propre à chaque exemplaire laisserait une écriture
 *   en effacer une autre.
 * - Une transaction qui ne change rien ne réécrit pas le fichier.
 * - Chaque écriture passe par un fichier temporaire puis un renommage : un arrêt en plein milieu
 *   ne laisse jamais un fichier à moitié écrit.
 * - Un fichier illisible n'est jamais écrasé : le service refuse de démarrer les écritures et signale le problème.
 *
 * Ce magasin sert l'aperçu sur un seul processus. La mise en production passera par PostgreSQL
 * (lib/serveur/depots/postgres.ts, RUNAX_STOCKAGE=postgres) ; ce fichier reste le stockage par défaut jusqu'à la porte G5.
 */

import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { donneesVides, type Donnees } from './modele';

export interface Magasin {
  /** Chemin absolu du fichier de données : il désigne aussi ce que le processus garde en mémoire pour lui. */
  readonly chemin: string;
  lire(): Promise<Donnees>;
  transaction<T>(action: (donnees: Donnees) => T | Promise<T>): Promise<T>;
}

/** Nom du fichier de données dans RUNAX_DATA_DIR (lu aussi par l'outil de migration). */
export const NOM_FICHIER = 'donnees.json';
/**
 * Copie restaurée, en quarantaine. Deux protections : un autre nom, qu'aucun serveur ne lit, même ancien ; et une marque
 * écrite dans les données (`reprise`), qui suit la copie si on la renomme, la déplace ou l'atteint par un lien.
 */
export const NOM_FICHIER_REPRISE = 'donnees-en-quarantaine.json';
const CLES_REQUISES = ['usagers', 'sessions', 'sorties', 'blocages', 'signalements'] as const;

function formeValide(valeur: unknown): valeur is Donnees {
  if (typeof valeur !== 'object' || valeur === null) return false;
  const objet = valeur as Record<string, unknown>;
  if (objet.version !== 1) return false;
  // Le journal d'audit est facultatif : un fichier créé avant lui reste lisible.
  if (objet.audit !== undefined && !Array.isArray(objet.audit)) return false;
  if (objet.plans !== undefined && !Array.isArray(objet.plans)) return false;
  // Coachs, affectations et programmes : facultatifs, comme le journal et les plans.
  // Jetons et file des courriels (A1, 2e partie), consentements (conformité, C1), décisions de modération (C2), avis
  // d'incident (migration 0006) : facultatifs aussi.
  for (const cle of [
    'coachs',
    'affectations',
    'programmes',
    'jetons',
    'courriels',
    'consentements',
    'decisions',
    'avisIncidents',
  ] as const) {
    if (objet[cle] !== undefined && !Array.isArray(objet[cle])) return false;
  }
  return CLES_REQUISES.every((cle) => Array.isArray(objet[cle]));
}

/** Le fichier existe mais n'est pas lisible comme magasin. La cause de quarantaine reste une erreur distincte. */
export class ErreurFichierDonneesIllisible extends Error {
  override name = 'ErreurFichierDonneesIllisible';
}

/** Message sans donnée personnelle : la commande de reprise peut l'afficher. */
export class ErreurQuarantaineFichier extends Error {
  override name = 'ErreurQuarantaineFichier';
}

async function charger(chemin: string, reprise = false): Promise<Donnees> {
  let texte: string;
  try {
    texte = await fs.readFile(chemin, 'utf8');
  } catch (erreur) {
    if (!reprise && (erreur as NodeJS.ErrnoException).code === 'ENOENT') return donneesVides();
    throw erreur;
  }
  let lu: unknown;
  try {
    lu = JSON.parse(texte);
  } catch {
    throw new ErreurFichierDonneesIllisible(
      `Le fichier de données ${chemin} est illisible. Il n'a pas été modifié : vérifiez-le avant de relancer.`,
    );
  }
  if (!formeValide(lu)) {
    throw new ErreurFichierDonneesIllisible(
      `Le fichier de données ${chemin} n'a pas la forme attendue. Il n'a pas été modifié.`,
    );
  }
  const marquee = (lu as { reprise?: unknown }).reprise !== undefined;
  if (marquee !== reprise) {
    throw new ErreurQuarantaineFichier(
      marquee
        ? `Le fichier de données ${chemin} vient d'une restauration, en quarantaine : l'application ne l'ouvre pas.`
        : `Le fichier ${chemin} ne porte pas la marque d'une restauration : la reprise ne l'ouvre pas.`,
    );
  }
  // Un fichier d'avant le journal d'audit est complété ici ; il sera réécrit à la prochaine modification.
  return { ...lu, audit: lu.audit ?? [] };
}

async function ecrire(chemin: string, texte: string): Promise<void> {
  await fs.mkdir(path.dirname(chemin), { recursive: true, mode: 0o700 });
  const temporaire = `${chemin}.${randomUUID()}.tmp`;
  await fs.writeFile(temporaire, texte, { encoding: 'utf8', mode: 0o600 });
  await fs.rename(temporaire, chemin);
}

/** Files d'attente des écritures, une par fichier, rangées sur l'objet global : communes à tout le processus. */
const CLE_FILES = Symbol.for('runax.stockage.files-ecriture');

function filesDuProcessus(): Map<string, Promise<unknown>> {
  const porteur = globalThis as unknown as Record<symbol, Map<string, Promise<unknown>> | undefined>;
  porteur[CLE_FILES] ??= new Map();
  return porteur[CLE_FILES];
}

export function creerMagasin(dossier: string): Magasin {
  return magasinSur(path.resolve(dossier, NOM_FICHIER), false);
}

/** Reprise seulement : la copie restaurée de ce dossier, jamais le fichier d'une application en service. */
export function creerMagasinDeReprise(dossier: string): Magasin {
  return magasinSur(path.resolve(dossier, NOM_FICHIER_REPRISE), true);
}

function magasinSur(chemin: string, reprise: boolean): Magasin {
  const transaction = <T>(action: (donnees: Donnees) => T | Promise<T>): Promise<T> => {
    const files = filesDuProcessus();
    const suivant = (files.get(chemin) ?? Promise.resolve()).then(async () => {
      const donnees = await charger(chemin, reprise);
      const avant = JSON.stringify(donnees);
      const resultat = await action(donnees);
      const apres = JSON.stringify(donnees);
      if (apres !== avant) await ecrire(chemin, apres);
      return resultat;
    });
    files.set(
      chemin,
      suivant.catch(() => undefined),
    );
    return suivant;
  };

  return { chemin, lire: () => charger(chemin, reprise), transaction };
}
