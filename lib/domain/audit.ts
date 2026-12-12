/**
 * Journal d'audit : trace des décisions sensibles (modération et suppression de compte).
 *
 * Une entrée ne contient aucun texte saisi par une personne : ni courriel, ni pseudo, ni motif,
 * ni précision, ni contenu. Elle indique seulement qui a agi, quand, quelle action, et sur quel objet,
 * par identifiant technique.
 */

export type ActionAudit = 'contenu.masquer' | 'contenu.retablir' | 'signalement.classer' | 'compte.supprimer';

export type TypeCibleAudit = 'sortie' | 'commentaire' | 'membre' | 'compte';

export type RoleActeur = 'administrateur' | 'membre';

export interface EvenementAudit {
  id: string;
  /** Horodatage ISO 8601 en UTC. */
  creeLe: string;
  action: ActionAudit;
  acteurId: string;
  acteurRole: RoleActeur;
  cibleType: TypeCibleAudit;
  cibleId: string;
  /** Signalement traité, quand la décision vient de la modération. */
  signalementId: string | null;
}

const LIBELLES_ACTION: Record<ActionAudit, string> = {
  'contenu.masquer': 'Contenu masqué',
  'contenu.retablir': 'Contenu rétabli',
  'signalement.classer': 'Signalement classé',
  'compte.supprimer': 'Compte supprimé',
};

const LIBELLES_CIBLE: Record<TypeCibleAudit, string> = {
  sortie: 'une sortie',
  commentaire: 'un commentaire',
  membre: 'un profil',
  compte: 'un compte',
};

export function libelleAction(action: ActionAudit): string {
  return LIBELLES_ACTION[action];
}

export function libelleCible(cible: TypeCibleAudit): string {
  return LIBELLES_CIBLE[cible];
}

export function libelleActeur(role: RoleActeur): string {
  return role === 'administrateur' ? 'Équipe RUNAX' : 'Membre';
}

/**
 * Du plus récent au plus ancien. À horodatage égal, la dernière entrée ajoutée passe en premier.
 * Ne modifie pas la liste reçue.
 */
export function trierEvenements(evenements: readonly EvenementAudit[]): EvenementAudit[] {
  return evenements
    .map((evenement, rang) => ({ evenement, rang }))
    .sort((a, b) => b.evenement.creeLe.localeCompare(a.evenement.creeLe) || b.rang - a.rang)
    .map(({ evenement }) => evenement);
}
