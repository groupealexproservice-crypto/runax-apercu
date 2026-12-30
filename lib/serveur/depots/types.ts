/**
 * Dépôts : la seule porte d'accès aux données (lot A, A2).
 *
 * Les règles métier (lib/serveur/*.ts) ne connaissent que ces interfaces. Deux adaptateurs les implémentent :
 * - json.ts : le fichier JSON historique (RUNAX_DATA_DIR), par défaut, et pour revenir en arrière ;
 * - postgres.ts : PostgreSQL, avec contraintes et verrous de ligne.
 *
 * Conventions communes aux deux adaptateurs :
 * - les listes sont rendues dans l'ordre d'insertion ; les tris d'affichage restent dans les règles métier ;
 * - un objet rendu est une copie : le modifier ne change rien tant qu'une méthode d'écriture n'est pas appelée ;
 * - `verrouiller` pose un verrou d'écriture sur la ligne jusqu'à la fin de la transaction (PostgreSQL). Le fichier
 *   JSON n'en a pas besoin : ses transactions passent une à une.
 */

import type { EvenementAudit } from '@/lib/domain/audit';
import type { TypeConsentement } from '@/lib/domain/consentements';
import type { SortieEvaluable } from '@/lib/domain/contributions';
import type { JourActif } from '@/lib/domain/indicateurs';
import type { TypeCibleDecision } from '@/lib/domain/moderation';
import type { SortieClassement } from '@/lib/domain/social';
import type {
  AbonnementStocke,
  AffectationStockee,
  AvisIncidentStocke,
  EvenementPaiementStocke,
  MessageCoachStocke,
  AlerteSuiviStockee,
  PreferenceRappelStockee,
  RappelEnvoyeStocke,
  SyntheseHebdoStockee,
  ProfilCoureurStocke,
  BlocageStocke,
  CoachStocke,
  CommentaireStocke,
  ConsentementStocke,
  CourrielStocke,
  DecisionStockee,
  JetonStocke,
  LangueCourriel,
  ModeleCourriel,
  PlanStocke,
  ProgrammeStocke,
  SessionStockee,
  SignalementStocke,
  SortieStockee,
  StatutCourriel,
  TypeJeton,
  UsagerStocke,
} from '../modele';
import type { DepotsDecrits } from './decrites';

export interface OptionsLecture {
  /** Verrouille la ligne lue jusqu'à la fin de la transaction (sans effet hors transaction et en JSON). */
  verrouiller?: boolean;
}

export type ChampsProfil = Pick<UsagerStocke, 'pseudo' | 'pseudoNormalise' | 'biographie' | 'profilPublic'> & {
  /** Absent : le prénom déjà enregistré reste inchangé. */
  prenom?: string;
};
export type ChampsSortie = Pick<
  SortieStockee,
  | 'date'
  | 'debutLe'
  | 'fuseau'
  | 'type'
  | 'sport'
  | 'terrain'
  | 'titre'
  | 'distanceM'
  | 'dureeS'
  | 'deniveleM'
  | 'notes'
  | 'ressenti'
  | 'rpe'
  | 'versionSource'
  | 'chiffresCorriges'
  | 'modifieLe'
  | 'accordsNotes'
>;
export type ChampsAffectation = Partial<Pick<AffectationStockee, 'statut' | 'repondueLe' | 'termineeLe'>>;
export type ChampsProgrammeStocke = Partial<
  Pick<ProgrammeStocke, 'titre' | 'contenu' | 'statut' | 'modifieLe' | 'publieLe'>
>;
export type ChampsDecision = Partial<
  Pick<
    DecisionStockee,
    | 'etat'
    | 'leveeLe'
    | 'contestation'
    | 'contestationTexte'
    | 'contesteLe'
    | 'reponse'
    | 'reponduLe'
    | 'ancienPseudo'
    | 'anciennePresentation'
  >
>;

export interface CiblesSupprimees {
  membres?: readonly string[];
  sorties?: readonly string[];
  commentaires?: readonly string[];
  clubs?: readonly string[];
  challenges?: readonly string[];
  evenements?: readonly string[];
  publications?: readonly string[];
}

