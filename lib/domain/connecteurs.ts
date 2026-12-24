/**
 * Connecteurs : ce qu'une montre ou une application connectée envoie, ramené aux mots du journal. Fonctions pures.
 *
 * Un seul connecteur existe, celui d'essai : il sert à prouver le chemin complet (réception signée, corrections,
 * suppressions, retrait de l'accès) avec des données fictives. Aucun service réel n'est branché ; en ajouter un demande
 * son approbation (docs/connecteurs.md).
 */
import { activiteNommee } from './activite-source';
import { estFuseau, jourDans } from './fuseaux';
import { DISTANCE_MAX_KM, TITRE_MAX, validerSortie, type DepartSortie, type SortieValidee } from './sorties';
import { formaterTemps } from './temps';
import { dateDuJour, nettoyerTexte } from './validation';
import { FUSEAU_ECRIT } from './xml';

export const FOURNISSEURS_CONNECTEURS = ['essai'] as const;
export type FournisseurConnecteur = (typeof FOURNISSEURS_CONNECTEURS)[number];

export function estConnecteur(nom: unknown): nom is FournisseurConnecteur {
  return (FOURNISSEURS_CONNECTEURS as readonly unknown[]).includes(nom);
}

/** Une activité créée ou corrigée, une activité supprimée, ou l'accès retiré chez le fournisseur. */
export const GESTES_SOURCE = ['activite', 'suppression', 'retrait'] as const;
export type GesteSource = (typeof GESTES_SOURCE)[number];

export const STATUTS_RECEPTION = ['attente', 'appliquee', 'ignoree', 'echec'] as const;
export type StatutReception = (typeof STATUTS_RECEPTION)[number];

/** Pourquoi un message n'a rien changé, ou n'a pas pu être traité. */
export const RAISONS_RECEPTION = [
  'compte-inconnu',
  'acces-retire',
  'plus-ancien',
  'ecartee',
  'corrigee',
  'sans-distance',
  'hors-limites',
  'abandon',
  'erreur',
] as const;
export type RaisonReception = (typeof RAISONS_RECEPTION)[number];

/** Activité telle que la source la décrit : ni position, ni fréquence cardiaque. */
export interface ActiviteRecue {
  id: string;
  nom: string;
  /** Mot de la source : « trail_running », « walking »… */
  sport: string;
  /** Départ (ISO 8601, UTC). */
  debut: string;
  fuseau: string | null;
  dureeS: number;
  distanceM: number;
  deniveleM: number | null;
}

interface Enveloppe {
  id: string;
  /** Compte de la personne chez le fournisseur. */
  compte: string;
  /** Instant du changement chez le fournisseur (UTC) : il range les messages, arrivés dans n'importe quel ordre. */
  emisLe: string;
}
export type EvenementRecu = Enveloppe &
  (
    | { geste: 'activite'; activite: ActiviteRecue }
    | { geste: 'suppression'; activite: { id: string } }
    | { geste: 'retrait'; activite: null }
  );

export const IDENTIFIANT_MAX = 200;
const NOM_MAX = 500;
/** Avance tolérée de l'horloge du fournisseur. */
const AVANCE_MAX_MS = 10 * 60_000;

function objetDe(brut: unknown): Record<string, unknown> | null {
  return brut !== null && typeof brut === 'object' && !Array.isArray(brut) ? (brut as Record<string, unknown>) : null;
}

function identifiantDe(brut: unknown): string | null {
  return typeof brut === 'string' && brut.trim() !== '' && brut.length <= IDENTIFIANT_MAX ? brut : null;
}

function mesureDe(brut: unknown): number | null {
  return typeof brut === 'number' && Number.isFinite(brut) && brut >= 0 ? brut : null;
}

/** Instant écrit avec son fuseau, rendu en UTC ; null sinon : une heure sans fuseau ne se devine pas. */
function instantDe(brut: unknown): string | null {
  if (typeof brut !== 'string' || !FUSEAU_ECRIT.test(brut)) return null;
  const instant = Date.parse(brut);
  return Number.isFinite(instant) ? new Date(instant).toISOString() : null;
}

/** Relit une activité, reçue ou gardée en attente. Null si une mesure manque ou n'est pas un nombre. */
export function lireActiviteRecue(brut: unknown): ActiviteRecue | null {
  const champs = objetDe(brut);
  if (champs === null) return null;
  const id = identifiantDe(champs.id);
  const debut = instantDe(champs.debut);
  const dureeS = mesureDe(champs.dureeS);
  const distanceM = mesureDe(champs.distanceM);
  if (id === null || debut === null || dureeS === null || distanceM === null) return null;
  const court = (valeur: unknown) => (typeof valeur === 'string' ? valeur.slice(0, NOM_MAX) : '');
  return {
    id,
    nom: court(champs.nom),
    sport: court(champs.sport),
    debut,
    fuseau: typeof champs.fuseau === 'string' && estFuseau(champs.fuseau) ? champs.fuseau : null,
    dureeS,
    distanceM,
    deniveleM: mesureDe(champs.deniveleM),
  };
}

