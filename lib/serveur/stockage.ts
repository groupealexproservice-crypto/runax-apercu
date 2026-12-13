/**
 * Magasin de données de l'adaptateur local : un fichier JSON dans le dossier RUNAX_DATA_DIR.
 *
 * - Les écritures passent une à une (file d'attente) : deux modifications simultanées ne se perdent pas.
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
  lire(): Promise<Donnees>;
  transaction<T>(action: (donnees: Donnees) => T | Promise<T>): Promise<T>;
}

/** Nom du fichier de données dans RUNAX_DATA_DIR (lu aussi par l'outil de migration). */
export const NOM_FICHIER = 'donnees.json';
const CLES_REQUISES = ['usagers', 'sessions', 'sorties', 'blocages', 'signalements'] as const;

function formeValide(valeur: unknown): valeur is Donnees {
  if (typeof valeur !== 'object' || valeur === null) return false;
  const objet = valeur as Record<string, unknown>;
  if (objet.version !== 1) return false;
  // Le journal d'audit est facultatif : un fichier créé avant lui reste lisible.
  if (objet.audit !== undefined && !Array.isArray(objet.audit)) return false;
  if (objet.plans !== undefined && !Array.isArray(objet.plans)) return false;
  // Coachs, affectations et programmes : facultatifs, comme le journal et les plans.
  for (const cle of ['coachs', 'affectations', 'programmes'] as const) {
    if (objet[cle] !== undefined && !Array.isArray(objet[cle])) return false;
  }
  return CLES_REQUISES.every((cle) => Array.isArray(objet[cle]));
}

async function charger(chemin: string): Promise<Donnees> {
  let texte: string;
  try {
    texte = await fs.readFile(chemin, 'utf8');
  } catch (erreur) {
    if ((erreur as NodeJS.ErrnoException).code === 'ENOENT') return donneesVides();
    throw erreur;
  }
  let lu: unknown;
  try {
    lu = JSON.parse(texte);
  } catch {
    throw new Error(
      `Le fichier de données ${chemin} est illisible. Il n'a pas été modifié : vérifiez-le avant de relancer.`,
    );
  }
  if (!formeValide(lu)) {
    throw new Error(`Le fichier de données ${chemin} n'a pas la forme attendue. Il n'a pas été modifié.`);
  }
  // Un fichier d'avant le journal d'audit est complété ici ; il sera réécrit à la prochaine modification.
  return { ...lu, audit: lu.audit ?? [] };
}

async function ecrire(chemin: string, donnees: Donnees): Promise<void> {
  await fs.mkdir(path.dirname(chemin), { recursive: true, mode: 0o700 });
  const temporaire = `${chemin}.${randomUUID()}.tmp`;
  await fs.writeFile(temporaire, JSON.stringify(donnees), { encoding: 'utf8', mode: 0o600 });
  await fs.rename(temporaire, chemin);
}

export function creerMagasin(dossier: string): Magasin {
  const chemin = path.join(dossier, NOM_FICHIER);
  let file: Promise<unknown> = Promise.resolve();

  const transaction = <T>(action: (donnees: Donnees) => T | Promise<T>): Promise<T> => {
    const suivant = file.then(async () => {
      const donnees = await charger(chemin);
      const resultat = await action(donnees);
      await ecrire(chemin, donnees);
      return resultat;
    });
    file = suivant.catch(() => undefined);
    return suivant;
  };

  return { lire: () => charger(chemin), transaction };
}