export interface DepotUsagers {
  parId(id: string, options?: OptionsLecture): Promise<UsagerStocke | null>;
  parIds(ids: readonly string[]): Promise<UsagerStocke[]>;
  parCourriel(courriel: string): Promise<UsagerStocke | null>;
  parPseudoNormalise(pseudoNormalise: string): Promise<UsagerStocke | null>;
  /**
   * Faux si le compte n'existe pas. `sansCle` : écarte les autres verrous du compte, mais laisse écrire une ligne qui le
   * désigne (FOR NO KEY UPDATE). À prendre avant le compteur d'un challenge : la clôture d'une semaine tient ce compteur
   * pendant qu'elle écrit des lignes qui désignent les comptes.
   */
  verrouiller(id: string, options?: { sansCle?: boolean }): Promise<boolean>;
  /** Lève ErreurConflit si le courriel ou le pseudo est déjà pris (course entre deux inscriptions). */
  inserer(usager: UsagerStocke): Promise<void>;
  /** Lève ErreurConflit si le pseudo est déjà pris. */
  modifierProfil(id: string, champs: ChampsProfil): Promise<void>;
  /** Remplace l'empreinte du mot de passe. */
  modifierMotDePasse(id: string, motDePasse: string): Promise<void>;
  /** Marque l'adresse comme confirmée à cet instant. */
  marquerCourrielVerifie(id: string, instant: string): Promise<void>;
  /** Nouvelle adresse en attente de confirmation et instant de la demande ; (null, null) retire la demande en cours. */
  definirCourrielEnAttente(id: string, courriel: string | null, instant: string | null): Promise<void>;
  /**
   * Remplace l'adresse du compte par celle-ci, confirmée à cet instant, et retire la demande en cours. Lève
   * ErreurConflit si un autre compte a déjà cette adresse.
   */
  remplacerCourriel(id: string, courriel: string, verifieLe: string): Promise<void>;
  /** Retire les demandes de changement d'adresse faites avant cet instant (durée de conservation). Renvoie leur nombre. */
  purgerCourrielsEnAttente(avant: Date): Promise<number>;
  /** Langue des courriels du compte. */
  modifierLangue(id: string, langue: LangueCourriel): Promise<void>;
  /** Nombre de comptes (avis d'incident à tous les comptes). */
  compter(): Promise<number>;
  /** Identifiants de tous les comptes, pour la tâche de pilotage. */
  identifiants(): Promise<string[]>;
  /** Pour un indicateur : comptes créés à partir de cet instant, sans pseudo ni adresse. */
  inscritsDepuis(depuis: Date): Promise<{ id: string; creeLe: string; confirme: boolean }[]>;
  /** Nouvel accord à la politique de confidentialité : cette version et cet instant remplacent les précédents. */
  accepterPolitique(id: string, version: string, instant: string): Promise<void>;
  /**
   * Secret TOTP, empreintes JSON des codes de secours, date d'activation, et dernière période acceptée.
   * Tout vide retire le second facteur. Un secret sans date le prépare sans l'exiger à la connexion.
   */
  definirSecondFacteur(
    id: string,
    secret: string | null,
    codes: string | null,
    activeLe: string | null,
    dernierPas: number | null,
  ): Promise<void>;
  supprimer(id: string): Promise<void>;
}

export interface DepotJetons {
  parEmpreinte(empreinte: string, options?: OptionsLecture): Promise<JetonStocke | null>;
  inserer(jeton: JetonStocke): Promise<void>;
  marquerUtilise(empreinte: string, instant: string): Promise<void>;
  supprimer(empreinte: string): Promise<void>;
  /**
   * Retire les jetons de ce type encore inutilisés : les liens déjà envoyés ne servent plus. Avec `creesApres`,
   * seulement ceux créés strictement après cet instant.
   */
  supprimerNonUtilises(usagerId: string, type: TypeJeton, creesApres?: string): Promise<void>;
  /**
   * Comptes auxquels cette adresse reste réservée : un lien de rétablissement inutilisé et pas encore expiré la porte
   * (`courrielARetablir`).
   */
  reservations(courriel: string, maintenant: Date): Promise<string[]>;
  /** Jetons d'un compte, dans l'ordre de création (export des données). */
  de(usagerId: string): Promise<JetonStocke[]>;
  /** Retire tous les jetons du compte (suppression du compte). */
  supprimerDe(usagerId: string): Promise<void>;
  /** Retire les jetons expirés avant cette date, utilisés ou non. Renvoie leur nombre. */
  purgerExpires(avant: Date): Promise<number>;
}

export type ChampsCourriel = Partial<
  Pick<CourrielStocke, 'statut' | 'tentatives' | 'aEnvoyerLe' | 'verrouilleLe' | 'traiteLe' | 'erreur' | 'destinataire'>
>;

