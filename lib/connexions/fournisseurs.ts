/**
 * Connexions de montres et d'applications. Rien n'est branché tant que le fournisseur n'a pas approuvé
 * l'accès : l'état affiché doit toujours refléter la réalité, jamais une intention.
 *
 * Aucune clé, aucun identifiant d'application n'est demandé ni enregistré ici. Un connecteur ne pourra être
 * ajouté qu'avec une approbation écrite du fournisseur, et ses données seront traitées selon docs/conformite.md.
 */

export type EtatConnexion = 'disponible' | 'non_connecte' | 'non_prevu';

export interface FournisseurConnexion {
  id: string;
  nom: string;
  etat: EtatConnexion;
  description: string;
}

const CLES_REQUISES =
  'Non connecté. Les clés partenaire sont requises. Aucune donnée n’est lue tant que la connexion n’est pas ouverte.';

export const FOURNISSEURS: readonly FournisseurConnexion[] = [
  {
    id: 'fichier',
    nom: 'Fichier FIT, GPX ou TCX',
    etat: 'disponible',
    description:
      'Importez le résumé d’une sortie exportée depuis votre montre ou votre téléphone. Le fichier est lu dans votre navigateur ; seuls les chiffres, la date et le titre sont enregistrés si vous le choisissez.',
  },
  {
    id: 'strava',
    nom: 'Strava',
    etat: 'non_connecte',
    description:
      'Non connecté — clés partenaire requises. Les données Strava ne seront jamais partagées avec d’autres membres ni utilisées par l’intelligence artificielle.',
  },
  {
    id: 'garmin',
    nom: 'Garmin Connect',
    etat: 'non_connecte',
    description: CLES_REQUISES,
  },
  {
    id: 'coros',
    nom: 'COROS',
    etat: 'non_connecte',
    description: CLES_REQUISES,
  },
  {
    id: 'polar',
    nom: 'Polar',
    etat: 'non_connecte',
    description: CLES_REQUISES,
  },
  {
    id: 'suunto',
    nom: 'Suunto',
    etat: 'non_connecte',
    description: CLES_REQUISES,
  },
  {
    id: 'healthkit',
    nom: 'Apple HealthKit',
    etat: 'non_connecte',
    description: CLES_REQUISES,
  },
  {
    id: 'health-connect',
    nom: 'Android Health Connect',
    etat: 'non_connecte',
    description: CLES_REQUISES,
  },
  {
    id: 'fitbit',
    nom: 'Fitbit',
    etat: 'non_connecte',
    description: CLES_REQUISES,
  },
];

export const LIBELLES_ETAT: Record<EtatConnexion, string> = {
  disponible: 'Disponible',
  non_connecte: 'Non connecté — clés partenaire requises',
  non_prevu: 'Non prévu',
};
