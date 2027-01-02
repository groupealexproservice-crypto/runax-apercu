/**
 * Lignes des tables décrites (./depots/decrites.ts) : une interface par table, et la liste de toutes les tables. Une
 * table ajoutée ici sans description ne compile pas.
 */
import type { ReglagesAvis, TypeAvis } from '@/lib/domain/avis';
import type { CategoriePartage } from '@/lib/domain/partages-suivi';
import type { StatutCampagne } from '@/lib/domain/campagnes';
import type { FournisseurConnecteur, GesteSource, RaisonReception, StatutReception } from '@/lib/domain/connecteurs';
import type { NatureTirage, RaisonEcart, StatutGagnant, ValidationConcours } from '@/lib/domain/concours';
import type { RaisonExclusion, StatutContribution } from '@/lib/domain/contributions';
import type { SeanceTouchee } from '@/lib/domain/entrainement-fusion';
import type { Objectif } from '@/lib/domain/objectifs';
import type { GesteOrganisation, RoleOrganisation } from '@/lib/domain/organisations';
import type { AccesAvantage, StatutMarque, StatutPartenariat } from '@/lib/domain/partenaires';
import type { StatutAjustement } from '@/lib/domain/plans-enregistres';
import type { OrigineReference, StatutReference } from '@/lib/domain/references-allure';
import type { Locale } from '@/lib/i18n/locales';
import type { Essai } from '@/lib/performance-lab/repetitions-bornes';
import type { TerrainStrategie, Troncon } from '@/lib/performance-lab/strategie';
import type { Ravitaillement } from '@/lib/performance-lab/strategies-gardees';
import type { SourceLab } from '@/lib/performance-lab/contrat';
import type { StatutAvisLab } from '@/lib/performance-lab/coaching';
import type { Vent } from '@/lib/performance-lab/comparateur-bornes';
import type { FicheStage, JourStage, MotifFermeture, StatutStage } from '@/lib/domain/stages';

/** Challenge collectif de l'équipe. Textes dans les deux langues ; dates civiles dans son fuseau. */
export interface CampagneStockee {
  id: string;
  /** Adresse lisible : /challenges/[slug]. */
  slug: string;
  statut: StatutCampagne;
  /** Exemple servant à essayer la plateforme : dit sur la page, hors des indicateurs. */
  demonstration: boolean;
  titreFr: string;
  titreEn: string;
  accrocheFr: string;
  accrocheEn: string;
  descriptionFr: string;
  descriptionEn: string;
  debut: string;
  fin: string;
  fuseau: string;
  /** Objectif commun, en mètres ; null sans objectif. */
  objectifM: number | null;
  /** Personne de l'équipe qui l'a créé ; null si son compte n'existe plus. */
  creeParId: string | null;
  creeLe: string;
  modifieLe: string;
  publieeLe: string | null;
  archiveeLe: string | null;
  /** Départ dit aux personnes inscrites : une fois (lib/serveur/avis-challenges.ts). */
  departAnnonceLe: string | null;
}

/** Version du règlement. Elle s'applique aux sorties faites à partir de `effetLe`. */
export interface ReglesCampagneStockees {
  campagneId: string;
  version: number;
  effetLe: string;
  /** Paramètres appliqués (ReglesCampagne, lib/domain/campagnes.ts). */
  contenu: object;
  /** Ce qui change par rapport à la version d'avant ; vide pour la première. */
  resumeFr: string;
  resumeEn: string;
  creeLe: string;
}

/** Semaine d'un challenge. Ses totaux sont figés à la clôture : des sommes, sans personne. */
export interface PeriodeCampagneStockee {
  id: string;
  campagneId: string;
  numero: number;
  debut: string;
  fin: string;
  etat: 'ouverte' | 'close';
  closeLe: string | null;
  metres: number | null;
  activites: number | null;
  participants: number | null;
  admissibles: number | null;
  /** Rappel envoyé à qui l'a demandé : une fois par semaine. */
  rappeleeLe: string | null;
}

/** Inscription : une ligne par personne et par challenge, gardée après un départ pour ne pas s'inscrire deux fois. */
export interface InscriptionCampagneStockee {
  campagneId: string;
  usagerId: string;
  /** Première inscription : un retour ne la change pas. */
  inscritLe: string;
  statut: 'active' | 'quittee';
  quitteeLe: string | null;
  /** Version et langue du règlement lu à l'inscription. */
  versionRegles: number;
  langue: Locale;
}

