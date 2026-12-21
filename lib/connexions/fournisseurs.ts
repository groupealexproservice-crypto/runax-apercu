/**
 * Connexions de montres et d'applications. Rien n'est branché tant que le fournisseur n'a pas approuvé
 * l'accès : l'état affiché doit toujours refléter la réalité, jamais une intention.
 *
 * Aucune clé, aucun identifiant d'application n'est demandé ni enregistré ici. Un connecteur ne pourra être
 * ajouté qu'avec une approbation écrite du fournisseur, et ses données seront traitées selon docs/conformite.md.
 *
 * Les textes affichés (nom de l'import de fichiers, état, description) sont dans la langue de la page
 * (lib/i18n/textes/reglages.ts) ; seuls les noms de marque, qui ne se traduisent pas, restent ici.
 */

export type EtatConnexion = 'disponible' | 'en_attente' | 'non_prevu';

/** Description d'un fournisseur : la sienne, ou celle qui vaut pour tous ceux qui attendent une approbation. */
export type TexteFournisseur = 'fichier' | 'strava' | 'approbation';

export interface FournisseurConnexion {
  id: string;
  /** Nom de marque, le même dans chaque langue ; null pour l'import de fichiers, nommé dans la langue de la page. */
  marque: string | null;
  etat: EtatConnexion;
  texte: TexteFournisseur;
}

export const FOURNISSEURS: readonly FournisseurConnexion[] = [
  { id: 'fichier', marque: null, etat: 'disponible', texte: 'fichier' },
  { id: 'strava', marque: 'Strava', etat: 'en_attente', texte: 'strava' },
  { id: 'garmin', marque: 'Garmin Connect', etat: 'en_attente', texte: 'approbation' },
  { id: 'coros', marque: 'COROS', etat: 'en_attente', texte: 'approbation' },
  { id: 'polar', marque: 'Polar', etat: 'en_attente', texte: 'approbation' },
  { id: 'suunto', marque: 'Suunto', etat: 'en_attente', texte: 'approbation' },
];