export interface DepotCourriels {
  parId(id: string, options?: OptionsLecture): Promise<CourrielStocke | null>;
  inserer(courriel: CourrielStocke): Promise<void>;
  modifier(id: string, champs: ChampsCourriel): Promise<void>;
  /**
   * Le prochain message à traiter, verrouillé jusqu'à la fin de la transaction : en attente et dû (aEnvoyerLe <=
   * maintenant), ou resté « en-cours » depuis repriseAvant au moins. Les lignes déjà verrouillées par une autre
   * instance sont sautées (PostgreSQL).
   */
  prochain(maintenant: Date, repriseAvant: Date): Promise<CourrielStocke | null>;
  /** Messages de ce modèle créés pour ce compte depuis cette date, quel que soit leur statut. */
  compterDepuis(usagerId: string, modele: ModeleCourriel, depuis: Date): Promise<number>;
  /** Messages d'un compte, dans l'ordre de création (export des données). */
  de(usagerId: string): Promise<CourrielStocke[]>;
  /**
   * Comptes dont l'avis de changement d'adresse attend encore son envoi vers cette adresse, leur ancienne : elle leur
   * reste réservée jusqu'à l'envoi, puis par le lien de rétablissement (DepotJetons.reservations).
   */
  avisDeChangementVers(courriel: string): Promise<string[]>;
  compterParStatut(): Promise<Record<StatutCourriel, number>>;
  /**
   * Met en file un avis d'incident : un message « avis-incident » par compte, pour tous les comptes (usagerIds null) ou
   * pour ceux de la liste qui existent encore. Renvoie le nombre de messages. Lève une erreur, sans rien écrire, si
   * l'avis n'existe pas (clé étrangère des messages).
   */
  mettreEnFileAvis(avis: MiseEnFileAvis): Promise<number>;
  /** Messages d'un avis d'incident, par statut (suivi de l'envoi par l'équipe). */
  bilanAvis(avisId: string): Promise<Record<StatutCourriel, number>>;
  supprimerDe(usagerId: string): Promise<void>;
  /** Retire les messages traités (envoyés, en échec, annulés) avant cette date. Renvoie leur nombre. */
  purgerTraites(avant: Date): Promise<number>;
}

export interface MiseEnFileAvis {
  avisId: string;
  /** Comptes avisés ; null pour tous les comptes. */
  usagerIds: readonly string[] | null;
  creeLe: string;
  perimeLe: string;
}

export interface DepotAvisIncidents {
  parId(id: string, options?: OptionsLecture): Promise<AvisIncidentStocke | null>;
  inserer(avis: AvisIncidentStocke): Promise<void>;
  /** L'avis passe à « envoye », avec la date et le nombre de messages ; la liste des comptes choisis est vidée. */
  marquerEnvoye(id: string, envoyeLe: string, nombre: number): Promise<void>;
  /** Retire un avis et ses messages (abandon d'une version préparée). */
  supprimer(id: string): Promise<void>;
  /** Du plus récent au plus ancien. */
  recents(limite: number): Promise<AvisIncidentStocke[]>;
  /**
   * Retire, avec leurs messages, les versions jamais envoyées préparées avant `brouillonsAvant` et les avis envoyés
   * avant `envoyesAvant` (durée de conservation). Renvoie leur nombre.
   */
  purger(brouillonsAvant: Date, envoyesAvant: Date): Promise<number>;
}

export interface DepotSessions {
  parEmpreinte(empreinte: string): Promise<SessionStockee | null>;
  inserer(session: SessionStockee): Promise<void>;
  supprimerParEmpreinte(empreinte: string): Promise<void>;
  /** Retire les sessions dont l'expiration est passée (expireLe <= maintenant). */
  supprimerExpirees(maintenant: Date): Promise<void>;
  supprimerDe(usagerId: string): Promise<void>;
  /** Retire toutes les sessions de tous les comptes (incident de confidentialité). Renvoie leur nombre. */
  supprimerToutes(): Promise<number>;
}

/** Projection du seul rapport de charge/volume : grandeurs et métadonnées strictement nécessaires à la déduplication.
 * La portée de compte est fixée par l'appelant serveur authentifié, jamais par le navigateur. */
export type SortiePourRapportChargeVolume = Pick<
  SortieStockee,
  'id' | 'date' | 'debutLe' | 'distanceM' | 'dureeS' | 'rpe' | 'sport' | 'origine' | 'distincte' | 'creeLe'
> & { empreinteFichier: string | null };

