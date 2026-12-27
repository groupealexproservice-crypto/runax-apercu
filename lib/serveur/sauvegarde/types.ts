/**
 * Types communs des sauvegardes (A3). Politique et mode d'emploi : docs/sauvegardes.md.
 *
 * Une sauvegarde est faite de deux fichiers dans RUNAX_SAUVEGARDE_DOSSIER :
 * - `<nom>.sauvegarde` : la copie logique chiffrée (AES-256-GCM, lib/serveur/sauvegarde/chiffrement.ts) ;
 * - `<nom>.json` : le manifeste, en clair, sans aucune donnée personnelle ni secret : taille et SHA-256 du fichier
 *   chiffré, identifiant de la clé, versions, migrations, nombre de lignes et empreinte de chaque table.
 * Elle n'existe que si les deux fichiers sont là : le manifeste est écrit en dernier.
 */

export type Env = Record<string, string | undefined>;

export const SOURCES_SAUVEGARDE = ['postgres', 'fichier'] as const;
export type SourceSauvegarde = (typeof SOURCES_SAUVEGARDE)[number];

export const RAISONS_SAUVEGARDE = ['planifiee', 'avant-migration', 'manuelle', 'exercice'] as const;
export type RaisonSauvegarde = (typeof RAISONS_SAUVEGARDE)[number];

/** Nombre de lignes et SHA-256 du contenu d'une table (ou d'une collection du fichier JSON). */
export interface EmpreinteTable {
  lignes: number;
  empreinte: string;
}

export const FORMAT_MANIFESTE = 'runax-sauvegarde';
export const VERSION_MANIFESTE = 1;

export interface Manifeste {
  format: typeof FORMAT_MANIFESTE;
  version: typeof VERSION_MANIFESTE;
  /** Nom commun des deux fichiers, sans extension : runax-<source>-<horodatage>. */
  nom: string;
  source: SourceSauvegarde;
  raison: RaisonSauvegarde;
  creeLe: string;
  dureeMs: number;
  fichier: { nom: string; taille: number; sha256: string };
  chiffrement: { algorithme: 'AES-256-GCM'; cle: string };
  /** Base sauvegardée (PostgreSQL) ; null pour le fichier JSON. */
  base: string | null;
  /** Versions du serveur et de l'outil (pg_dump) ; null pour le fichier JSON. */
  versions: { serveur: string; serveurMajeure: number; outil: string; outilMajeure: number } | null;
  /** Migrations appliquées au moment de la sauvegarde (vide pour le fichier JSON). */
  migrations: string[];
  /** Clé : « schéma.table » pour PostgreSQL, nom de la collection pour le fichier JSON. */
  tables: Record<string, EmpreinteTable>;
  /**
   * Dernière valeur de chaque séquence (PostgreSQL), lue au début de la sauvegarde. Les séquences échappent à
   * l'instantané : c'est une borne inférieure, que la base restaurée doit atteindre ou dépasser.
   */
  sequences: Record<string, string | null>;
}

export type CodeErreurSauvegarde =
  'configuration' | 'source' | 'format' | 'cle' | 'integrite' | 'version' | 'cible' | 'outil' | 'verification';

/**
 * Refus ou échec d'une sauvegarde ou d'une restauration. Le message ne contient ni chaîne de connexion, ni clé, ni
 * valeur lue dans les données : il peut être affiché et envoyé dans une alerte.
 */
export class ErreurSauvegarde extends Error {
  readonly code: CodeErreurSauvegarde;

  constructor(message: string, code: CodeErreurSauvegarde) {
    super(message);
    this.name = 'ErreurSauvegarde';
    this.code = code;
  }
}

/** Bilan d'une restauration réussie et vérifiée. */
export interface RapportRestauration {
  manifeste: Manifeste;
  tables: number;
  lignes: number;
  /** Partages choisis par des athlètes et encore ouverts dans la sauvegarde : fermés, car peut-être retirés depuis. */
  partagesFermes: number;
}

/** Durée de chaque étape d'une opération, pour les rapports et l'exercice chronométré. */
export type SuiviEtapes = (etape: string, dureeMs: number) => void;

/** Mesure une étape et la signale au suivi. */
export async function chronometrer<T>(suivi: SuiviEtapes | undefined, etape: string, travail: () => Promise<T>) {
  const debut = performance.now();
  try {
    return await travail();
  } finally {
    suivi?.(etape, performance.now() - debut);
  }
}