/** Registre : une ligne par challenge et par sortie, comptée ou exclue avec sa raison. */
export interface ContributionStockee {
  campagneId: string;
  sortieId: string;
  usagerId: string;
  /** Semaine de la sortie ; null hors de la période du challenge. */
  periodeId: string | null;
  statut: StatutContribution;
  raison: RaisonExclusion | null;
  /** Mètres comptés : 0 pour une sortie exclue. */
  metres: number;
  versionRegles: number;
  /** Nombre de fois où la ligne a changé, à partir de 1. */
  revision: number;
  calculeeLe: string;
}

/** Somme affichée : recalculée depuis le registre et les semaines closes, jamais ajoutée au fil de l'eau. */
export interface CompteurCampagneStocke {
  campagneId: string;
  metres: number;
  activites: number;
  participants: number;
  calculeLe: string;
}

/** Liste figée d'une semaine close : qui avait au moins une sortie comptée, et sinon pourquoi. */
export interface AdmissibiliteStockee {
  periodeId: string;
  usagerId: string;
  admissible: boolean;
  raison: RaisonExclusion | 'aucune-sortie' | null;
  versionRegles: number;
  figeeLe: string;
}

/** Autorisation donnée à un fournisseur d'envoyer les activités d'une personne : une ligne par personne et fournisseur. */
export interface ConnexionStockee {
  usagerId: string;
  fournisseur: FournisseurConnecteur;
  /** Compte de la personne chez le fournisseur ; relié à une seule personne à la fois. */
  compteExterne: string;
  statut: 'active' | 'retiree';
  ouverteLe: string;
  retireeLe: string | null;
  /** Retirée ici par la personne, ou chez le fournisseur. */
  retireePar: 'personne' | 'source' | null;
  /** Dernier message traité ; null si aucun n'est arrivé. */
  dernierMessageLe: string | null;
}

/** Message reçu d'un connecteur : une ligne par événement, quel que soit le nombre d'envois. */
export interface ReceptionStockee {
  id: string;
  fournisseur: FournisseurConnecteur;
  evenementId: string;
  /** Null quand le compte n'est relié à personne. */
  usagerId: string | null;
  geste: GesteSource;
  /** Instant du changement chez le fournisseur. */
  emisLe: string;
  /** Activité décrite par le message, effacée dès qu'il est traité. */
  contenu: object | null;
  statut: StatutReception;
  raison: RaisonReception | null;
  essais: number;
  prochainEssaiLe: string | null;
  recueLe: string;
  traiteeLe: string | null;
}

/** Activité d'un connecteur à ne pas remettre au journal. */
export interface SortieEcarteeStockee {
  usagerId: string;
  fournisseur: FournisseurConnecteur;
  identifiant: string;
  /** Supprimée ici par la personne : définitif. Par la source : seulement pour les messages d'avant. */
  par: 'personne' | 'source';
  ecarteeLe: string;
}

/** Lien d'invitation à un club. Seule son empreinte est gardée : le lien se lit une fois, à sa création. */
export interface InvitationClubStockee {
  id: string;
  clubId: string;
  /** Membre de l'encadrement ; l'invitation part avec son rôle, son départ ou son compte. */
  creeParId: string;
  empreinte: string;
  creeLe: string;
  expireLe: string;
  /** Nombre de personnes qui peuvent entrer par ce lien. */
  places: number;
  utilisees: number;
}

/** Personne retirée d'un club par son administration : elle n'y revient pas tant que la ligne existe. */
export interface ExclusionClubStockee {
  clubId: string;
  usagerId: string;
  excluLe: string;
}

/** Message publié dans un club, lu par ses membres. */
export interface PublicationClubStockee {
  id: string;
  clubId: string;
  auteurId: string;
  texte: string;
  creeLe: string;
  /** Masquée par l'équipe du site, après un signalement. */
  masque: boolean;
}

/** Avis de Mon espace, sans texte : sa nature, et ce dont il parle, un club ou un challenge collectif. */
export interface AvisStocke {
  id: string;
  usagerId: string;
  type: TypeAvis;
  clubId: string | null;
  evenementId: string | null;
  campagneId: string | null;
  periodeId: string | null;
  cle: string;
  creeLe: string;
  luLe: string | null;
}