/** Les sorties sont rendues complètes : bravos (identifiants) et commentaires, dans l'ordre d'ajout. */
export interface DepotSorties {
  parId(id: string, options?: OptionsLecture): Promise<SortieStockee | null>;
  parIds(ids: readonly string[]): Promise<SortieStockee[]>;
  deAuteur(auteurId: string): Promise<SortieStockee[]>;
  /** Celles de ce jour ou d'après. */
  deAuteurDepuis(auteurId: string, jour: string): Promise<SortieStockee[]>;
  /** Grandeurs du rapport privé et clés techniques de déduplication uniquement, pour ce propriétaire.
   * L'historique retenu précède le découpage en fenêtre ; aucune sortie Strava ni ligne complète. */
  pourRapportChargeVolumeDe(auteurId: string): Promise<SortiePourRapportChargeVolume[]>;
  /** Sorties partagées avec les membres et non masquées : les seules qui peuvent entrer dans le fil. */
  partagees(): Promise<SortieStockee[]>;
  /**
   * Pour un classement : distances des sorties partagées et non masquées de ces personnes, entre deux dates comprises.
   * Jamais une sortie Strava, ni un titre, ni des notes : le classement n'a pas à lire les journaux.
   */
  distancesPartagees(auteurIds: readonly string[], debut: string, fin: string): Promise<SortieClassement[]>;
  /**
   * Pour un calcul (challenge collectif, bilan de course) : les sorties d'une personne entre deux dates comprises, sans
   * titre, notes, tracé ni fréquence cardiaque.
   */
  legeresDe(auteurId: string, debut: string, fin: string): Promise<SortieEvaluable[]>;
  /**
   * Pour un indicateur : les jours où une personne a noté une activité, entre deux dates comprises, dans un ordre
   * quelconque. Jamais une sortie de Strava, dont la politique interdit toute statistique (docs/connecteurs.md).
   */
  joursActifs(debut: string, fin: string): Promise<JourActif[]>;
  /** Sorties qui portent au moins un commentaire de cette personne, quel que soit leur auteur. */
  commenteesPar(usagerId: string): Promise<SortieStockee[]>;
  /** Sorties saluées par cette personne. */
  salueesPar(usagerId: string): Promise<SortieStockee[]>;
  inserer(sortie: SortieStockee): Promise<void>;
  modifier(id: string, champs: ChampsSortie): Promise<void>;
  definirPartage(id: string, partage: SortieStockee['partage'], partageLe: string | null): Promise<void>;
  definirMasquee(id: string, masquee: boolean): Promise<void>;
  definirTrace(id: string, trace: SortieStockee['traceGps']): Promise<void>;
  definirPassages(id: string, passages: SortieStockee['passages']): Promise<void>;
  /** La personne dit que cette sortie n'en répète pas une autre (lib/domain/doublons.ts), ou le retire. */
  definirDistincte(id: string, distincte: boolean): Promise<void>;
  /** Sortie reçue d'un connecteur, par l'identifiant que ce service lui donne. */
  parIdentifiantExterne(auteurId: string, source: string, identifiant: string): Promise<SortieStockee | null>;
  supprimer(id: string): Promise<void>;
  supprimerDeAuteur(auteurId: string): Promise<void>;
  ajouterBravo(sortieId: string, usagerId: string): Promise<void>;
  retirerBravo(sortieId: string, usagerId: string): Promise<void>;
  ajouterCommentaire(sortieId: string, commentaire: CommentaireStocke): Promise<void>;
  supprimerCommentaire(sortieId: string, commentaireId: string): Promise<void>;
  definirCommentaireMasque(sortieId: string, commentaireId: string, masque: boolean): Promise<void>;
  /** Commentaires qu'une reprise a suspendus, ou les autres : ceux d'une personne, ou de tout le monde. */
  compterCommentaires(filtre: { suspendus: boolean; auteurId?: string }): Promise<number>;
  /** Suspend tous ceux qui ne le sont pas encore ; les autres gardent leur date. Renvoie leur nombre. */
  suspendreCommentaires(suspenduLe: string): Promise<number>;
  /** Remet ceux de cette personne, sans toucher à leur masquage. Renvoie leur nombre. */
  remettreCommentairesDe(usagerId: string): Promise<number>;
  /** Efface ceux de cette personne qui sont suspendus, et eux seuls. Renvoie leurs identifiants. */
  supprimerCommentairesSuspendusDe(usagerId: string): Promise<string[]>;
  /** Retire les bravos et les commentaires de cette personne, sur toutes les sorties. */
  retirerReactionsDe(usagerId: string): Promise<void>;
  /** Efface la fréquence cardiaque de toutes les sorties de cette personne (retrait de l'accord « sante »). */
  effacerDonneesSante(auteurId: string): Promise<void>;
}

/**
 * Registre des consentements particuliers (conformité, C1). Une ligne par accord ; le retrait garde la ligne et la
 * date de retrait, comme preuve de l'accord passé.
 */
export interface DepotConsentements {
  /** Historique de cette personne, dans l'ordre d'ajout. */
  de(usagerId: string): Promise<ConsentementStocke[]>;
  /** Lève ErreurConflit si un accord du même type est déjà actif pour cette personne. */
  inserer(consentement: ConsentementStocke): Promise<void>;
  /** Met fin aux accords actifs de ce type, à cet instant. Renvoie leur nombre. */
  retirer(
    usagerId: string,
    type: TypeConsentement,
    retireLe: string,
    causeFin?: ConsentementStocke['causeFin'],
  ): Promise<number>;
  /** Retire tout l'historique (suppression du compte). */
  supprimerDe(usagerId: string): Promise<void>;
}

export interface DepotBlocages {
  deAuteur(auteurId: string): Promise<BlocageStocke[]>;
  /** Blocages où la personne est auteur ou cible : les seuls qui comptent pour ce qu'elle voit. */
  impliquant(usagerId: string): Promise<BlocageStocke[]>;
  existe(auteurId: string, cibleId: string): Promise<boolean>;
  /** Sans effet si le blocage existe déjà. */
  inserer(blocage: BlocageStocke): Promise<void>;
  supprimer(auteurId: string, cibleId: string): Promise<void>;
  supprimerImpliquant(usagerId: string): Promise<void>;
}