/** Lit un message. Null s'il est illisible, ou daté du futur : il ferait ignorer les corrections suivantes. */
export function lireEvenement(brut: unknown, maintenant: Date): EvenementRecu | null {
  const champs = objetDe(brut);
  if (champs === null) return null;
  const id = identifiantDe(champs.id);
  const compte = identifiantDe(champs.compte);
  const emisLe = instantDe(champs.emisLe);
  if (id === null || compte === null || emisLe === null) return null;
  if (Date.parse(emisLe) > maintenant.getTime() + AVANCE_MAX_MS) return null;
  const enveloppe = { id, compte, emisLe };
  if (champs.type === 'acces.retire') return { ...enveloppe, geste: 'retrait', activite: null };
  if (champs.type === 'activite.supprimee') {
    const activite = identifiantDe(objetDe(champs.activite)?.id);
    return activite === null ? null : { ...enveloppe, geste: 'suppression', activite: { id: activite } };
  }
  if (champs.type !== 'activite.enregistree') return null;
  const activite = lireActiviteRecue(champs.activite);
  return activite === null ? null : { ...enveloppe, geste: 'activite', activite };
}

const FUSEAU_PAR_DEFAUT = 'America/Montreal';

/**
 * Sortie du journal que décrit une activité, ou la raison de la laisser. Les bornes sont celles d'une saisie à la main.
 * Une activité que la source ne nomme pas devient « autre » : personne ne l'a vérifiée, elle ne compte pas comme une
 * course ; la personne peut la corriger.
 */
export function sortieDeSource(
  activite: ActiviteRecue,
  maintenant: Date,
): { valeur: SortieValidee; depart: DepartSortie } | 'sans-distance' | 'hors-limites' {
  // Au mètre inférieur : un arrondi ferait passer 999,6 m pour un kilomètre.
  const distanceM = Math.floor(activite.distanceM);
  if (distanceM === 0) return 'sans-distance';
  if (distanceM > DISTANCE_MAX_KM * 1000) return 'hors-limites';
  const { sport, terrain } = activiteNommee(activite.sport);
  const lue = validerSortie(
    {
      date: jourDans(activite.debut, activite.fuseau ?? FUSEAU_PAR_DEFAUT),
      type: 'autre',
      sport: sport ?? 'autre',
      terrain: terrain ?? '',
      titre: [...nettoyerTexte(activite.nom)].slice(0, TITRE_MAX).join(''),
      distance: (distanceM / 1000).toFixed(3),
      duree: formaterTemps(Math.round(activite.dureeS)),
      denivele: activite.deniveleM === null ? '' : String(Math.round(activite.deniveleM)),
      notes: '',
    },
    dateDuJour(maintenant),
  );
  if (!lue.ok) return 'hors-limites';
  return { valeur: lue.valeur, depart: { debutLe: activite.debut, fuseau: activite.fuseau } };
}

type Env = Record<string, string | undefined>;

const LONGUEUR_SECRET_MIN = 32;

function secretsEcrits(env: Env): string[] {
  return (env.RUNAX_CONNECTEUR_ESSAI_SECRET ?? '')
    .split(',')
    .map((secret) => secret.trim())
    .filter(Boolean);
}

/** Pourquoi le connecteur d'essai ne peut pas s'ouvrir avec cette configuration ; null s'il est éteint ou permis. */
export function refusConnecteurEssai(env: Env): string | null {
  const secrets = secretsEcrits(env);
  if (secrets.length === 0) return null;
  if ((env.RUNAX_ENVIRONNEMENT ?? '').trim().toLowerCase() === 'production') {
    return 'RUNAX_CONNECTEUR_ESSAI_SECRET n’a pas sa place en production : ce connecteur reçoit des données fictives.';
  }
  if ((env.NEXT_PUBLIC_INDEXABLE ?? '').trim().toLowerCase() === 'true') {
    return 'RUNAX_CONNECTEUR_ESSAI_SECRET est refusé sur un site ouvert à l’indexation (NEXT_PUBLIC_INDEXABLE=true).';
  }
  if (secrets.some((secret) => secret.length < LONGUEUR_SECRET_MIN)) {
    return `RUNAX_CONNECTEUR_ESSAI_SECRET doit compter au moins ${LONGUEUR_SECRET_MIN} caractères.`;
  }
  return null;
}

/**
 * Secrets qui signent les messages de ce fournisseur : le nouveau et l'ancien, séparés par une virgule, le temps d'un
 * changement. Vide : le connecteur est fermé, son adresse de réception n'existe pas.
 */
export function secretsDuConnecteur(fournisseur: string, env: Env): string[] {
  return fournisseur === 'essai' && refusConnecteurEssai(env) === null ? secretsEcrits(env) : [];
}

export function connecteurOuvert(fournisseur: FournisseurConnecteur, env: Env): boolean {
  return secretsDuConnecteur(fournisseur, env).length > 0;
}
