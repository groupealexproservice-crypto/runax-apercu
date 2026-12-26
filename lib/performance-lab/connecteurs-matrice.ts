/**
 * Matrice des connecteurs. Aucun fournisseur n'est présenté comme connecté.
 * L'accès réel attend l'approbation écrite de chaque service. Strava reste soumis aux restrictions du dépôt.
 */

export interface LigneMatriceConnecteur {
  id: string;
  acces: 'fichier' | 'partenaire-requis' | 'application-native' | 'restreint';
  sens: 'import-fichier' | 'aucun' | 'lecture-native';
  supportNatif: boolean;
  consentement: string;
  revocation: string;
  etatProduit: 'disponible' | 'non_connecte' | 'non_prevu';
}

export const MATRICE_CONNECTEURS: readonly LigneMatriceConnecteur[] = [
  {
    id: 'fichier',
    acces: 'fichier',
    sens: 'import-fichier',
    supportNatif: false,
    consentement: 'La personne choisit le fichier et les zones de confidentialité GPS.',
    revocation: 'Suppression de la sortie au journal.',
    etatProduit: 'disponible',
  },
  {
    id: 'garmin',
    acces: 'partenaire-requis',
    sens: 'aucun',
    supportNatif: false,
    consentement: 'OAuth Garmin Activity API, après approbation écrite. Priorité proposée, non confirmée.',
    revocation: 'Retrait dans le service et dans Connexions, jetons détruits.',
    etatProduit: 'non_connecte',
  },
  {
    id: 'coros',
    acces: 'partenaire-requis',
    sens: 'aucun',
    supportNatif: false,
    consentement: 'Accès partenaire COROS, non demandé.',
    revocation: 'Retrait bilatéral une fois branché.',
    etatProduit: 'non_connecte',
  },
  {
    id: 'polar',
    acces: 'partenaire-requis',
    sens: 'aucun',
    supportNatif: false,
    consentement: 'Accès partenaire Polar, non demandé.',
    revocation: 'Retrait bilatéral une fois branché.',
    etatProduit: 'non_connecte',
  },
  {
    id: 'suunto',
    acces: 'partenaire-requis',
    sens: 'aucun',
    supportNatif: false,
    consentement: 'Accès partenaire Suunto, non demandé.',
    revocation: 'Retrait bilatéral une fois branché.',
    etatProduit: 'non_connecte',
  },
  {
    id: 'fitbit',
    acces: 'partenaire-requis',
    sens: 'aucun',
    supportNatif: false,
    consentement: 'Accès partenaire Fitbit, non demandé.',
    revocation: 'Retrait bilatéral une fois branché.',
    etatProduit: 'non_connecte',
  },
  {
    id: 'healthkit',
    acces: 'application-native',
    sens: 'lecture-native',
    supportNatif: true,
    consentement: 'Autorisation HealthKit dans le téléphone ; le site ne peut pas lire ces données.',
    revocation: 'Réglages Santé du téléphone.',
    etatProduit: 'non_prevu',
  },
  {
    id: 'health-connect',
    acces: 'application-native',
    sens: 'lecture-native',
    supportNatif: true,
    consentement: 'Permission Health Connect dans Android ; le site ne peut pas lire ces données.',
    revocation: 'Réglages Health Connect.',
    etatProduit: 'non_prevu',
  },
  {
    id: 'strava',
    acces: 'restreint',
    sens: 'aucun',
    supportNatif: false,
    consentement: 'Import de fichier seulement. API : 7 jours, pas de stats, pas d’IA, pas de coach.',
    revocation: 'Sans objet tant que l’API n’est pas branchée.',
    etatProduit: 'non_connecte',
  },
];

export function aucunFournisseurConnecte(): boolean {
  return MATRICE_CONNECTEURS.filter((l) => l.id !== 'fichier').every((l) => l.etatProduit !== 'disponible');
}