export interface DepotSignalements {
  tous(): Promise<SignalementStocke[]>;
  parId(id: string, options?: OptionsLecture): Promise<SignalementStocke | null>;
  envoyesPar(usagerId: string): Promise<SignalementStocke[]>;
  /** Parmi ces sorties, celles qui, elles-mêmes ou par un de leurs commentaires, ont un signalement ouvert. */
  sortiesSignalees(sortieIds: readonly string[]): Promise<Set<string>>;
  /** Parmi ces commentaires, ceux qu'un signalement ouvert vise eux-mêmes. */
  commentairesSignales(commentaireIds: readonly string[]): Promise<Set<string>>;
  /**
   * Ajoute le signalement, sauf si la même personne a déjà un signalement ouvert sur la même cible.
   * Renvoie faux dans ce cas, sans rien écrire.
   */
  insererSiNouveau(signalement: SignalementStocke): Promise<boolean>;
  /** Ferme ce signalement s'il est encore ouvert. */
  fermer(id: string, statut: 'traite' | 'classe', fermeLe: string): Promise<void>;
  /** Ferme tous les signalements encore ouverts sur ce contenu. Renvoie leur nombre. */
  fermerOuvertsSur(
    cibleType: TypeCibleDecision,
    cibleId: string,
    statut: 'traite' | 'classe',
    fermeLe: string,
  ): Promise<number>;
  marquerCiblesSupprimees(cibles: CiblesSupprimees): Promise<void>;
  supprimerEnvoyesPar(usagerId: string): Promise<void>;
  /** Retire les signalements fermés avant cet instant (durée de conservation, C3). Renvoie leur nombre. */
  purgerFermesAvant(avant: Date): Promise<number>;
}

/** Décisions de modération motivées (conformité, C2). */
export interface DepotDecisions {
  parId(id: string, options?: OptionsLecture): Promise<DecisionStockee | null>;
  /** Décisions qui visent les contenus de cette personne, dans l'ordre d'ajout. */
  deAuteur(auteurId: string): Promise<DecisionStockee[]>;
  /**
   * Décision qui masque ce contenu, s'il y en a une. Un profil peut porter plusieurs décisions en vigueur (une par
   * mesure prise à des moments différents) : la plus ancienne est rendue.
   */
  enVigueurSur(cibleType: TypeCibleDecision, cibleId: string): Promise<DecisionStockee | null>;
  /** Contestations à examiner, de la plus ancienne à la plus récente. */
  contestationsOuvertes(): Promise<DecisionStockee[]>;
  /** Pseudos retirés par une décision encore en vigueur : personne ne peut les reprendre (migration 0007). */
  pseudosRetires(): Promise<string[]>;
  /** Lève ErreurConflit si une décision est déjà en vigueur sur ce contenu (sauf pour un profil). */
  inserer(decision: DecisionStockee): Promise<void>;
  modifier(id: string, champs: ChampsDecision): Promise<void>;
  /** Retire les décisions qui visent les contenus de cette personne (suppression du compte). */
  supprimerDeAuteur(auteurId: string): Promise<void>;
  /**
   * Retire les décisions levées avant cet instant, sauf celles dont la contestation attend encore une réponse
   * (durée de conservation, C3). Renvoie leur nombre.
   */
  purgerLeveesAvant(avant: Date): Promise<number>;
  /**
   * Efface la présentation retirée d'un profil quand la décision, prise avant cet instant, n'a pas été contestée :
   * le délai de contestation est passé (durée de conservation, C3). La mesure reste inscrite. Renvoie leur nombre.
   */
  effacerPresentationsNonContesteesAvant(avant: Date): Promise<number>;
}

export interface DepotAudit {
  inserer(evenement: EvenementAudit): Promise<void>;
  /** Du plus récent au plus ancien ; à horodatage égal, le dernier ajouté d'abord. */
  recents(limite: number): Promise<EvenementAudit[]>;
  /** Suppressions de compte inscrites au journal, de la plus ancienne à la plus récente (réapplication, C3). */
  suppressionsDeComptes(): Promise<EvenementAudit[]>;
  /** Retire les entrées écrites avant cet instant (durée de conservation, C3). Renvoie leur nombre. */
  purgerAvant(avant: Date): Promise<number>;
}

export interface DepotPlans {
  de(usagerId: string): Promise<PlanStocke[]>;
  parIdDe(usagerId: string, planId: string): Promise<PlanStocke | null>;
  compterDe(usagerId: string): Promise<number>;
  inserer(plan: PlanStocke): Promise<void>;
  modifier(id: string, champs: Pick<PlanStocke, 'titre' | 'plan'>): Promise<void>;
  supprimer(id: string): Promise<void>;
  supprimerDe(usagerId: string): Promise<void>;
}