/** Réglages des avis d'une personne ; sans ligne, les réglages par défaut (lib/domain/avis.ts). */
export interface PreferencesAvisStockees extends ReglagesAvis {
  usagerId: string;
  modifieLe: string;
}

/** Marque partenaire, ou qui pourrait le devenir. Elle ne s'affiche qu'avec un accord signé. */
export interface MarqueStockee {
  id: string;
  nom: string;
  site: string | null;
  presentationFr: string;
  presentationEn: string;
  statut: StatutMarque;
  /** Exemple servant à essayer la plateforme : dit partout où il s'affiche. */
  demonstration: boolean;
  /** Date de signature, et où le document est classé ; null avant la signature. */
  accordLe: string | null;
  accordReference: string | null;
  termineeLe: string | null;
  creeLe: string;
  modifieLe: string;
}

/** Compte du site qui peut lire l'espace d'une marque. */
export interface AccesMarqueStocke {
  marqueId: string;
  usagerId: string;
  ouvertLe: string;
  ouvertParId: string | null;
}

/** Une marque et un challenge : ce qui s'affiche, et ce qui est convenu. */
export interface PartenariatStocke {
  id: string;
  marqueId: string;
  campagneId: string;
  statut: StatutPartenariat;
  texteFr: string;
  texteEn: string;
  /** Lu par l'équipe et par la marque seulement. */
  brief: string;
  approuveLe: string | null;
  creeLe: string;
  modifieLe: string;
}

/** Qui a confirmé qu'un lot ou un code est disponible : la marque, ou l'équipe d'après un écrit de la marque. */
export type AuteurConfirmation = 'marque' | 'equipe';

/** Lot offert par une marque, pour le tirage d'une semaine ou le tirage final. */
export interface LotStocke {
  id: string;
  partenariatId: string;
  /** Numéro de la semaine ; 0 pour le tirage final. */
  semaine: number;
  titreFr: string;
  titreEn: string;
  detailsFr: string;
  detailsEn: string;
  quantite: number;
  /** Valeur au détail d'un lot, en cents ; null si elle n'est pas connue. */
  valeurCents: number | null;
  /** Disponibilité confirmée pour ce lot tel qu'il est écrit : le corriger la retire. */
  confirmeLe: string | null;
  confirmePar: AuteurConfirmation | null;
  creeLe: string;
  modifieLe: string;
}

/** Code offert par une marque aux personnes d'un challenge. */
export interface AvantageStocke {
  id: string;
  partenariatId: string;
  titreFr: string;
  titreEn: string;
  conditionsFr: string;
  conditionsEn: string;
  code: string;
  acces: AccesAvantage;
  debut: string;
  fin: string;
  confirmeLe: string | null;
  confirmePar: AuteurConfirmation | null;
  /** Nombre d'utilisations donné par la marque ; null tant qu'elle ne l'a pas donné. */
  utilisations: number | null;
  utilisationsLe: string | null;
  creeLe: string;
  modifieLe: string;
}

/** Personne qui a lu un code : une ligne, quel que soit le nombre de lectures. */
export interface CodeRemisStocke {
  avantageId: string;
  usagerId: string;
  remisLe: string;
}

/** Demande de partenariat reçue par le formulaire public. */
export interface DemandePartenariatStockee {
  id: string;
  entreprise: string;
  nom: string;
  courriel: string;
  message: string;
  langue: Locale;
  /** Version du texte accepté avant l'envoi (ACCORD_DEMANDE, lib/domain/partenaires.ts). */
  accordVersion: string;
  statut: 'nouvelle' | 'traitee';
  recueLe: string;
  traiteeLe: string | null;
}

/** Tirages d'un challenge ; sans ligne, les règles par défaut (lib/domain/concours.ts). */
export interface ConcoursStocke {
  campagneId: string;
  /** Règles du tirage (ReglesConcours, lib/domain/concours.ts). */
  regles: object;
  /** Ouverture d'un concours réel ; ses règles ne changent plus ensuite. */
  ouvertLe: string | null;
  modifieLe: string;
}

