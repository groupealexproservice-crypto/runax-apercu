/**
 * Connexions de montres et d'applications. Rien n'est branché tant que le fournisseur n'a pas approuvé
 * l'accès : l'état affiché doit toujours refléter la réalité, jamais une intention.
 *
 * Aucune clé, aucun identifiant d'application n'est demandé ni enregistré ici. Un connecteur ne pourra être
 * ajouté qu'avec une approbation écrite du fournisseur, et ses données seront traitées selon docs/conformite.md.
 */

export type EtatConnexion = 'disponible' | 'en_attente' | 'non_prevu';

export interface FournisseurConnexion {
  id: string;
  nom: string;
  etat: EtatConnexion;
  description: string;
}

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
    etat: 'en_attente',
    description:
      'Aucune connexion n’est ouverte. Les données Strava ne seront jamais partagées avec d’autres membres ni utilisées par l’intelligence artificielle.',
  },
  {
    id: 'garmin',
    nom: 'Garmin Connect',
    etat: 'en_attente',
    description: 'Aucune connexion n’est ouverte. L’accès dépend de l’approbation du fournisseur.',
  },
  {
    id: 'coros',
    nom: 'COROS',
    etat: 'en_attente',
    description: 'Aucune connexion n’est ouverte. L’accès dépend de l’approbation du fournisseur.',
  },
  {
    id: 'polar',
    nom: 'Polar',
    etat: 'en_attente',
    description: 'Aucune connexion n’est ouverte. L’accès dépend de l’approbation du fournisseur.',
  },
  {
    id: 'suunto',
    nom: 'Suunto',
    etat: 'en_attente',
    description: 'Aucune connexion n’est ouverte. L’accès dépend de l’approbation du fournisseur.',
  },
];

export const LIBELLES_ETAT: Record<EtatConnexion, string> = {
  disponible: 'Disponible',
  en_attente: 'En attente d’approbation',
  non_prevu: 'Non prévu',
};