export interface DepotCoachs {
  parUsager(usagerId: string): Promise<CoachStocke | null>;
  tous(): Promise<CoachStocke[]>;
  /** Faux, sans rien écrire, si le compte a déjà le rôle. */
  inserer(coach: CoachStocke): Promise<boolean>;
  supprimer(usagerId: string): Promise<void>;
}

export interface DepotAffectations {
  parId(id: string, options?: OptionsLecture): Promise<AffectationStockee | null>;
  toutes(): Promise<AffectationStockee[]>;
  deAthlete(athleteId: string): Promise<AffectationStockee[]>;
  deCoach(coachId: string): Promise<AffectationStockee[]>;
  impliquant(usagerId: string): Promise<AffectationStockee[]>;
  /** Lève ErreurConflit si l'athlète a déjà une affectation proposée ou active. */
  inserer(affectation: AffectationStockee): Promise<void>;
  modifier(id: string, champs: ChampsAffectation): Promise<void>;
  supprimerImpliquant(usagerId: string): Promise<void>;
}

export interface DepotProgrammes {
  parId(id: string, options?: OptionsLecture): Promise<ProgrammeStocke | null>;
  dePaire(coachId: string, athleteId: string): Promise<ProgrammeStocke[]>;
  pourAthlete(athleteId: string): Promise<ProgrammeStocke[]>;
  deCoach(coachId: string): Promise<ProgrammeStocke[]>;
  impliquant(usagerId: string): Promise<ProgrammeStocke[]>;
  inserer(programme: ProgrammeStocke): Promise<void>;
  modifier(id: string, champs: ChampsProgrammeStocke): Promise<void>;
  /** Archive les programmes publiés de cette paire coach-athlète, à cet instant. */
  archiverPubliesDePaire(coachId: string, athleteId: string, instant: string): Promise<void>;
  supprimerImpliquant(usagerId: string): Promise<void>;
}

/**
 * Limitation des tentatives (lib/serveur/limitation.ts) : une ligne par tentative permise, rangée sous l'empreinte de sa
 * clé. Avec PostgreSQL, toutes les instances de l'application partagent le compte ; avec le fichier JSON, il reste en
 * mémoire, dans le seul processus qui sert l'aperçu.
 */
export interface DepotLimitation {
  /**
   * Compte la tentative à `instant` si moins de `maximum` ont été comptées pour cette clé après `depuis` : vrai si elle
   * est permise. Une tentative refusée n'est pas comptée. Deux appels simultanés sur la même clé ne dépassent jamais
   * le maximum à eux deux.
   */
  compter(cle: string, maximum: number, depuis: Date, instant: Date): Promise<boolean>;
  /** Efface les tentatives d'avant `avant`. Retourne le nombre effacé. */
  purgerAvant(avant: Date): Promise<number>;
}

export interface DepotProfils {
  de(usagerId: string): Promise<ProfilCoureurStocke | null>;
  dePlusieurs(ids: readonly string[]): Promise<ProfilCoureurStocke[]>;
  enregistrer(profil: ProfilCoureurStocke): Promise<void>;
  supprimerDe(usagerId: string): Promise<void>;
}

export interface DepotAbonnements {
  de(usagerId: string): Promise<AbonnementStocke | null>;
  parClient(clientStripe: string): Promise<AbonnementStocke | null>;
  enregistrer(abonnement: AbonnementStocke): Promise<void>;
  lister(): Promise<AbonnementStocke[]>;
  supprimerDe(usagerId: string): Promise<void>;
}

export interface DepotEvenementsPaiement {
  /** Enregistre l'événement. Faux si cet identifiant a déjà été traité. */
  noter(evenement: EvenementPaiementStocke): Promise<boolean>;
  /** Retire les événements reçus avant cet instant (durée de conservation). Renvoie leur nombre. */
  purgerAvant(avant: Date): Promise<number>;
}

export interface DepotMessagesCoach {
  duFil(athleteId: string, coachId: string): Promise<MessageCoachStocke[]>;
  deAuteur(auteurId: string): Promise<MessageCoachStocke[]>;
  recents(limite: number): Promise<MessageCoachStocke[]>;
  inserer(message: MessageCoachStocke): Promise<void>;
  /** Retire les messages automatiques nés d'une alerte de ces codes, dans les fils de cet athlète. */
  supprimerAutomatiques(athleteId: string, codes: readonly string[]): Promise<void>;
  supprimerDe(usagerId: string): Promise<void>;
}

export interface DepotSyntheses {
  de(usagerId: string, fin: string): Promise<SyntheseHebdoStockee | null>;
  deUsager(usagerId: string): Promise<SyntheseHebdoStockee[]>;
  enregistrer(synthese: SyntheseHebdoStockee): Promise<void>;
  /**
   * Comptes que la tâche planifiée recalcule : un suivi actif ou un rappel demandé, et aucune synthèse calculée après
   * `depuis`. Ceux qui n'en ont jamais eu d'abord, puis les plus anciennes ; `limite` au plus.
   */
  aActualiser(depuis: Date, limite: number): Promise<string[]>;
  /** Retire les synthèses calculées avant cet instant (durée de conservation). Renvoie leur nombre. */
  purgerAvant(avant: Date): Promise<number>;
  supprimerDe(usagerId: string): Promise<void>;
}