/** Validation écrite d'un concours réel, avec la référence de son document. */
export interface ValidationConcoursStockee {
  campagneId: string;
  type: ValidationConcours;
  reference: string;
  valideeLe: string;
  noteeParId: string | null;
}

/** Tirage simulé, ou réel. L'ordre des personnes vient de la graine : il se refait et se vérifie. */
export interface TirageStocke {
  id: string;
  campagneId: string;
  /** Numéro de la semaine ; 0 pour le tirage final. */
  semaine: number;
  nature: NatureTirage;
  graine: string;
  /** Nombre de personnes admises et empreinte de leur liste, au moment du tirage. */
  candidats: number;
  empreinte: string;
  /** Règles appliquées (ReglesConcours, lib/domain/concours.ts). */
  regles: object;
  faitLe: string;
  faitParId: string | null;
}

/** Personne tirée au sort, avec son lot et la suite donnée. */
export interface GagnantStocke {
  tirageId: string;
  /** Place dans l'ordre du tirage. */
  rang: number;
  /** Null une fois le compte supprimé. */
  usagerId: string | null;
  lotId: string;
  statut: StatutGagnant;
  raison: RaisonEcart | null;
  /** Dernier jour pour répondre, une fois la personne vérifiée. */
  repondreAvant: string | null;
  modifieLe: string;
}

/** Instantané du profil de performance. Une ligne par compte ; la version augmente à chaque enregistrement. */
export interface LabProfilStocke {
  usagerId: string;
  version: number;
  discipline: string | null;
  objectif: string | null;
  enregistreLe: string;
}

/** Mesure horodatée. Une suppression pose `supprimeeLe` ; la ligne reste pour l'historique du compte. */
export interface LabMesureStockee {
  id: string;
  usagerId: string;
  type: string;
  valeur: number;
  unite: string;
  provenance: SourceLab;
  mesureLe: string;
  corrigeeLe: string | null;
  supprimeeLe: string | null;
}

/** Séance prévue, distincte du journal réalisé. */
export interface LabPrevuStocke {
  id: string;
  usagerId: string;
  date: string;
  dureeS: number;
  distanceM: number | null;
}

/** Objectif de course du Race Lab. Les temps de passage calculés restent une estimation. */
export interface LabCourseStockee {
  usagerId: string;
  date: string;
  distanceM: number;
  objectifS: number | null;
  resultatS: number | null;
  passages: object | null;
  /** Suivi pendant lequel la ligne a été écrite (migration 0029) ; null hors de tout suivi, ou quand on l'ignore. */
  affectationId: string | null;
}

/** Résultat de test. Inutilisable tant que `valideHumain` est faux. */
export interface LabTestStocke {
  id: string;
  usagerId: string;
  protocole: string;
  contexte: string;
  date: string;
  distanceM: number;
  dureeS: number;
  valideHumain: boolean;
  saisiLe: string;
  /** Suivi pendant lequel la ligne a été écrite (migration 0029) ; null hors de tout suivi, ou quand on l'ignore. */
  affectationId: string | null;
}

/** Sortie que l'athlète partage avec son coach pour le Lab. */
export interface LabSelectionStockee {
  usagerId: string;
  sortieId: string;
}

/** Ce que dit une entrée du journal des révocations. « ouverture » et « battement » datent le journal, sans viser personne. */
export const TYPES_REVOCATION = [
  'ouverture',
  'battement',
  'sante',
  'recuperation',
  'renouvellement-accord',
  'suivi',
  'partage',
  'sortie',
  'compte',
] as const;
export type TypeRevocation = (typeof TYPES_REVOCATION)[number];

/** Entrée du journal des révocations (lib/serveur/revocations). `compte` et `objet` sont des empreintes sous clé. */
export interface RevocationStockee {
  id: string;
  numero: number;
  type: TypeRevocation;
  compte: string;
  objet: string;
  le: string;
  precedente: string;
  empreinte: string;
  /** Dernier numéro écrit par la même transaction : un arrêt au milieu d'un lot n'est pas une base ancienne. */
  finLot: number;
  /** Remise au témoin, hors de la base ; null tant qu'elle attend. */
  temoinLe: string | null;
}

