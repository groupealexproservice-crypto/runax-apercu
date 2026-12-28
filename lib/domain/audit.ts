/**
 * Journal d'audit : trace des décisions sensibles (modération des contenus et des profils, contestations, suppression
 * de compte, rôle coach et affectations, envoi d'un avis d'incident de confidentialité).
 *
 * Une entrée ne contient aucun texte saisi par une personne : ni courriel, ni pseudo, ni motif,
 * ni précision, ni contenu. Elle indique seulement qui a agi, quand, quelle action, et sur quel objet,
 * par identifiant technique.
 */
import { MARQUE } from '@/lib/ecosysteme/marque';

export type ActionAudit =
  | 'contenu.masquer'
  | 'contenu.retablir'
  | 'signalement.classer'
  | 'compte.supprimer'
  | 'coach.accorder'
  | 'coach.retirer'
  | 'affectation.proposer'
  | 'affectation.terminer'
  | 'decision.contester'
  | 'contestation.accepter'
  | 'contestation.rejeter'
  | 'avis.envoyer'
  | 'profil.moderer'
  | 'trace.lire'
  | 'fil.lire'
  | 'fil.ecrire'
  | 'campagne.publier'
  | 'campagne.regler'
  | 'campagne.archiver'
  | 'campagne.clore'
  | 'reception.relancer'
  | 'reception.abandonner'
  | 'marque.signer'
  | 'marque.terminer'
  | 'marque.ouvrir-acces'
  | 'marque.fermer-acces'
  | 'partenariat.approuver'
  | 'partenariat.retirer'
  | 'concours.valider'
  | 'concours.ouvrir'
  | 'tirage.simuler'
  | 'tirage.tirer'
  | 'gagnant.suivre'
  | 'demande.supprimer'
  | 'stage.relire'
  | 'stage.publier'
  | 'stage.fermer'
  | 'stage.rouvrir'
  | 'stage.archiver'
  | 'stage.lire-demandes'
  | 'organisation.creer'
  | 'organisation.designer'
  | 'organisation.fermer'
  | 'organisation.rouvrir';

export type TypeCibleAudit =
  | 'sortie'
  | 'commentaire'
  | 'membre'
  | 'compte'
  | 'affectation'
  | 'decision'
  | 'avis'
  | 'club'
  | 'challenge'
  | 'evenement'
  | 'publication'
  | 'fil'
  | 'campagne'
  | 'reception'
  | 'marque'
  | 'partenariat'
  | 'tirage'
  | 'demande'
  | 'stage'
  | 'organisation';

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
  'coach.accorder': 'Rôle coach accordé',
  'coach.retirer': 'Rôle coach retiré',
  'affectation.proposer': 'Affectation proposée',
  'affectation.terminer': 'Affectation terminée',
  'decision.contester': 'Décision contestée par l’auteur',
  'contestation.accepter': 'Contestation acceptée',
  'contestation.rejeter': 'Contestation rejetée',
  'avis.envoyer': 'Avis d’incident envoyé',
  'profil.moderer': 'Mesure prise sur un profil',
  'trace.lire': 'Tracé consulté',
  'fil.lire': 'Fil athlète et coach lu par l’équipe',
  'fil.ecrire': 'Message de l’équipe dans un fil athlète et coach',
  'campagne.publier': 'Challenge collectif publié',
  'campagne.regler': 'Règlement d’un challenge collectif modifié',
  'campagne.archiver': 'Challenge collectif archivé',
  'campagne.clore': 'Semaine d’un challenge collectif close',
  'reception.relancer': 'Message d’un connecteur relancé',
  'reception.abandonner': 'Message d’un connecteur abandonné',
  'marque.signer': 'Accord signé avec une marque',
  'marque.terminer': 'Accord terminé avec une marque',
  'marque.ouvrir-acces': 'Accès ouvert à l’espace d’une marque',
  'marque.fermer-acces': 'Accès fermé à l’espace d’une marque',
  'partenariat.approuver': 'Partenariat approuvé',
  'partenariat.retirer': 'Partenariat retiré',
  'concours.valider': 'Validation d’un concours notée ou retirée',
  'concours.ouvrir': 'Concours réel ouvert',
  'tirage.simuler': 'Tirage simulé',
  'tirage.tirer': 'Tirage réel',
  'gagnant.suivre': 'Suite donnée à une personne tirée au sort',
  'demande.supprimer': 'Demande de partenariat supprimée',
  'stage.relire': 'Stage relu',
  'stage.publier': 'Stage publié',
  'stage.fermer': 'Demandes fermées pour un stage',
  'stage.rouvrir': 'Demandes rouvertes pour un stage',
  'stage.archiver': 'Stage archivé',
  'stage.lire-demandes': 'Demandes d’intérêt lues par l’équipe',
  'organisation.creer': 'Organisation créée',
  'organisation.designer': 'Administration d’une organisation désignée',
  'organisation.fermer': 'Organisation fermée',
  'organisation.rouvrir': 'Organisation rouverte',
};

const LIBELLES_CIBLE: Record<TypeCibleAudit, string> = {
  sortie: 'une sortie',
  commentaire: 'un commentaire',
  membre: 'un profil',
  compte: 'un compte',
  affectation: 'une affectation',
  decision: 'une décision de modération',
  avis: 'un avis d’incident de confidentialité',
  club: 'un club',
  challenge: 'un challenge',
  evenement: 'un événement',
  publication: 'une publication dans un club',
  fil: 'un fil athlète et coach',
  campagne: 'un challenge collectif',
  reception: 'un message d’un connecteur',
  marque: 'une marque',
  partenariat: 'un partenariat',
  tirage: 'un tirage',
  demande: 'une demande de partenariat',
  stage: 'un stage',
  organisation: 'une organisation',
};

export function libelleAction(action: ActionAudit): string {
  return LIBELLES_ACTION[action];
}

export function libelleCible(cible: TypeCibleAudit): string {
  return LIBELLES_CIBLE[cible];
}

export function libelleActeur(role: RoleActeur): string {
  return role === 'administrateur' ? `Équipe ${MARQUE}` : 'Membre';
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