export interface DepotAlertesSuivi {
  de(id: string): Promise<AlerteSuiviStockee | null>;
  deAthlete(athleteId: string): Promise<AlerteSuiviStockee[]>;
  ouvertes(): Promise<AlerteSuiviStockee[]>;
  inserer(alerte: AlerteSuiviStockee): Promise<void>;
  /** Faux si l’alerte n’était plus ouverte : une seconde décision ne doit rien réécrire. */
  decider(
    id: string,
    statut: AlerteSuiviStockee['statut'],
    decideeLe: string,
    motifDecision?: string | null,
  ): Promise<boolean>;
  promouvoir(id: string): Promise<void>;
  /** Alertes « à valider par le coach » redevenues « détectées » : plus aucun suivi n'est actif. */
  rendreDetectees(athleteId: string): Promise<void>;
  /** Retire les alertes de ces codes pour cette personne (retrait de l'accord « recuperation »). */
  supprimerCodes(athleteId: string, codes: readonly string[]): Promise<void>;
  /** Retire les alertes détectées avant cet instant (durée de conservation). Renvoie leur nombre. */
  purgerAvant(avant: Date): Promise<number>;
  supprimerDe(usagerId: string): Promise<void>;
}

export interface DepotPreferencesRappels {
  de(usagerId: string): Promise<PreferenceRappelStockee | null>;
  enregistrer(preference: PreferenceRappelStockee): Promise<void>;
  supprimerDe(usagerId: string): Promise<void>;
}

export interface DepotBilans {
  de(athleteId: string, dateBilan: string): Promise<import('../modele').BilanRecuperationStocke | null>;
  deAthlete(athleteId: string): Promise<import('../modele').BilanRecuperationStocke[]>;
  enregistrer(bilan: import('../modele').BilanRecuperationStocke): Promise<void>;
  supprimerDe(athleteId: string): Promise<void>;
}

export interface DepotSocial {
  clubs(): Promise<import('../modele').ClubStocke[]>;
  club(id: string, options?: OptionsLecture): Promise<import('../modele').ClubStocke | null>;
  clubParSlug(slug: string): Promise<import('../modele').ClubStocke | null>;
  /** Nombre de membres de chaque club. */
  effectifs(): Promise<Map<string, number>>;
  insererClub(club: import('../modele').ClubStocke): Promise<void>;
  masquerClub(id: string, masque: boolean): Promise<void>;
  membres(clubId: string): Promise<import('../modele').MembreClubStocke[]>;
  membre(clubId: string, usagerId: string): Promise<import('../modele').MembreClubStocke | null>;
  ajouterMembre(membre: import('../modele').MembreClubStocke): Promise<void>;
  retirerMembre(clubId: string, usagerId: string): Promise<void>;
  /** Retire cette personne des challenges réservés à ce club, et ses réponses aux sorties du club. */
  retirerParticipationsDuClub(clubId: string, usagerId: string): Promise<void>;
  /** Adhésions de cette personne, dans l'ordre d'ajout. */
  clubsDuMembre(usagerId: string): Promise<import('../modele').MembreClubStocke[]>;
  /** Le club passe à ce membre : il en devient le créateur et un administrateur. */
  confierClub(clubId: string, usagerId: string): Promise<void>;
  /** Retire le club, ses membres, ses challenges et leurs participants. */
  supprimerClub(clubId: string): Promise<void>;
  /** Réglages du club ; son adresse ne change pas. */
  modifierClub(
    clubId: string,
    champs: Pick<import('../modele').ClubStocke, 'nom' | 'description' | 'acces' | 'publication' | 'fuseau'>,
  ): Promise<void>;
  /** Rôle, ou avis du club, d'un de ses membres. */
  modifierMembre(
    clubId: string,
    usagerId: string,
    champs: Partial<Pick<import('../modele').MembreClubStocke, 'role' | 'avis'>>,
  ): Promise<void>;
  modifierChallenge(
    challengeId: string,
    champs: { titre: string; description: string; debut: string; fin: string },
  ): Promise<void>;
  /** Retire le challenge et ses participants. */
  supprimerChallenge(challengeId: string): Promise<void>;
  modifierEvenement(
    evenementId: string,
    champs: Partial<Omit<import('../modele').EvenementSportifStocke, 'id' | 'clubId' | 'creeLe' | 'masque'>>,
  ): Promise<void>;
  /** Retire l'événement et ses inscriptions. */
  supprimerEvenement(evenementId: string): Promise<void>;
  challenges(): Promise<import('../modele').ChallengeStocke[]>;
  challenge(id: string, options?: OptionsLecture): Promise<import('../modele').ChallengeStocke | null>;
  insererChallenge(challenge: import('../modele').ChallengeStocke): Promise<void>;
  masquerChallenge(id: string, masque: boolean): Promise<void>;
  participantsChallenge(challengeId: string): Promise<import('../modele').ParticipantChallengeStocke[]>;
  /** Participations de cette personne, dans l'ordre d'ajout. */
  participationsChallengesDe(usagerId: string): Promise<import('../modele').ParticipantChallengeStocke[]>;
  ajouterParticipantChallenge(participant: import('../modele').ParticipantChallengeStocke): Promise<void>;
  retirerParticipantChallenge(challengeId: string, usagerId: string): Promise<void>;
  evenements(): Promise<import('../modele').EvenementSportifStocke[]>;
  evenement(id: string, options?: OptionsLecture): Promise<import('../modele').EvenementSportifStocke | null>;
  /** Sorties d'un club, dans l'ordre d'ajout. */
  evenementsDuClub(clubId: string): Promise<import('../modele').EvenementSportifStocke[]>;
  /** Sorties de club de ces jours civils dont les rappels restent à faire : ni annulées, ni masquées. */
  sortiesARappeler(du: string, au: string): Promise<import('../modele').EvenementSportifStocke[]>;
  insererEvenement(evenement: import('../modele').EvenementSportifStocke): Promise<void>;
  masquerEvenement(id: string, masque: boolean): Promise<void>;
  participantsEvenement(evenementId: string): Promise<import('../modele').ParticipantEvenementStocke[]>;
  /** Inscriptions de cette personne, dans l'ordre d'ajout. */
  participationsEvenementsDe(usagerId: string): Promise<import('../modele').ParticipantEvenementStocke[]>;
  ajouterParticipantEvenement(participant: import('../modele').ParticipantEvenementStocke): Promise<void>;
  /** Change la réponse d'une personne déjà inscrite ; faux si elle ne l'est pas. */
  modifierReponse(
    evenementId: string,
    usagerId: string,
    reponse: import('../modele').ParticipantEvenementStocke['reponse'],
  ): Promise<boolean>;
  /** Retire les réponses aux sorties de club d'avant ce jour (durée de conservation). Renvoie leur nombre. */
  purgerReponsesAvant(jour: string): Promise<number>;
  retirerParticipantEvenement(evenementId: string, usagerId: string): Promise<void>;
  supprimerDe(usagerId: string): Promise<void>;
}