/** Paire de chaussures. Sa distance se calcule depuis le journal ; seule celle d'avant son ajout est gardée. */
export interface ChaussureStockee {
  id: string;
  usagerId: string;
  nom: string;
  distanceInitialeM: number;
  ajouteeLe: string;
  /** Ne sert plus : gardée avec ses kilomètres, mais plus proposée. */
  rangeeLe: string | null;
}

/** La paire portée pendant une sortie : une seule par sortie. */
export interface SortieChaussureStockee {
  sortieId: string;
  usagerId: string;
  chaussureId: string;
}

/** Ce que l'athlète montre d'avant un suivi à son coach, par catégorie. Un retrait garde la ligne et sa date. */
export interface PartageSuiviStocke {
  id: string;
  usagerId: string;
  affectationId: string;
  categorie: CategoriePartage;
  accordeLe: string;
  retireLe: string | null;
}

/** Échange du coach déterministe. Consultable et suppressible par la personne. */
export interface CoachEchangeStocke {
  id: string;
  usagerId: string;
  question: string;
  reponse: string;
  intention: string;
  creeLe: string;
}

/** Avis daté du coach. L'athlète ne lit que le statut publié. */
export interface LabAvisStocke {
  id: string;
  athleteId: string;
  coachId: string;
  texte: string;
  date: string;
  statut: StatutAvisLab;
  creeLe: string;
  publieLe: string | null;
  /** Suivi pendant lequel la ligne a été écrite (migration 0029) ; null hors de tout suivi, ou quand on l'ignore. */
  affectationId: string | null;
}

/** Température et vent d'une sortie, notés à la main. Seule la personne les lit. */
export interface LabConditionsStockees {
  sortieId: string;
  usagerId: string;
  temperatureC: number | null;
  vent: Vent | null;
  modifieLe: string;
}

/** Deux sorties gardées ensemble, avec une note que seule la personne lit. Le plus petit identifiant d'abord. */
export interface LabComparaisonStockee {
  id: string;
  usagerId: string;
  sortieAId: string;
  sortieBId: string;
  note: string;
  creeLe: string;
}

/** Rapport figé d'une période. `contenu` : lib/performance-lab/rapports.ts. `note` n'est jamais montrée au coach. */
export interface LabRapportStocke {
  id: string;
  usagerId: string;
  titre: string;
  note: string;
  debut: string;
  fin: string;
  contenu: object;
  creeLe: string;
}

/** Rapport montré au coach d'un suivi. Un retrait garde la ligne et sa date ; seule une ligne ouverte donne à lire. */
export interface LabRapportPartageStocke {
  id: string;
  usagerId: string;
  rapportId: string;
  affectationId: string;
  accordeLe: string;
  retireLe: string | null;
}

/** Objectif d'une personne, vu d'elle seule : ses champs sont dans lib/domain/objectifs.ts. */
export interface ObjectifCourseStocke extends Objectif {
  usagerId: string;
  creeLe: string;
  modifieLe: string;
}

/** Stage écrit par l'équipe, dans les deux langues. Aucun prix. */
export interface StageStocke extends FicheStage {
  id: string;
  statut: StatutStage;
  /** Augmente quand les dates, le lieu ou le niveau changent après la publication. */
  version: number;
  /** Relecture du contenu tel qu'il est : tout changement la retire. */
  reluLe: string | null;
  reluParId: string | null;
  creeParId: string | null;
  creeLe: string;
  modifieLe: string;
  publieLe: string | null;
  fermeLe: string | null;
  motifFermeture: MotifFermeture | null;
  archiveLe: string | null;
}

/** Journée du programme d'un stage : son numéro, pas sa date. */
export interface JourStageStocke extends JourStage {
  stageId: string;
}

/** Demande d'intérêt : ni inscription, ni place gardée, ni texte libre. La retirer efface la ligne. */
export interface InteretStageStocke {
  stageId: string;
  usagerId: string;
  creeLe: string;
  langue: Locale;
  accordVersion: string;
  /** Version du stage que la personne avait sous les yeux. */
  versionLue: number;
  /** L'équipe a noté lui avoir écrit. */
  contacteLe: string | null;
  /** Suspendue par une reprise après sauvegarde : l'équipe ne la lit plus, jusqu'à ce que la personne la refasse. */
  suspendueLe: string | null;
}

