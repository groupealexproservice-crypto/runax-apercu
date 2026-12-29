/**
 * Valeurs admises par la base pour le journal d'équipe (contraintes CHECK de db/migrations/0001_schema_initial.sql,
 * élargies par 0004_moderation.sql, 0006_avis_incident.sql, 0007_moderation_profils.sql, 0014_traces_bilans.sql,
 * 0019_protection_donnees.sql, 0021_challenges_collectifs.sql, 0022_connecteurs.sql, 0023_clubs.sql,
 * 0024_partenaires.sql, 0031_stages.sql et 0034_organisations.sql).
 * Le domaine ne les décrit que par des types : le typage ci-dessous vérifie que chaque liste est complète et exacte.
 */
import type { ActionAudit, RoleActeur, TypeCibleAudit } from '@/lib/domain/audit';

export const ACTIONS_AUDIT = [
  'contenu.masquer',
  'contenu.retablir',
  'signalement.classer',
  'compte.supprimer',
  'coach.accorder',
  'coach.retirer',
  'affectation.proposer',
  'affectation.terminer',
  'decision.contester',
  'contestation.accepter',
  'contestation.rejeter',
  'avis.envoyer',
  'profil.moderer',
  'trace.lire',
  'fil.lire',
  'fil.ecrire',
  'campagne.publier',
  'campagne.regler',
  'campagne.archiver',
  'campagne.clore',
  'reception.relancer',
  'reception.abandonner',
  'marque.signer',
  'marque.terminer',
  'marque.ouvrir-acces',
  'marque.fermer-acces',
  'partenariat.approuver',
  'partenariat.retirer',
  'concours.valider',
  'concours.ouvrir',
  'tirage.simuler',
  'tirage.tirer',
  'gagnant.suivre',
  'demande.supprimer',
  'stage.relire',
  'stage.publier',
  'stage.fermer',
  'stage.rouvrir',
  'stage.archiver',
  'stage.lire-demandes',
  'organisation.creer',
  'organisation.designer',
  'organisation.fermer',
  'organisation.rouvrir',
] as const satisfies readonly ActionAudit[];

export const ROLES_ACTEUR = ['administrateur', 'membre'] as const satisfies readonly RoleActeur[];

export const TYPES_CIBLE_AUDIT = [
  'sortie',
  'commentaire',
  'membre',
  'compte',
  'affectation',
  'decision',
  'avis',
  'club',
  'challenge',
  'evenement',
  'publication',
  'fil',
  'campagne',
  'reception',
  'marque',
  'partenariat',
  'tirage',
  'demande',
  'stage',
  'organisation',
] as const satisfies readonly TypeCibleAudit[];

/** Vrai seulement si la liste couvre toutes les valeurs du type. */
type Complete<Type, Liste extends readonly unknown[]> = [Exclude<Type, Liste[number]>] extends [never] ? true : false;

const actionsCompletes: Complete<ActionAudit, typeof ACTIONS_AUDIT> = true;
const rolesComplets: Complete<RoleActeur, typeof ROLES_ACTEUR> = true;
const ciblesCompletes: Complete<TypeCibleAudit, typeof TYPES_CIBLE_AUDIT> = true;
void [actionsCompletes, rolesComplets, ciblesCompletes];
