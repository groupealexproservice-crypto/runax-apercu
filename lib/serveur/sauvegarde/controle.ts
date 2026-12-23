/**
 * Contrôle des sauvegardes et alerte (A3) : à lancer toutes les heures par le planificateur de l'hébergeur
 * (`npm run sauvegarde:controler -- --alerter`). Le code de sortie vaut 1 dès qu'une condition d'alerte est vraie :
 * - aucune sauvegarde réussie dans le dossier ;
 * - la dernière sauvegarde réussie a plus de 26 heures (RPO de 24 heures, plus 2 heures de marge) ;
 * - son fichier chiffré est absent ou ne correspond plus à son manifeste ;
 * - la dernière tentative, plus récente que la dernière réussite, a échoué ;
 * - un manifeste porte un nom de sauvegarde mais est illisible.
 * L'alerte par courriel (RUNAX_SAUVEGARDE_ALERTE_COURRIEL) ne cite que ces constats : ni chemin complet, ni chaîne de
 * connexion, ni donnée.
 */
import path from 'node:path';
import type { EnvoiCourriel } from '../courriel';
import { cheminSauvegarde, listerSauvegardes, lireEtat, verifierFichierSauvegarde } from './manifeste';
import type { Manifeste } from './types';
import { MARQUE } from '@/lib/ecosysteme/marque';

export const AGE_MAX_HEURES_PAR_DEFAUT = 26;
const HEURE_MS = 60 * 60 * 1000;

export interface ResultatControle {
  conforme: boolean;
  derniere: Manifeste | null;
  ageHeures: number | null;
  raisons: string[];
}

export interface OptionsControle {
  dossier: string;
  maintenant?: Date;
  ageMaxHeures?: number;
  /** Relit le fichier chiffré de la dernière sauvegarde pour comparer son SHA-256 au manifeste (défaut : oui). */
  verifierEmpreinte?: boolean;
}

function arrondi(heures: number): string {
  return heures.toLocaleString('fr-CA', { maximumFractionDigits: 1 });
}

export async function controlerSauvegardes(options: OptionsControle): Promise<ResultatControle> {
  const maintenant = options.maintenant ?? new Date();
  const ageMax = options.ageMaxHeures ?? AGE_MAX_HEURES_PAR_DEFAUT;
  const raisons: string[] = [];
  const { sauvegardes, invalides } = await listerSauvegardes(options.dossier);
  const derniere = sauvegardes[0] ?? null;
  let ageHeures: number | null = null;
  if (derniere === null) {
    raisons.push('Aucune sauvegarde réussie dans le dossier des sauvegardes.');
  } else {
    ageHeures = (maintenant.getTime() - Date.parse(derniere.creeLe)) / HEURE_MS;
    if (ageHeures > ageMax) {
      raisons.push(
        `La dernière sauvegarde réussie date de ${arrondi(ageHeures)} h (limite : ${ageMax} h) : ${derniere.nom}.`,
      );
    }
    if (options.verifierEmpreinte !== false) {
      try {
        await verifierFichierSauvegarde(cheminSauvegarde(options.dossier, derniere.nom), derniere);
      } catch {
        raisons.push(`Le fichier chiffré de la dernière sauvegarde est absent ou abîmé : ${derniere.fichier.nom}.`);
      }
    }
  }
  const etat = await lireEtat(options.dossier);
  const tentative = etat?.derniereTentative;
  if (
    tentative?.resultat === 'echec' &&
    (derniere === null || Date.parse(tentative.le) > Date.parse(derniere.creeLe))
  ) {
    raisons.push(
      `La dernière tentative de sauvegarde a échoué le ${tentative.le}${tentative.etape ? ` (étape : ${tentative.etape})` : ''}.`,
    );
  }
  if (invalides.length > 0) {
    raisons.push(`Manifeste(s) illisible(s) : ${invalides.map((f) => path.basename(f)).join(', ')}.`);
  }
  return { conforme: raisons.length === 0, derniere, ageHeures, raisons };
}

/** Envoie l'alerte à l'adresse de l'équipe. Le message ne contient que les constats du contrôle. */
export async function envoyerAlerte(
  raisons: readonly string[],
  destinataire: string,
  envoi: EnvoiCourriel,
): Promise<void> {
  const texte = [
    `Le contrôle des sauvegardes ${MARQUE} signale un problème :`,
    '',
    ...raisons.map((r) => `- ${r}`),
    '',
    'Que faire : vérifier la tâche planifiée de sauvegarde et le dossier des sauvegardes, relancer une sauvegarde',
    '(npm run sauvegarde:creer), puis refaire le contrôle. Procédure complète : docs/sauvegardes.md.',
  ].join('\n');
  await envoi.envoyer({ a: destinataire, sujet: `${MARQUE} : alerte de sauvegarde`, texte });
}