/** Essai d'un quiz de l'Académie (docs/academie.md). Seule la personne le lit : ni un coach, ni l'équipe. */
export interface EssaiQuizStocke {
  usagerId: string;
  moduleId: string;
  /** 1 pour le premier essai de ce quiz. */
  numero: number;
  /** Version du quiz que la personne avait sous les yeux. */
  version: string;
  /** Choix par question ; une question sans réponse n'y est pas. */
  reponses: Record<string, string>;
  commenceLe: string;
  /** Vide tant que l'essai n'est pas envoyé, comme son résultat. */
  corrigeLe: string | null;
  correctes: number | null;
  total: number | null;
}

/** Organisation (docs/organisations.md). Fermée : plus personne ne la lit ni n'y agit, et chacun peut la quitter. */
export interface OrganisationStockee {
  id: string;
  nom: string;
  creeLe: string;
  fermeeLe: string | null;
}

/** Tout ce qu'une organisation connaît d'une personne. */
export interface MembreOrganisationStocke {
  organisationId: string;
  usagerId: string;
  role: RoleOrganisation;
  rejointLe: string;
  /** Suspendue par une reprise après sauvegarde : n'ouvre plus rien, sans être effacée. */
  suspenduLe: string | null;
}

/** Au nom d'un compte : aucun lien, donc rien à transmettre. Une seule par personne et par organisation. */
export interface InvitationOrganisationStockee {
  organisationId: string;
  usagerId: string;
  role: RoleOrganisation;
  creeLe: string;
  expireLe: string;
}

/** Journal d'une organisation. Un compte supprimé y laisse le geste, sans nom. Aucun texte saisi. */
export interface GesteOrganisationStocke {
  id: string;
  organisationId: string;
  geste: GesteOrganisation;
  acteurId: string | null;
  cibleId: string | null;
  role: RoleOrganisation | null;
  creeLe: string;
}

/** Écart d'allure proposé par un coach sur un plan, et ce qu'il est devenu (0041). */
export interface AjustementAllureStocke {
  id: string;
  usagerId: string;
  planId: string;
  affectationId: string;
  /** Null : son compte est supprimé, et sa raison est partie avec lui. */
  coachId: string | null;
  statut: StatutAjustement;
  deltaSecKm: number;
  raison: string | null;
  versionAvant: number;
  /** Seulement si l'athlète a accepté. */
  versionApres: number | null;
  /** Ce que l'écart a changé. Vide tant qu'il n'est pas accepté. */
  seances: { v: 1; items: SeanceTouchee[] };
  proposeeLe: string;
  decideeLe: string | null;
  annuleeLe: string | null;
  versionRetour: number | null;
}

/** Version de l'allure de référence d'une personne (0041). */
export interface ReferenceAllureStockee {
  id: string;
  usagerId: string;
  version: number;
  statut: StatutReference;
  origine: OrigineReference;
  distanceM: number;
  dureeS: number;
  /** Jour de la sortie, AAAA-MM-JJ. */
  realiseeLe: string;
  /** Null : la sortie n'est plus au journal. */
  sortieId: string | null;
  /** Suivi et coach dont l'accord a été demandé ; null quand la personne décidait seule. */
  affectationId: string | null;
  coachId: string | null;
  creeLe: string;
  decideeLe: string | null;
}

/** Stratégie de course gardée pour un objectif (0041). */
export interface StrategieCourseStockee {
  id: string;
  usagerId: string;
  objectifId: string;
  nom: string;
  distanceM: number;
  /** Temps visé, en secondes. */
  tempsS: number;
  terrain: TerrainStrategie;
  /** Du départ à l'arrivée ; le profil d'altitude, seulement si le parcours vient d'un fichier. */
  troncons: { v: 1; items: Troncon[]; profil?: number[] };
  ravitaillements: { v: 1; items: Ravitaillement[] };
  creeLe: string;
  modifieLe: string;
}

/** Facture d'abonnement (0043). Les montants viennent d'un avis de paiement, jamais d'un exemple. */
export interface FactureAbonnementStockee {
  id: string;
  usagerId: string;
  forfait: 'free' | 'plus' | 'performance' | 'human-coach';
  statut: 'ouverte' | 'payee' | 'impayee' | 'annulee' | 'remboursee';
  htCents: number;
  tpsCents: number;
  tvqCents: number;
  ttcCents: number;
  devise: 'CAD';
  periodeDebut: string | null;
  periodeFin: string | null;
  stripeInvoiceId: string | null;
  creeLe: string;
}

