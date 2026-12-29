/**
 * Lignes des tables décrites (./depots/decrites.ts) : une interface par table, et la liste de toutes les tables. Une
 * table ajoutée ici sans description ne compile pas.
 */
import type { AccesLab, RoleAcces } from '@/lib/domain/acces-lab';
import type { ReglagesAvis, TypeAvis } from '@/lib/domain/avis';
import type { StatutCampagne } from '@/lib/domain/campagnes';
import type { FournisseurConnecteur, GesteSource, RaisonReception, StatutReception } from '@/lib/domain/connecteurs';
import type { NatureTirage, RaisonEcart, StatutGagnant, ValidationConcours } from '@/lib/domain/concours';
import type { RaisonExclusion, StatutContribution } from '@/lib/domain/contributions';
import type { Vent } from '@/lib/domain/comparateur';
import type { Indicateur, Mesure, NatureMesure, SourceMesure } from '@/lib/domain/mesures';
import type { AccesAvantage, StatutMarque, StatutPartenariat } from '@/lib/domain/partenaires';
import type { CodeProtocole, ProtocoleDuSite } from '@/lib/domain/protocoles';
import type { OrigineReference, StatutReference } from '@/lib/domain/references-allure';
import type { AvisRevue } from '@/lib/domain/revues';
import type { Locale } from '@/lib/i18n/locales';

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

/** Approbation d'un protocole de test par un professionnel, notée par l'équipe. Elle vaut pour une version. */
export interface ApprobationProtocoleStockee {
  id: string;
  protocole: ProtocoleDuSite;
  version: number;
  nom: string;
  qualite: string;
  /** Pièce qui le prouve, gardée hors du site. */
  reference: string;
  approuveLe: string;
  consigneParId: string | null;
  creeLe: string;
  retireeLe: string | null;
}

/** Test prévu ou fait. `jour` : celui prévu, puis celui où il s'est fait. */
export interface TestSportifStocke {
  id: string;
  usagerId: string;
  protocole: CodeProtocole;
  version: number;
  statut: 'prevu' | 'fait';
  jour: string;
  /** Jeton du coffre : ContenuTest (lib/domain/tests-sportifs.ts). Vide tant que le test est prévu. */
  contenu: string | null;
  creeLe: string;
  modifieLe: string;
}

/** Mesure du Performance Lab. Elle ne se modifie pas : la corriger en crée une autre et retire celle-ci. */
export interface MesureStockee {
  id: string;
  usagerId: string;
  indicateur: Indicateur;
  nature: NatureMesure;
  source: SourceMesure;
  mesureLe: string;
  /** Valeur, méthode, auteur de la mesure et note, dans un seul jeton du coffre (./coffre.ts). */
  contenu: string;
  remplaceId: string | null;
  retireeLe: string | null;
  motifRetrait: Mesure['motifRetrait'];
  creeLe: string;
  /** Test d'où elle est tirée : elle part avec lui. */
  testId: string | null;
}

/** Météo d'une sortie, notée par la personne ; au moins une des deux valeurs. */
export interface ConditionsSortieStockees {
  sortieId: string;
  usagerId: string;
  temperatureC: number | null;
  vent: Vent | null;
  modifieLe: string;
}

/** Paire de sorties gardée. Son identifiant le plus petit vient en premier : une paire n'a qu'une écriture. */
export interface ComparaisonStockee {
  id: string;
  usagerId: string;
  sortieAId: string;
  sortieBId: string;
  /** Jeton du coffre. */
  note: string;
  creeLe: string;
}

/** Rapport figé. `sante` : il reprend une mesure, et part donc avec l'accord. */
export interface RapportStocke {
  id: string;
  usagerId: string;
  debut: string;
  fin: string;
  sante: boolean;
  /** Jeton du coffre : ContenuRapport (lib/domain/rapports.ts). */
  contenu: string;
  creeLe: string;
}

/** Accès d'un coach au Lab d'une personne : une colonne par rubrique ouverte. */
export interface AccesLabStocke extends AccesLab {
  id: string;
  athleteId: string;
  beneficiaireId: string;
  role: RoleAcces;
}

/** Avis d'un coach sur un test, une comparaison ou un rapport : un seul des trois est désigné. */
export interface RevueStockee {
  id: string;
  athleteId: string;
  auteurId: string;
  testId: string | null;
  comparaisonId: string | null;
  rapportId: string | null;
  avis: AvisRevue;
  /** Jeton du coffre. */
  commentaire: string;
  creeLe: string;
  modifieLe: string;
}

/** Une version de la performance dont se tirent les allures d'une personne. */
export interface ReferenceAllureStockee {
  id: string;
  usagerId: string;
  version: number;
  statut: StatutReference;
  origine: OrigineReference;
  distanceM: number;
  dureeS: number;
  realiseeLe: string;
  sortieId: string | null;
  testId: string | null;
  /** Version reprise par un retour en arrière. */
  retourVers: number | null;
  /** Coach qui propose, ou qui a décidé. */
  coachId: string | null;
  /** Jeton du coffre. */
  raison: string;
  creeLe: string;
  decideeLe: string | null;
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
  approbationsProtocoles: ApprobationProtocoleStockee;
  testsSportifs: TestSportifStocke;
  mesures: MesureStockee;
  conditionsSorties: ConditionsSortieStockees;
  comparaisons: ComparaisonStockee;
  rapports: RapportStocke;
  accesLab: AccesLabStocke;
  revues: RevueStockee;
  referencesAllure: ReferenceAllureStockee;
}

export type NomDecrit = keyof LignesDecrites;

/** Les mêmes, en collections du fichier JSON. Absentes des fichiers écrits avant leur ajout : lues comme vides. */
export type CollectionsDecrites = { [K in NomDecrit]?: LignesDecrites[K][] };
