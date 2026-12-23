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

export type EtatConnexion = 'disponible' | 'non_connecte' | 'non_prevu';

/**
 * Description d'un fournisseur : la sienne, celle de tous ceux qui demandent un accès partenaire, ou celle des données
 * de santé du téléphone, que seule une application native peut lire (il n'y en a pas).
 */
export type TexteFournisseur = 'fichier' | 'strava' | 'partenaire' | 'applicationNative';

export interface FournisseurConnexion {
  id: string;
  /** Nom de marque, le même dans chaque langue ; null pour l'import de fichiers, nommé dans la langue de la page. */
  marque: string | null;
  etat: EtatConnexion;
  texte: TexteFournisseur;
}

export const FOURNISSEURS: readonly FournisseurConnexion[] = [
  { id: 'fichier', marque: null, etat: 'disponible', texte: 'fichier' },
  { id: 'strava', marque: 'Strava', etat: 'non_connecte', texte: 'strava' },
  { id: 'garmin', marque: 'Garmin Connect', etat: 'non_connecte', texte: 'partenaire' },
  { id: 'coros', marque: 'COROS', etat: 'non_connecte', texte: 'partenaire' },
  { id: 'polar', marque: 'Polar', etat: 'non_connecte', texte: 'partenaire' },
  { id: 'suunto', marque: 'Suunto', etat: 'non_connecte', texte: 'partenaire' },
  { id: 'healthkit', marque: 'Apple HealthKit', etat: 'non_prevu', texte: 'applicationNative' },
  { id: 'health-connect', marque: 'Android Health Connect', etat: 'non_prevu', texte: 'applicationNative' },
  { id: 'fitbit', marque: 'Fitbit', etat: 'non_connecte', texte: 'partenaire' },
];