/** Remboursement lié à une facture déjà enregistrée (0043). */
export interface RemboursementAbonnementStocke {
  id: string;
  usagerId: string;
  factureId: string;
  montantCents: number;
  motif: string;
  stripeRefundId: string | null;
  creeLe: string;
}

/** Relance après un paiement refusé (0043). Au plus trois rangs. */
export interface RelancePaiementStockee {
  id: string;
  usagerId: string;
  factureId: string | null;
  rang: number;
  statut: 'envoyee' | 'epuisee';
  creeLe: string;
}

/** Sortie du journal notée comme répétition d'une course (0042). Ses mesures restent dans le journal. */
export interface RepetitionCourseStockee {
  id: string;
  usagerId: string;
  objectifId: string;
  sortieId: string;
  essais: { v: 1; items: Essai[] };
  ravitaillement: string;
  bilan: string;
  creeLe: string;
  modifieLe: string;
}

/** Toutes les tables décrites, dans l'ordre d'import : une table ne désigne que des tables d'avant elle. */
export interface LignesDecrites {
  campagnes: CampagneStockee;
  campagneRegles: ReglesCampagneStockees;
  campagnePeriodes: PeriodeCampagneStockee;
  campagneInscriptions: InscriptionCampagneStockee;
  campagneContributions: ContributionStockee;
  campagneCompteurs: CompteurCampagneStocke;
  campagneAdmissibilites: AdmissibiliteStockee;
  connexions: ConnexionStockee;
  receptions: ReceptionStockee;
  sortiesEcartees: SortieEcarteeStockee;
  clubInvitations: InvitationClubStockee;
  clubExclusions: ExclusionClubStockee;
  clubPublications: PublicationClubStockee;
  avis: AvisStocke;
  preferencesAvis: PreferencesAvisStockees;
  marques: MarqueStockee;
  marqueAcces: AccesMarqueStocke;
  partenariats: PartenariatStocke;
  lots: LotStocke;
  avantages: AvantageStocke;
  codesRemis: CodeRemisStocke;
  demandesPartenariat: DemandePartenariatStockee;
  concours: ConcoursStocke;
  concoursValidations: ValidationConcoursStockee;
  tirages: TirageStocke;
  gagnants: GagnantStocke;
  labProfils: LabProfilStocke;
  labMesures: LabMesureStockee;
  labPrevus: LabPrevuStocke;
  labCourses: LabCourseStockee;
  labTests: LabTestStocke;
  labSelection: LabSelectionStockee;
  labAvis: LabAvisStocke;
  labConditions: LabConditionsStockees;
  labComparaisons: LabComparaisonStockee;
  labRapports: LabRapportStocke;
  labRapportsPartages: LabRapportPartageStocke;
  coachEchanges: CoachEchangeStocke;
  partagesSuivi: PartageSuiviStocke;
  chaussures: ChaussureStockee;
  sortiesChaussures: SortieChaussureStockee;
  revocations: RevocationStockee;
  objectifsCourse: ObjectifCourseStocke;
  stages: StageStocke;
  stageJours: JourStageStocke;
  stageInterets: InteretStageStocke;
  academieEssais: EssaiQuizStocke;
  organisations: OrganisationStockee;
  organisationMembres: MembreOrganisationStocke;
  organisationInvitations: InvitationOrganisationStockee;
  organisationGestes: GesteOrganisationStocke;
  ajustementsAllure: AjustementAllureStocke;
  referencesAllure: ReferenceAllureStockee;
  strategiesCourse: StrategieCourseStockee;
  repetitionsCourse: RepetitionCourseStockee;
  facturesAbonnement: FactureAbonnementStockee;
  remboursementsAbonnement: RemboursementAbonnementStocke;
  relancesPaiement: RelancePaiementStockee;
}

export type NomDecrit = keyof LignesDecrites;

/** Les mêmes, en collections du fichier JSON. Absentes des fichiers écrits avant leur ajout : lues comme vides. */
export type CollectionsDecrites = { [K in NomDecrit]?: LignesDecrites[K][] };