export interface DepotRappels {
  deUsager(usagerId: string): Promise<RappelEnvoyeStocke[]>;
  dernier(usagerId: string): Promise<RappelEnvoyeStocke | null>;
  inserer(rappel: RappelEnvoyeStocke): Promise<void>;
  marquerLu(id: string, luLe: string): Promise<void>;
  /** Retire les rappels créés avant cet instant (durée de conservation). Renvoie leur nombre. */
  purgerAvant(avant: Date): Promise<number>;
  supprimerDe(usagerId: string): Promise<void>;
}

/** Les tables décrites (./decrites.ts) ont chacune un dépôt du même modèle, sous leur nom. */
export interface Depots extends DepotsDecrits {
  usagers: DepotUsagers;
  sessions: DepotSessions;
  sorties: DepotSorties;
  blocages: DepotBlocages;
  signalements: DepotSignalements;
  audit: DepotAudit;
  plans: DepotPlans;
  coachs: DepotCoachs;
  affectations: DepotAffectations;
  programmes: DepotProgrammes;
  jetons: DepotJetons;
  courriels: DepotCourriels;
  consentements: DepotConsentements;
  decisions: DepotDecisions;
  avisIncidents: DepotAvisIncidents;
  profils: DepotProfils;
  abonnements: DepotAbonnements;
  evenementsPaiement: DepotEvenementsPaiement;
  messagesCoach: DepotMessagesCoach;
  synthesesHebdo: DepotSyntheses;
  alertesSuivi: DepotAlertesSuivi;
  preferencesRappels: DepotPreferencesRappels;
  rappelsEnvoyes: DepotRappels;
  bilansRecuperation: DepotBilans;
  social: DepotSocial;
  limitation: DepotLimitation;
}

export interface Stockage {
  readonly type: 'json' | 'postgres';
  /** Lecture cohérente : toutes les lectures de l'action voient le même état des données. */
  lire<T>(action: (depots: Depots) => Promise<T>): Promise<T>;
  /** Unité de travail : tout est écrit, ou rien. Une exception annule l'ensemble. */
  transaction<T>(action: (depots: Depots) => Promise<T>): Promise<T>;
  /** Libère les connexions (PostgreSQL). Sans effet en JSON. */
  fermer(): Promise<void>;
}

/** Options communes des règles métier : un stockage et une date peuvent être fournis par les tests. */
export interface OptionsStockage {
  stockage?: Stockage;
  maintenant?: Date;
}

export { ErreurConflit } from './conflit';
