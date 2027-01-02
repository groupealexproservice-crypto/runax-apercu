/**
 * Registre des tables décrites. Une seule description par table (colonnes, clé, contraintes d'unicité, références) sert à
 * l'adaptateur JSON (./decrites-json.ts), à l'adaptateur PostgreSQL (./decrites-postgres.ts), à la lecture complète, à
 * l'outil de migration des données et aux tests, qui la comparent au schéma réel de la base. Le nom d'une colonne se tire
 * de celui du champ : « campagneId » -> « campagne_id ». Pour ajouter une table : sa ligne (../modele-decrit.ts), sa
 * migration SQL, sa description ici, un exemple fictif (scripts/donnees-fictives.ts).
 */
import { AVIS_DE_SEMAINE, TYPES_AVIS } from '@/lib/domain/avis';
import {
  ACCROCHE_CAMPAGNE_MAX,
  DESCRIPTION_CAMPAGNE_MAX,
  estSlug,
  RESUME_REGLES_MAX,
  STATUTS_CAMPAGNE,
  TITRE_CAMPAGNE_MAX,
} from '@/lib/domain/campagnes';
import { DUREES_INVITATION, PLACES_INVITATION_MAX, PUBLICATION_MAX } from '@/lib/domain/clubs';
import { COURRIEL_MAX } from '@/lib/domain/comptes';
import {
  NATURES_TIRAGE,
  RAISONS_ECART,
  SEMAINES_MAX,
  STATUTS_GAGNANT,
  VALIDATIONS_CONCOURS,
} from '@/lib/domain/concours';
import {
  FOURNISSEURS_CONNECTEURS,
  GESTES_SOURCE,
  IDENTIFIANT_MAX,
  RAISONS_RECEPTION,
  STATUTS_RECEPTION,
} from '@/lib/domain/connecteurs';
import { RAISONS_EXCLUSION, STATUTS_CONTRIBUTION } from '@/lib/domain/contributions';
import { estEmpreinteFichier } from '@/lib/domain/doublons';
import { NOM_CHAUSSURE_MAX } from '@/lib/domain/equipement';
import {
  ETATS_OBJECTIF,
  NATURES_OBJECTIF,
  NOTE_OBJECTIF_MAX,
  PRIORITES_OBJECTIF,
  TITRE_OBJECTIF_MAX,
} from '@/lib/domain/objectifs';
import {
  finInvitation,
  GESTES_ORGANISATION,
  NOM_ORGANISATION_MAX,
  NOM_ORGANISATION_MIN,
  ROLES_ORGANISATION,
} from '@/lib/domain/organisations';
import {
  ACCES_AVANTAGE,
  BRIEF_MAX,
  DETAILS_LOT_MAX,
  ENTREPRISE_MAX,
  estCodePromotionnel,
  MESSAGE_DEMANDE_MAX,
  NOM_CONTACT_MAX,
  NOM_MARQUE_MAX,
  QUANTITE_LOT_MAX,
  REFERENCE_MAX,
  SITE_MARQUE_MAX,
  STATUTS_MARQUE,
  STATUTS_PARTENARIAT,
  TEXTE_PARTENAIRE_MAX,
  TITRE_LOT_MAX,
  UTILISATIONS_MAX,
  VALEUR_LOT_MAX_CENTS,
} from '@/lib/domain/partenaires';
import { STATUTS_AJUSTEMENT } from '@/lib/domain/plans-enregistres';
import { ORIGINES_REFERENCE, STATUTS_REFERENCE } from '@/lib/domain/references-allure';
import { TERRAINS_SORTIE } from '@/lib/domain/sorties';
import { locales } from '@/lib/i18n/locales';
import { AVIS_MAX, STATUTS_AVIS_LAB } from '@/lib/performance-lab/coaching';
import {
  NOTE_COMPARAISON_MAX,
  TEMPERATURE_MAX,
  TEMPERATURE_MIN,
  VENTS,
} from '@/lib/performance-lab/comparateur-bornes';
import { NOTE_RAPPORT_MAX, TITRE_RAPPORT_MAX } from '@/lib/performance-lab/rapports-bornes';
import { CONTEXTE_MAX, PROTOCOLE_MAX } from '@/lib/performance-lab/essais';
import { ECART_ALLURE_MAX, RAISON_ECART_MAX } from '@/lib/domain/entrainement-fusion';
import { TYPES_REVOCATION, type LignesDecrites, type NomDecrit } from '../modele-decrit';
import {
  booleen,
  date,
  dateOuNulle,
  entier,
  entierOuNul,
  horodatage,
  horodatageOuNul,
  liste,
  listeOuNulle,
  nombre,
  nombreOuNul,
  objet,
  objetOuNul,
  texte,
  texteOuNul,
  type Nature,
} from './natures';
import { CATEGORIES_PARTAGE } from '@/lib/domain/partages-suivi';
import {
  DEMANDES_STAGE_MAX,
  DUREE_STAGE_MAX_JOURS,
  longueurJour,
  longueurStage,
  MOTIFS_FERMETURE,
  NIVEAUX_STAGE,
  PLACES_STAGE_MAX,
  STATUTS_STAGE,
  TEXTES_JOUR,
  TEXTES_STAGE,
  type TexteJour,
  type TexteStage,
} from '@/lib/domain/stages';
import { courrielValide } from '@/lib/domain/comptes';
import { ESSAIS_QUIZ_MAX } from '@/lib/domain/academie';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { REPETITION_TEXTE_MAX } from '@/lib/performance-lab/repetitions-bornes';
import { CODES_OFFRE } from '@/lib/domain/catalogue-offres';
import { STATUTS_FACTURE } from '@/lib/domain/facturation-abonnement';
import { TERRAINS_STRATEGIE } from '@/lib/performance-lab/strategie';
import { NOM_STRATEGIE_MAX } from '@/lib/performance-lab/strategies-gardees';

/** Ce qu'une ligne peut désigner : un compte, une sortie, un plan, un club, un événement, ou une autre table décrite. */
export type Cible = 'usagers' | 'sorties' | 'plans' | 'clubs' | 'evenementsSportifs' | NomDecrit;

export interface Reference {
  vers: Cible;
  /** Quand la cible disparaît : la ligne part avec elle, ou garde une valeur vide. */
  siSupprime: 'cascade' | 'nul';
}

export interface DescriptionTable<T extends object> {
  table: string;
  champs: { readonly [C in keyof T]-?: Nature };
  /** Clé primaire. */
  cle: readonly (keyof T & string)[];
  /** Autres contraintes d'unicité, sous leur nom en base. `si` : seulement pour les lignes de l'index partiel. */
  uniques?: readonly { nom: string; champs: readonly (keyof T & string)[]; si?: (ligne: T) => boolean }[];
  references?: { readonly [C in keyof T]?: Reference };
  /** Longueur maximale d'un texte (contrainte « table_colonne_check »). */
  longueurs?: { readonly [C in keyof T]?: number };
  /** Cohérence d'une ligne, sous le nom de sa contrainte CHECK. */
  controles?: readonly { nom: string; respecte: (ligne: T) => boolean }[];
  /**
   * Export d'un compte : la section où ces lignes figurent, ou pourquoi elles n'y sont pas. Un test l'exige dès que la
   * table désigne un compte.
   */
  export?: { section: string } | { absente: string };
}

const cascade = (vers: Cible): Reference => ({ vers, siSupprime: 'cascade' });
const nul = (vers: Cible): Reference => ({ vers, siSupprime: 'nul' });

/** Même valeur pour chaque nom d'une liste : les textes d'un stage ont tous la même nature. */
const chacun = <C extends string, V>(noms: readonly C[], valeur: (nom: C) => V) =>
  Object.fromEntries(noms.map((nom) => [nom, valeur(nom)])) as Record<C, V>;
const entre = (valeur: number | null, max: number) => valeur === null || (valeur >= 1 && valeur <= max);

const INVITATION_MAX_MS = Math.max(...DUREES_INVITATION) * 24 * 60 * 60 * 1000;

export const TABLES_DECRITES: { readonly [K in NomDecrit]: DescriptionTable<LignesDecrites[K]> } = {
  campagnes: {
    table: 'campagnes',
    champs: {
      id: texte,
      slug: texte,
      statut: liste(STATUTS_CAMPAGNE),
      demonstration: booleen,
      titreFr: texte,
      titreEn: texte,
      accrocheFr: texte,
      accrocheEn: texte,
      descriptionFr: texte,
      descriptionEn: texte,
      debut: date,
      fin: date,
      fuseau: texte,
      objectifM: entierOuNul,
      creeParId: texteOuNul,
      creeLe: horodatage,
      modifieLe: horodatage,
      publieeLe: horodatageOuNul,
      archiveeLe: horodatageOuNul,
      departAnnonceLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [{ nom: 'campagnes_slug_key', champs: ['slug'] }],
    references: { creeParId: nul('usagers') },
    export: {
      absente: 'Un challenge de l’équipe appartient au site ; le lien vers sa créatrice part avec son compte.',
    },
    longueurs: {
      titreFr: TITRE_CAMPAGNE_MAX,
      titreEn: TITRE_CAMPAGNE_MAX,
      accrocheFr: ACCROCHE_CAMPAGNE_MAX,
      accrocheEn: ACCROCHE_CAMPAGNE_MAX,
      descriptionFr: DESCRIPTION_CAMPAGNE_MAX,
      descriptionEn: DESCRIPTION_CAMPAGNE_MAX,
      fuseau: 64,
    },
    controles: [
      { nom: 'campagnes_slug_check', respecte: (c) => estSlug(c.slug) },
      { nom: 'campagnes_dates_check', respecte: (c) => c.fin >= c.debut },
      { nom: 'campagnes_objectif_m_check', respecte: (c) => c.objectifM === null || c.objectifM > 0 },
      {
        nom: 'campagnes_publication_check',
        respecte: (c) => (c.statut === 'brouillon') === (c.publieeLe === null),
      },
      { nom: 'campagnes_archivage_check', respecte: (c) => (c.statut === 'archivee') === (c.archiveeLe !== null) },
    ],
  },
  campagneRegles: {
    table: 'campagne_regles',
    champs: {
      campagneId: texte,
      version: entier,
      effetLe: date,
      contenu: objet,
      resumeFr: texte,
      resumeEn: texte,
      creeLe: horodatage,
    },
    cle: ['campagneId', 'version'],
    references: { campagneId: cascade('campagnes') },
    longueurs: { resumeFr: RESUME_REGLES_MAX, resumeEn: RESUME_REGLES_MAX },
    controles: [{ nom: 'campagne_regles_version_check', respecte: (r) => r.version >= 1 }],
  },
  campagnePeriodes: {
    table: 'campagne_periodes',
    champs: {
      id: texte,
      campagneId: texte,
      numero: entier,
      debut: date,
      fin: date,
      etat: liste(['ouverte', 'close']),
      closeLe: horodatageOuNul,
      metres: entierOuNul,
      activites: entierOuNul,
      participants: entierOuNul,
      admissibles: entierOuNul,
      rappeleeLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [{ nom: 'campagne_periodes_campagne_id_numero_key', champs: ['campagneId', 'numero'] }],
    references: { campagneId: cascade('campagnes') },
    controles: [
      { nom: 'campagne_periodes_dates_check', respecte: (p) => p.fin >= p.debut },
      {
        nom: 'campagne_periodes_cloture_check',
        respecte: (p) =>
          [p.closeLe, p.metres, p.activites, p.participants, p.admissibles].every(
            (valeur) => (valeur !== null) === (p.etat === 'close'),
          ),
      },
    ],
  },
  campagneInscriptions: {
    table: 'campagne_inscriptions',
    champs: {
      campagneId: texte,
      usagerId: texte,
      inscritLe: horodatage,
      statut: liste(['active', 'quittee']),
      quitteeLe: horodatageOuNul,
      versionRegles: entier,
      langue: liste(locales),
    },
    cle: ['campagneId', 'usagerId'],
    references: { campagneId: cascade('campagnes'), usagerId: cascade('usagers') },
    export: { section: 'challengesCollectifs' },
    controles: [
      {
        nom: 'campagne_inscriptions_depart_check',
        respecte: (i) => (i.statut === 'quittee') === (i.quitteeLe !== null),
      },
    ],
  },
  campagneContributions: {
    table: 'campagne_contributions',
    champs: {
      campagneId: texte,
      sortieId: texte,
      usagerId: texte,
      periodeId: texteOuNul,
      statut: liste(STATUTS_CONTRIBUTION),
      raison: listeOuNulle(RAISONS_EXCLUSION),
      metres: entier,
      versionRegles: entier,
      revision: entier,
      calculeeLe: horodatage,
    },
    cle: ['campagneId', 'sortieId'],
    references: {
      campagneId: cascade('campagnes'),
      sortieId: cascade('sorties'),
      usagerId: cascade('usagers'),
      periodeId: cascade('campagnePeriodes'),
    },
    export: { section: 'challengesCollectifs' },
    controles: [
      {
        nom: 'campagne_contributions_metres_check',
        respecte: (c) =>
          c.statut === 'comptee'
            ? c.metres > 0 && c.raison === null && c.periodeId !== null
            : c.metres === 0 && c.raison !== null,
      },
    ],
  },
  campagneCompteurs: {
    table: 'campagne_compteurs',
    champs: { campagneId: texte, metres: entier, activites: entier, participants: entier, calculeLe: horodatage },
    cle: ['campagneId'],
    references: { campagneId: cascade('campagnes') },
  },
  campagneAdmissibilites: {
    table: 'campagne_admissibilites',
    champs: {
      periodeId: texte,
      usagerId: texte,
      admissible: booleen,
      raison: listeOuNulle([...RAISONS_EXCLUSION, 'aucune-sortie']),
      versionRegles: entier,
      figeeLe: horodatage,
    },
    cle: ['periodeId', 'usagerId'],
    references: { periodeId: cascade('campagnePeriodes'), usagerId: cascade('usagers') },
    export: { section: 'challengesCollectifs' },
    controles: [{ nom: 'campagne_admissibilites_raison_check', respecte: (a) => a.admissible === (a.raison === null) }],
  },
  connexions: {
    table: 'connexions',
    champs: {
      usagerId: texte,
      fournisseur: liste(FOURNISSEURS_CONNECTEURS),
      compteExterne: texte,
      statut: liste(['active', 'retiree']),
      ouverteLe: horodatage,
      retireeLe: horodatageOuNul,
      retireePar: listeOuNulle(['personne', 'source']),
      dernierMessageLe: horodatageOuNul,
    },
    cle: ['usagerId', 'fournisseur'],
    uniques: [
      {
        nom: 'connexions_compte_idx',
        champs: ['fournisseur', 'compteExterne'],
        si: (connexion) => connexion.statut === 'active',
      },
    ],
    references: { usagerId: cascade('usagers') },
    export: { section: 'connexions' },
    longueurs: { compteExterne: IDENTIFIANT_MAX },
    controles: [
      {
        nom: 'connexions_retrait_check',
        respecte: (c) => [c.retireeLe, c.retireePar].every((valeur) => (valeur !== null) === (c.statut === 'retiree')),
      },
    ],
  },
  receptions: {
    table: 'receptions',
    champs: {
      id: texte,
      fournisseur: liste(FOURNISSEURS_CONNECTEURS),
      evenementId: texte,
      usagerId: texteOuNul,
      geste: liste(GESTES_SOURCE),
      emisLe: horodatage,
      contenu: objetOuNul,
      statut: liste(STATUTS_RECEPTION),
      raison: listeOuNulle(RAISONS_RECEPTION),
      essais: entier,
      prochainEssaiLe: horodatageOuNul,
      recueLe: horodatage,
      traiteeLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [{ nom: 'receptions_evenement_key', champs: ['fournisseur', 'evenementId'] }],
    references: { usagerId: cascade('usagers') },
    export: { section: 'connexions' },
    longueurs: { evenementId: IDENTIFIANT_MAX },
    controles: [
      {
        nom: 'receptions_etat_check',
        respecte: (r) =>
          (r.prochainEssaiLe !== null) === (r.statut === 'attente') &&
          (r.traiteeLe === null) === (r.statut === 'attente'),
      },
      {
        nom: 'receptions_contenu_check',
        respecte: (r) => r.contenu === null || r.statut === 'attente' || r.statut === 'echec',
      },
      {
        nom: 'receptions_motif_check',
        respecte: (r) => r.statut === 'attente' || (r.raison === null) === (r.statut === 'appliquee'),
      },
    ],
  },
  sortiesEcartees: {
    table: 'sorties_ecartees',
    champs: {
      usagerId: texte,
      fournisseur: liste(FOURNISSEURS_CONNECTEURS),
      identifiant: texte,
      par: liste(['personne', 'source']),
      ecarteeLe: horodatage,
    },
    cle: ['usagerId', 'fournisseur', 'identifiant'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'connexions' },
    longueurs: { identifiant: IDENTIFIANT_MAX },
  },
  clubInvitations: {
    table: 'club_invitations',
    champs: {
      id: texte,
      clubId: texte,
      creeParId: texte,
      empreinte: texte,
      creeLe: horodatage,
      expireLe: horodatage,
      places: entier,
      utilisees: entier,
    },
    cle: ['id'],
    uniques: [{ nom: 'club_invitations_empreinte_key', champs: ['empreinte'] }],
    references: { clubId: cascade('clubs'), creeParId: cascade('usagers') },
    export: { section: 'vieDesClubs' },
    controles: [
      { nom: 'club_invitations_empreinte_check', respecte: (i) => estEmpreinteFichier(i.empreinte) },
      {
        nom: 'club_invitations_echeance_check',
        respecte: (i) => {
          const duree = Date.parse(i.expireLe) - Date.parse(i.creeLe);
          return duree > 0 && duree <= INVITATION_MAX_MS;
        },
      },
      {
        nom: 'club_invitations_places_check',
        respecte: (i) =>
          i.places >= 1 && i.places <= PLACES_INVITATION_MAX && i.utilisees >= 0 && i.utilisees <= i.places,
      },
    ],
  },
  clubExclusions: {
    table: 'club_exclusions',
    champs: { clubId: texte, usagerId: texte, excluLe: horodatage },
    cle: ['clubId', 'usagerId'],
    references: { clubId: cascade('clubs'), usagerId: cascade('usagers') },
    export: { section: 'vieDesClubs' },
  },
  clubPublications: {
    table: 'club_publications',
    champs: { id: texte, clubId: texte, auteurId: texte, texte, creeLe: horodatage, masque: booleen },
    cle: ['id'],
    references: { clubId: cascade('clubs'), auteurId: cascade('usagers') },
    export: { section: 'vieDesClubs' },
    longueurs: { texte: PUBLICATION_MAX },
    controles: [{ nom: 'club_publications_vide_check', respecte: (p) => p.texte.length > 0 }],
  },
  avis: {
    table: 'avis',
    champs: {
      id: texte,
      usagerId: texte,
      type: liste(TYPES_AVIS),
      clubId: texteOuNul,
      evenementId: texteOuNul,
      campagneId: texteOuNul,
      periodeId: texteOuNul,
      cle: texte,
      creeLe: horodatage,
      luLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [{ nom: 'avis_non_lu_idx', champs: ['usagerId', 'cle'], si: (a) => a.luLe === null }],
    references: {
      usagerId: cascade('usagers'),
      clubId: cascade('clubs'),
      evenementId: cascade('evenementsSportifs'),
      campagneId: cascade('campagnes'),
      periodeId: cascade('campagnePeriodes'),
    },
    export: { section: 'notifications' },
    longueurs: { cle: 200 },
    controles: [
      { nom: 'avis_sortie_check', respecte: (a) => a.type.startsWith('sortie-') === (a.evenementId !== null) },
      {
        nom: 'avis_sujet_check',
        respecte: (a) => {
          const duChallenge = a.type.startsWith('challenge-');
          return duChallenge === (a.campagneId !== null) && duChallenge === (a.clubId === null);
        },
      },
      { nom: 'avis_semaine_check', respecte: (a) => AVIS_DE_SEMAINE.includes(a.type) === (a.periodeId !== null) },
    ],
  },
  preferencesAvis: {
    table: 'preferences_avis',
    champs: {
      usagerId: texte,
      nouvellesSorties: booleen,
      changements: booleen,
      rappels: booleen,
      publications: booleen,
      challenges: booleen,
      rappelsChallenge: booleen,
      courriel: booleen,
      modifieLe: horodatage,
    },
    cle: ['usagerId'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'notifications' },
  },
  marques: {
    table: 'marques',
    champs: {
      id: texte,
      nom: texte,
      site: texteOuNul,
      presentationFr: texte,
      presentationEn: texte,
      statut: liste(STATUTS_MARQUE),
      demonstration: booleen,
      accordLe: dateOuNulle,
      accordReference: texteOuNul,
      termineeLe: horodatageOuNul,
      creeLe: horodatage,
      modifieLe: horodatage,
    },
    cle: ['id'],
    longueurs: {
      nom: NOM_MARQUE_MAX,
      presentationFr: TEXTE_PARTENAIRE_MAX,
      presentationEn: TEXTE_PARTENAIRE_MAX,
      accordReference: REFERENCE_MAX,
    },
    controles: [
      {
        nom: 'marques_site_check',
        respecte: (m) => m.site === null || (m.site.startsWith('https://') && m.site.length <= SITE_MARQUE_MAX),
      },
      {
        nom: 'marques_accord_check',
        respecte: (m) =>
          (m.statut === 'prospect') === (m.accordLe === null) && (m.accordLe === null) === (m.accordReference === null),
      },
      { nom: 'marques_fin_check', respecte: (m) => (m.statut === 'terminee') === (m.termineeLe !== null) },
    ],
  },
  marqueAcces: {
    table: 'marque_acces',
    champs: { marqueId: texte, usagerId: texte, ouvertLe: horodatage, ouvertParId: texteOuNul },
    cle: ['marqueId', 'usagerId'],
    references: { marqueId: cascade('marques'), usagerId: cascade('usagers'), ouvertParId: nul('usagers') },
    export: { section: 'partenaires' },
  },
  partenariats: {
    table: 'partenariats',
    champs: {
      id: texte,
      marqueId: texte,
      campagneId: texte,
      statut: liste(STATUTS_PARTENARIAT),
      texteFr: texte,
      texteEn: texte,
      brief: texte,
      approuveLe: horodatageOuNul,
      creeLe: horodatage,
      modifieLe: horodatage,
    },
    cle: ['id'],
    uniques: [{ nom: 'partenariats_marque_id_campagne_id_key', champs: ['marqueId', 'campagneId'] }],
    references: { marqueId: cascade('marques'), campagneId: cascade('campagnes') },
    longueurs: { texteFr: TEXTE_PARTENAIRE_MAX, texteEn: TEXTE_PARTENAIRE_MAX, brief: BRIEF_MAX },
    controles: [
      {
        nom: 'partenariats_approbation_check',
        respecte: (p) => (p.statut === 'approuve') === (p.approuveLe !== null),
      },
    ],
  },
  lots: {
    table: 'lots',
    champs: {
      id: texte,
      partenariatId: texte,
      semaine: entier,
      titreFr: texte,
      titreEn: texte,
      detailsFr: texte,
      detailsEn: texte,
      quantite: entier,
      valeurCents: entierOuNul,
      confirmeLe: horodatageOuNul,
      confirmePar: listeOuNulle(['marque', 'equipe']),
      creeLe: horodatage,
      modifieLe: horodatage,
    },
    cle: ['id'],
    references: { partenariatId: cascade('partenariats') },
    longueurs: {
      titreFr: TITRE_LOT_MAX,
      titreEn: TITRE_LOT_MAX,
      detailsFr: DETAILS_LOT_MAX,
      detailsEn: DETAILS_LOT_MAX,
    },
    controles: [
      { nom: 'lots_semaine_check', respecte: (l) => l.semaine >= 0 && l.semaine <= SEMAINES_MAX },
      { nom: 'lots_quantite_check', respecte: (l) => l.quantite >= 1 && l.quantite <= QUANTITE_LOT_MAX },
      {
        nom: 'lots_valeur_check',
        respecte: (l) => l.valeurCents === null || (l.valeurCents >= 1 && l.valeurCents <= VALEUR_LOT_MAX_CENTS),
      },
      { nom: 'lots_confirmation_check', respecte: (l) => (l.confirmeLe === null) === (l.confirmePar === null) },
    ],
  },
  avantages: {
    table: 'avantages',
    champs: {
      id: texte,
      partenariatId: texte,
      titreFr: texte,
      titreEn: texte,
      conditionsFr: texte,
      conditionsEn: texte,
      code: texte,
      acces: liste(ACCES_AVANTAGE),
      debut: date,
      fin: date,
      confirmeLe: horodatageOuNul,
      confirmePar: listeOuNulle(['marque', 'equipe']),
      utilisations: entierOuNul,
      utilisationsLe: horodatageOuNul,
      creeLe: horodatage,
      modifieLe: horodatage,
    },
    cle: ['id'],
    references: { partenariatId: cascade('partenariats') },
    longueurs: {
      titreFr: TITRE_LOT_MAX,
      titreEn: TITRE_LOT_MAX,
      conditionsFr: DETAILS_LOT_MAX,
      conditionsEn: DETAILS_LOT_MAX,
    },
    controles: [
      { nom: 'avantages_code_check', respecte: (a) => estCodePromotionnel(a.code) },
      { nom: 'avantages_dates_check', respecte: (a) => a.fin >= a.debut },
      { nom: 'avantages_confirmation_check', respecte: (a) => (a.confirmeLe === null) === (a.confirmePar === null) },
      {
        nom: 'avantages_utilisations_check',
        respecte: (a) =>
          (a.utilisations === null) === (a.utilisationsLe === null) &&
          (a.utilisations === null || (a.utilisations >= 0 && a.utilisations <= UTILISATIONS_MAX)),
      },
    ],
  },
  codesRemis: {
    table: 'codes_remis',
    champs: { avantageId: texte, usagerId: texte, remisLe: horodatage },
    cle: ['avantageId', 'usagerId'],
    references: { avantageId: cascade('avantages'), usagerId: cascade('usagers') },
    export: { section: 'partenaires' },
  },
  demandesPartenariat: {
    table: 'demandes_partenariat',
    champs: {
      id: texte,
      entreprise: texte,
      nom: texte,
      courriel: texte,
      message: texte,
      langue: liste(locales),
      accordVersion: texte,
      statut: liste(['nouvelle', 'traitee']),
      recueLe: horodatage,
      traiteeLe: horodatageOuNul,
    },
    cle: ['id'],
    longueurs: {
      entreprise: ENTREPRISE_MAX,
      nom: NOM_CONTACT_MAX,
      courriel: COURRIEL_MAX,
      message: MESSAGE_DEMANDE_MAX,
      accordVersion: 20,
    },
    controles: [
      {
        nom: 'demandes_partenariat_traitement_check',
        respecte: (x) => (x.statut === 'traitee') === (x.traiteeLe !== null),
      },
    ],
  },
  concours: {
    table: 'concours',
    champs: {
      campagneId: texte,
      regles: objet,
      ouvertLe: horodatageOuNul,
      modifieLe: horodatage,
    },
    cle: ['campagneId'],
    references: { campagneId: cascade('campagnes') },
  },
  concoursValidations: {
    table: 'concours_validations',
    champs: {
      campagneId: texte,
      type: liste(VALIDATIONS_CONCOURS),
      reference: texte,
      valideeLe: horodatage,
      noteeParId: texteOuNul,
    },
    cle: ['campagneId', 'type'],
    references: { campagneId: cascade('campagnes'), noteeParId: nul('usagers') },
    export: {
      absente: 'Une validation appartient au dossier du concours ; le lien vers qui l’a notée part avec son compte.',
    },
    longueurs: { reference: REFERENCE_MAX },
  },
  tirages: {
    table: 'tirages',
    champs: {
      id: texte,
      campagneId: texte,
      semaine: entier,
      nature: liste(NATURES_TIRAGE),
      graine: texte,
      candidats: entier,
      empreinte: texte,
      regles: objet,
      faitLe: horodatage,
      faitParId: texteOuNul,
    },
    cle: ['id'],
    uniques: [{ nom: 'tirages_reel_idx', champs: ['campagneId', 'semaine'], si: (t) => t.nature === 'reel' }],
    references: { campagneId: cascade('campagnes'), faitParId: nul('usagers') },
    export: {
      absente: 'Un tirage appartient au dossier du concours ; le lien vers qui l’a lancé part avec son compte.',
    },
    controles: [
      { nom: 'tirages_semaine_check', respecte: (t) => t.semaine >= 0 && t.semaine <= SEMAINES_MAX },
      {
        nom: 'tirages_preuve_check',
        respecte: (t) => estEmpreinteFichier(t.graine) && estEmpreinteFichier(t.empreinte) && t.candidats >= 0,
      },
    ],
  },
  gagnants: {
    table: 'gagnants',
    champs: {
      tirageId: texte,
      rang: entier,
      usagerId: texteOuNul,
      lotId: texte,
      statut: liste(STATUTS_GAGNANT),
      raison: listeOuNulle(RAISONS_ECART),
      repondreAvant: dateOuNulle,
      modifieLe: horodatage,
    },
    cle: ['tirageId', 'rang'],
    references: { tirageId: cascade('tirages'), usagerId: nul('usagers'), lotId: cascade('lots') },
    export: { section: 'partenaires' },
    controles: [
      { nom: 'gagnants_rang_check', respecte: (g) => g.rang >= 1 },
      { nom: 'gagnants_ecart_check', respecte: (g) => (g.statut === 'ecarte') === (g.raison !== null) },
    ],
  },
  labProfils: {
    table: 'lab_profils',
    champs: {
      usagerId: texte,
      version: entier,
      discipline: texteOuNul,
      objectif: texteOuNul,
      enregistreLe: horodatage,
    },
    cle: ['usagerId'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'performanceLab' },
    longueurs: { discipline: 40, objectif: 80 },
    controles: [{ nom: 'lab_profils_version_check', respecte: (p) => p.version >= 1 }],
  },
  labMesures: {
    table: 'lab_mesures',
    champs: {
      id: texte,
      usagerId: texte,
      type: texte,
      valeur: nombre,
      unite: texte,
      provenance: liste(['mesuree', 'declaree', 'estimee']),
      mesureLe: horodatage,
      corrigeeLe: horodatageOuNul,
      supprimeeLe: horodatageOuNul,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'performanceLab' },
    longueurs: { type: 40, unite: 16 },
    controles: [
      {
        nom: 'lab_mesures_correction_check',
        respecte: (m) => m.corrigeeLe === null || m.corrigeeLe >= m.mesureLe,
      },
    ],
  },
  labPrevus: {
    table: 'lab_prevus',
    champs: {
      id: texte,
      usagerId: texte,
      date: date,
      dureeS: entier,
      distanceM: nombreOuNul,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'performanceLab' },
    controles: [
      { nom: 'lab_prevus_duree_s_check', respecte: (p) => p.dureeS > 0 },
      { nom: 'lab_prevus_distance_m_check', respecte: (p) => p.distanceM === null || p.distanceM > 0 },
    ],
  },
  labCourses: {
    table: 'lab_courses',
    champs: {
      usagerId: texte,
      date: date,
      distanceM: nombre,
      objectifS: entierOuNul,
      resultatS: entierOuNul,
      passages: objetOuNul,
      affectationId: texteOuNul,
    },
    cle: ['usagerId'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'performanceLab' },
    controles: [
      { nom: 'lab_courses_distance_m_check', respecte: (c) => c.distanceM > 0 },
      { nom: 'lab_courses_objectif_s_check', respecte: (c) => c.objectifS === null || c.objectifS > 0 },
      { nom: 'lab_courses_resultat_s_check', respecte: (c) => c.resultatS === null || c.resultatS > 0 },
    ],
  },
  labTests: {
    table: 'lab_tests',
    champs: {
      id: texte,
      usagerId: texte,
      protocole: texte,
      contexte: texte,
      date: date,
      distanceM: nombre,
      dureeS: entier,
      valideHumain: booleen,
      saisiLe: horodatage,
      affectationId: texteOuNul,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'performanceLab' },
    longueurs: { protocole: PROTOCOLE_MAX, contexte: CONTEXTE_MAX },
    controles: [
      { nom: 'lab_tests_distance_m_check', respecte: (t) => t.distanceM > 0 },
      { nom: 'lab_tests_duree_s_check', respecte: (t) => t.dureeS > 0 },
    ],
  },
  labSelection: {
    table: 'lab_selection',
    champs: {
      usagerId: texte,
      sortieId: texte,
    },
    cle: ['usagerId', 'sortieId'],
    references: { usagerId: cascade('usagers'), sortieId: cascade('sorties') },
    export: { section: 'performanceLab' },
  },
  labAvis: {
    table: 'lab_avis',
    champs: {
      id: texte,
      athleteId: texte,
      coachId: texte,
      texte: texte,
      date: date,
      statut: liste(STATUTS_AVIS_LAB),
      creeLe: horodatage,
      publieLe: horodatageOuNul,
      affectationId: texteOuNul,
    },
    cle: ['id'],
    references: { athleteId: cascade('usagers'), coachId: cascade('usagers') },
    export: { section: 'performanceLab' },
    longueurs: { texte: AVIS_MAX },
    controles: [
      { nom: 'lab_avis_publication_check', respecte: (a) => (a.statut === 'publie') === (a.publieLe !== null) },
      {
        nom: 'lab_avis_texte_check',
        respecte: (a) => [...a.texte].length >= 1 && [...a.texte].length <= AVIS_MAX,
      },
    ],
  },
  labConditions: {
    table: 'lab_conditions',
    champs: {
      sortieId: texte,
      usagerId: texte,
      temperatureC: entierOuNul,
      vent: listeOuNulle(VENTS),
      modifieLe: horodatage,
    },
    cle: ['sortieId'],
    references: { sortieId: cascade('sorties'), usagerId: cascade('usagers') },
    export: { section: 'performanceLab' },
    controles: [
      {
        nom: 'lab_conditions_temperature_c_check',
        respecte: ({ temperatureC: t }) => t === null || (t >= TEMPERATURE_MIN && t <= TEMPERATURE_MAX),
      },
      { nom: 'lab_conditions_presence_check', respecte: (c) => c.temperatureC !== null || c.vent !== null },
    ],
  },
  labComparaisons: {
    table: 'lab_comparaisons',
    champs: {
      id: texte,
      usagerId: texte,
      sortieAId: texte,
      sortieBId: texte,
      note: texte,
      creeLe: horodatage,
    },
    cle: ['id'],
    uniques: [{ nom: 'lab_comparaisons_paire_key', champs: ['sortieAId', 'sortieBId'] }],
    references: { usagerId: cascade('usagers'), sortieAId: cascade('sorties'), sortieBId: cascade('sorties') },
    export: { section: 'performanceLab' },
    longueurs: { note: NOTE_COMPARAISON_MAX },
    controles: [{ nom: 'lab_comparaisons_paire_check', respecte: (c) => c.sortieAId < c.sortieBId }],
  },
  labRapports: {
    table: 'lab_rapports',
    champs: {
      id: texte,
      usagerId: texte,
      titre: texte,
      note: texte,
      debut: date,
      fin: date,
      contenu: objet,
      creeLe: horodatage,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'performanceLab' },
    longueurs: { titre: TITRE_RAPPORT_MAX, note: NOTE_RAPPORT_MAX },
    controles: [{ nom: 'lab_rapports_periode_check', respecte: (r) => r.fin >= r.debut }],
  },
  labRapportsPartages: {
    table: 'lab_rapports_partages',
    champs: {
      id: texte,
      usagerId: texte,
      rapportId: texte,
      affectationId: texte,
      accordeLe: horodatage,
      retireLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [{ nom: 'lab_rapports_partages_en_cours_key', champs: ['rapportId'], si: (p) => p.retireLe === null }],
    references: { usagerId: cascade('usagers'), rapportId: cascade('labRapports') },
    export: { section: 'performanceLab' },
  },
  coachEchanges: {
    table: 'coach_echanges',
    champs: {
      id: texte,
      usagerId: texte,
      question: texte,
      reponse: texte,
      intention: texte,
      creeLe: horodatage,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'coachIa' },
    longueurs: { question: 400, reponse: 2000, intention: 40 },
    controles: [
      {
        nom: 'coach_echanges_question_check',
        respecte: (e) => [...e.question].length >= 1 && [...e.question].length <= 400,
      },
      {
        nom: 'coach_echanges_reponse_check',
        respecte: (e) => [...e.reponse].length >= 1 && [...e.reponse].length <= 2000,
      },
    ],
  },
  partagesSuivi: {
    table: 'partages_suivi',
    champs: {
      id: texte,
      usagerId: texte,
      affectationId: texte,
      categorie: liste(CATEGORIES_PARTAGE),
      accordeLe: horodatage,
      retireLe: horodatageOuNul,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'partagesAuCoach' },
  },
  chaussures: {
    table: 'chaussures',
    champs: {
      id: texte,
      usagerId: texte,
      nom: texte,
      distanceInitialeM: entier,
      ajouteeLe: horodatage,
      rangeeLe: horodatageOuNul,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'equipement' },
    longueurs: { nom: NOM_CHAUSSURE_MAX },
    controles: [{ nom: 'chaussures_distance_initiale_m_check', respecte: (c) => c.distanceInitialeM >= 0 }],
  },
  sortiesChaussures: {
    table: 'sorties_chaussures',
    champs: { sortieId: texte, usagerId: texte, chaussureId: texte },
    cle: ['sortieId'],
    references: { sortieId: cascade('sorties'), usagerId: cascade('usagers'), chaussureId: cascade('chaussures') },
    export: { section: 'equipement' },
  },
  revocations: {
    table: 'revocations',
    champs: {
      id: texte,
      numero: entier,
      type: liste(TYPES_REVOCATION),
      compte: texte,
      objet: texte,
      le: horodatage,
      precedente: texte,
      empreinte: texte,
      finLot: entier,
      temoinLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [{ nom: 'revocations_numero_key', champs: ['numero'] }],
    controles: [
      { nom: 'revocations_numero_check', respecte: (r) => r.numero >= 1 },
      { nom: 'revocations_fin_lot_check', respecte: (r) => r.finLot >= r.numero },
    ],
  },
  objectifsCourse: {
    table: 'objectifs_course',
    champs: {
      id: texte,
      usagerId: texte,
      nature: liste(NATURES_OBJECTIF),
      titre: texte,
      date,
      fuseau: texte,
      distanceM: nombreOuNul,
      priorite: liste(PRIORITES_OBJECTIF),
      objectifS: entierOuNul,
      terrain: listeOuNulle(TERRAINS_SORTIE),
      note: texte,
      etat: liste(ETATS_OBJECTIF),
      resultatS: entierOuNul,
      sortieId: texteOuNul,
      creeLe: horodatage,
      modifieLe: horodatage,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers'), sortieId: nul('sorties') },
    export: { section: 'objectifs' },
    longueurs: { titre: TITRE_OBJECTIF_MAX, fuseau: 64, note: NOTE_OBJECTIF_MAX },
    controles: [
      { nom: 'objectifs_course_distance_m_check', respecte: (o) => o.distanceM === null || o.distanceM > 0 },
      { nom: 'objectifs_course_objectif_s_check', respecte: (o) => o.objectifS === null || o.objectifS > 0 },
      { nom: 'objectifs_course_resultat_s_check', respecte: (o) => o.resultatS === null || o.resultatS > 0 },
      {
        nom: 'objectifs_course_sujet_check',
        respecte: (o) => (o.nature === 'course' ? o.distanceM !== null : o.titre !== ''),
      },
      {
        nom: 'objectifs_course_conclusion_check',
        respecte: (o) => o.etat === 'couru' || (o.resultatS === null && o.sortieId === null),
      },
    ],
  },
  stages: {
    table: 'stages',
    champs: {
      id: texte,
      slug: texte,
      statut: liste(STATUTS_STAGE),
      ...chacun(TEXTES_STAGE, () => texte),
      debut: date,
      fin: date,
      fuseau: texte,
      niveau: liste(NIVEAUX_STAGE),
      places: entierOuNul,
      demandesMax: entierOuNul,
      contact: texte,
      version: entier,
      reluLe: horodatageOuNul,
      reluParId: texteOuNul,
      creeParId: texteOuNul,
      creeLe: horodatage,
      modifieLe: horodatage,
      publieLe: horodatageOuNul,
      fermeLe: horodatageOuNul,
      motifFermeture: listeOuNulle(MOTIFS_FERMETURE),
      archiveLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [{ nom: 'stages_slug_key', champs: ['slug'] }],
    references: { reluParId: nul('usagers'), creeParId: nul('usagers') },
    export: {
      absente: 'Un stage appartient au site ; le lien vers la personne qui l’a écrit ou relu part avec son compte.',
    },
    longueurs: { ...chacun<TexteStage, number>(TEXTES_STAGE, longueurStage), fuseau: 64 },
    controles: [
      { nom: 'stages_slug_check', respecte: (s) => estSlug(s.slug) },
      {
        nom: 'stages_dates_check',
        respecte: (s) => s.fin >= s.debut && s.fin <= ajouterJoursIso(s.debut, DUREE_STAGE_MAX_JOURS - 1),
      },
      { nom: 'stages_places_check', respecte: (s) => entre(s.places, PLACES_STAGE_MAX) },
      { nom: 'stages_demandes_max_check', respecte: (s) => entre(s.demandesMax, DEMANDES_STAGE_MAX) },
      { nom: 'stages_contact_check', respecte: (s) => s.contact === '' || courrielValide(s.contact) },
      { nom: 'stages_version_check', respecte: (s) => s.version >= 1 },
      { nom: 'stages_relecture_check', respecte: (s) => s.reluLe !== null || s.reluParId === null },
      { nom: 'stages_publication_check', respecte: (s) => (s.statut === 'brouillon') === (s.publieLe === null) },
      {
        nom: 'stages_fermeture_check',
        respecte: (s) =>
          (s.fermeLe === null) === (s.motifFermeture === null) &&
          (s.statut === 'archive' || (s.statut === 'ferme') === (s.fermeLe !== null)),
      },
      { nom: 'stages_archivage_check', respecte: (s) => (s.statut === 'archive') === (s.archiveLe !== null) },
    ],
  },
  stageJours: {
    table: 'stage_jours',
    champs: { stageId: texte, numero: entier, ...chacun(TEXTES_JOUR, () => texte) },
    cle: ['stageId', 'numero'],
    references: { stageId: cascade('stages') },
    longueurs: chacun<TexteJour, number>(TEXTES_JOUR, longueurJour),
    controles: [
      {
        nom: 'stage_jours_numero_check',
        respecte: (j) => j.numero >= 1 && j.numero <= DUREE_STAGE_MAX_JOURS,
      },
    ],
  },
  stageInterets: {
    table: 'stage_interets',
    champs: {
      stageId: texte,
      usagerId: texte,
      creeLe: horodatage,
      langue: liste(locales),
      accordVersion: texte,
      versionLue: entier,
      contacteLe: horodatageOuNul,
      suspendueLe: horodatageOuNul,
    },
    cle: ['stageId', 'usagerId'],
    references: { stageId: cascade('stages'), usagerId: cascade('usagers') },
    export: { section: 'stages' },
    longueurs: { accordVersion: 20 },
    controles: [
      { nom: 'stage_interets_version_lue_check', respecte: (i) => i.versionLue >= 1 },
      { nom: 'stage_interets_contact_check', respecte: (i) => i.contacteLe === null || i.contacteLe >= i.creeLe },
    ],
  },
  academieEssais: {
    table: 'academie_essais',
    champs: {
      usagerId: texte,
      moduleId: texte,
      numero: entier,
      version: texte,
      reponses: objet,
      commenceLe: horodatage,
      corrigeLe: horodatageOuNul,
      correctes: entierOuNul,
      total: entierOuNul,
    },
    cle: ['usagerId', 'moduleId', 'numero'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'academieQuiz' },
    longueurs: { moduleId: 64, version: 20 },
    controles: [
      { nom: 'academie_essais_numero_check', respecte: (e) => e.numero >= 1 && e.numero <= ESSAIS_QUIZ_MAX },
      {
        nom: 'academie_essais_correction_check',
        respecte: ({ commenceLe, corrigeLe, correctes, total }) =>
          corrigeLe === null || correctes === null || total === null
            ? [corrigeLe, correctes, total].every((valeur) => valeur === null)
            : corrigeLe >= commenceLe && total >= 1 && correctes >= 0 && correctes <= total,
      },
    ],
  },
  organisations: {
    table: 'organisations',
    champs: { id: texte, nom: texte, creeLe: horodatage, fermeeLe: horodatageOuNul },
    cle: ['id'],
    longueurs: { nom: NOM_ORGANISATION_MAX },
    controles: [{ nom: 'organisations_nom_court_check', respecte: (o) => [...o.nom].length >= NOM_ORGANISATION_MIN }],
  },
  organisationMembres: {
    table: 'organisation_membres',
    champs: {
      organisationId: texte,
      usagerId: texte,
      role: liste(ROLES_ORGANISATION),
      rejointLe: horodatage,
      suspenduLe: horodatageOuNul,
    },
    cle: ['organisationId', 'usagerId'],
    references: { organisationId: cascade('organisations'), usagerId: cascade('usagers') },
    export: { section: 'organisations' },
  },
  organisationInvitations: {
    table: 'organisation_invitations',
    champs: {
      organisationId: texte,
      usagerId: texte,
      role: liste(ROLES_ORGANISATION),
      creeLe: horodatage,
      expireLe: horodatage,
    },
    cle: ['organisationId', 'usagerId'],
    references: { organisationId: cascade('organisations'), usagerId: cascade('usagers') },
    export: { section: 'organisations' },
    controles: [
      {
        nom: 'organisation_invitations_echeance_check',
        respecte: (i) => i.expireLe >= i.creeLe && i.expireLe <= finInvitation(new Date(i.creeLe)),
      },
    ],
  },
  organisationGestes: {
    table: 'organisation_gestes',
    champs: {
      id: texte,
      organisationId: texte,
      geste: liste(GESTES_ORGANISATION),
      acteurId: texteOuNul,
      cibleId: texteOuNul,
      role: listeOuNulle(ROLES_ORGANISATION),
      creeLe: horodatage,
    },
    cle: ['id'],
    references: { organisationId: cascade('organisations'), acteurId: nul('usagers'), cibleId: nul('usagers') },
    export: { section: 'organisations' },
  },
  ajustementsAllure: {
    table: 'ajustements_allure',
    champs: {
      id: texte,
      usagerId: texte,
      planId: texte,
      affectationId: texte,
      coachId: texteOuNul,
      statut: liste(STATUTS_AJUSTEMENT),
      deltaSecKm: nombre,
      raison: texteOuNul,
      versionAvant: entier,
      versionApres: entierOuNul,
      seances: objet,
      proposeeLe: horodatage,
      decideeLe: horodatageOuNul,
      annuleeLe: horodatageOuNul,
      versionRetour: entierOuNul,
    },
    cle: ['id'],
    uniques: [{ nom: 'ajustements_allure_en_attente_key', champs: ['planId'], si: (a) => a.statut === 'proposee' }],
    references: { usagerId: cascade('usagers'), planId: cascade('plans'), coachId: nul('usagers') },
    export: { section: 'plansEnregistres' },
    longueurs: { raison: RAISON_ECART_MAX },
    controles: [
      {
        nom: 'ajustements_allure_delta_sec_km_check',
        respecte: (a) => a.deltaSecKm !== 0 && Math.abs(a.deltaSecKm) <= ECART_ALLURE_MAX,
      },
      { nom: 'ajustements_allure_raison_check', respecte: (a) => a.raison !== '' },
      { nom: 'ajustements_allure_auteur_check', respecte: (a) => a.raison !== null || a.coachId === null },
      {
        nom: 'ajustements_allure_versions_check',
        respecte: (a) =>
          a.versionAvant > 0 &&
          (a.versionApres === null || a.versionApres > a.versionAvant) &&
          (a.versionApres === null || a.versionRetour === null || a.versionRetour > a.versionApres),
      },
      {
        nom: 'ajustements_allure_decision_check',
        respecte: (a) =>
          (a.statut === 'proposee') === (a.decideeLe === null) &&
          (a.statut === 'acceptee') === (a.versionApres !== null),
      },
      {
        nom: 'ajustements_allure_retour_check',
        respecte: (a) =>
          (a.annuleeLe === null) === (a.versionRetour === null) && (a.annuleeLe === null || a.statut === 'acceptee'),
      },
    ],
  },
  referencesAllure: {
    table: 'references_allure',
    champs: {
      id: texte,
      usagerId: texte,
      version: entier,
      statut: liste(STATUTS_REFERENCE),
      origine: liste(ORIGINES_REFERENCE),
      distanceM: nombre,
      dureeS: nombre,
      realiseeLe: date,
      sortieId: texteOuNul,
      affectationId: texteOuNul,
      coachId: texteOuNul,
      creeLe: horodatage,
      decideeLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [
      { nom: 'references_allure_version_key', champs: ['usagerId', 'version'] },
      { nom: 'references_allure_en_vigueur_key', champs: ['usagerId'], si: (r) => r.statut === 'en-vigueur' },
      { nom: 'references_allure_a_valider_key', champs: ['usagerId'], si: (r) => r.statut === 'a-valider' },
    ],
    references: { usagerId: cascade('usagers'), sortieId: nul('sorties'), coachId: nul('usagers') },
    export: { section: 'referencesAllure' },
    controles: [
      { nom: 'references_allure_version_check', respecte: (r) => r.version > 0 },
      { nom: 'references_allure_distance_m_check', respecte: (r) => r.distanceM >= 1000 },
      { nom: 'references_allure_duree_s_check', respecte: (r) => r.dureeS > 0 },
      {
        nom: 'references_allure_decision_check',
        respecte: (r) => (r.statut === 'a-valider') === (r.decideeLe === null),
      },
    ],
  },
  strategiesCourse: {
    table: 'strategies_course',
    champs: {
      id: texte,
      usagerId: texte,
      objectifId: texte,
      nom: texte,
      distanceM: nombre,
      tempsS: entier,
      terrain: liste(TERRAINS_STRATEGIE),
      troncons: objet,
      ravitaillements: objet,
      creeLe: horodatage,
      modifieLe: horodatage,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers'), objectifId: cascade('objectifsCourse') },
    export: { section: 'strategiesCourse' },
    controles: [
      {
        nom: 'strategies_course_nom_check',
        respecte: (s) => s.nom !== '' && [...s.nom].length <= NOM_STRATEGIE_MAX,
      },
      { nom: 'strategies_course_distance_m_check', respecte: (s) => s.distanceM > 0 },
      { nom: 'strategies_course_temps_s_check', respecte: (s) => s.tempsS > 0 },
    ],
  },
  repetitionsCourse: {
    table: 'repetitions_course',
    champs: {
      id: texte,
      usagerId: texte,
      objectifId: texte,
      sortieId: texte,
      essais: objet,
      ravitaillement: texte,
      bilan: texte,
      creeLe: horodatage,
      modifieLe: horodatage,
    },
    cle: ['id'],
    uniques: [{ nom: 'repetitions_course_sortie_key', champs: ['objectifId', 'sortieId'] }],
    references: { usagerId: cascade('usagers'), objectifId: cascade('objectifsCourse'), sortieId: cascade('sorties') },
    export: { section: 'repetitionsCourse' },
    controles: [
      {
        nom: 'repetitions_course_ravitaillement_check',
        respecte: (r) => [...r.ravitaillement].length <= REPETITION_TEXTE_MAX,
      },
      { nom: 'repetitions_course_bilan_check', respecte: (r) => [...r.bilan].length <= REPETITION_TEXTE_MAX },
    ],
  },
  facturesAbonnement: {
    table: 'factures_abonnement',
    champs: {
      id: texte,
      usagerId: texte,
      forfait: liste(CODES_OFFRE),
      statut: liste(STATUTS_FACTURE),
      htCents: entier,
      tpsCents: entier,
      tvqCents: entier,
      ttcCents: entier,
      devise: liste(['CAD'] as const),
      periodeDebut: horodatageOuNul,
      periodeFin: horodatageOuNul,
      stripeInvoiceId: texteOuNul,
      creeLe: horodatage,
    },
    cle: ['id'],
    uniques: [
      { nom: 'factures_abonnement_stripe_key', champs: ['stripeInvoiceId'], si: (f) => f.stripeInvoiceId !== null },
    ],
    references: { usagerId: cascade('usagers') },
    export: { section: 'facturesAbonnement' },
    controles: [
      { nom: 'factures_abonnement_ht_cents_check', respecte: (f) => f.htCents >= 0 },
      { nom: 'factures_abonnement_tps_cents_check', respecte: (f) => f.tpsCents >= 0 },
      { nom: 'factures_abonnement_tvq_cents_check', respecte: (f) => f.tvqCents >= 0 },
      { nom: 'factures_abonnement_ttc_cents_check', respecte: (f) => f.ttcCents >= 0 },
      {
        nom: 'factures_abonnement_ttc_egal_check',
        respecte: (f) => f.ttcCents === f.htCents + f.tpsCents + f.tvqCents,
      },
    ],
  },
  remboursementsAbonnement: {
    table: 'remboursements_abonnement',
    champs: {
      id: texte,
      usagerId: texte,
      factureId: texte,
      montantCents: entier,
      motif: texte,
      stripeRefundId: texteOuNul,
      creeLe: horodatage,
    },
    cle: ['id'],
    uniques: [
      { nom: 'remboursements_abonnement_stripe_key', champs: ['stripeRefundId'], si: (r) => r.stripeRefundId !== null },
    ],
    references: { usagerId: cascade('usagers'), factureId: cascade('facturesAbonnement') },
    export: { section: 'remboursementsAbonnement' },
    longueurs: { motif: 200 },
    controles: [{ nom: 'remboursements_abonnement_montant_cents_check', respecte: (r) => r.montantCents > 0 }],
  },
  relancesPaiement: {
    table: 'relances_paiement',
    champs: {
      id: texte,
      usagerId: texte,
      factureId: texteOuNul,
      rang: entier,
      statut: liste(['envoyee', 'epuisee'] as const),
      creeLe: horodatage,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers'), factureId: nul('facturesAbonnement') },
    export: { section: 'relancesPaiement' },
    controles: [{ nom: 'relances_paiement_rang_check', respecte: (r) => r.rang >= 1 && r.rang <= 3 }],
  },
};

export const NOMS_DECRITS = Object.keys(TABLES_DECRITES) as NomDecrit[];

/** Nom SQL d'un champ : une majuscule devient « _ » et sa minuscule. */
export function colonneDe(champ: string): string {
  return champ.replace(/[A-Z]/g, (lettre) => `_${lettre.toLowerCase()}`);
}

/** Critères d'un filtre : égalité, une valeur parmi plusieurs, vide (null), ou des bornes comprises. */
export type Filtre<T> = {
  [C in keyof T]?: T[C] | readonly NonNullable<T[C]>[] | { min?: NonNullable<T[C]>; max?: NonNullable<T[C]> };
};

export interface OptionsListe {
  /** Verrouille les lignes lues jusqu'à la fin de la transaction (PostgreSQL). */
  verrouiller?: boolean;
  limite?: number;
  /** De la dernière écrite à la première. */
  recentes?: boolean;
}

/** Dépôt d'une table décrite. Une ligne se lit et s'écrit entière ; les listes suivent l'ordre d'écriture. */
export interface DepotTable<T> {
  /** Lève ErreurConflit si la clé, ou une valeur unique, est déjà prise. */
  inserer(ligne: T): Promise<void>;
  /** Écrit la ligne, sauf si une contrainte d'unicité s'y oppose : faux alors, sans rien écrire. */
  insererSiNouveau(ligne: T): Promise<boolean>;
  /** Écrit la ligne, ou remplace celle de même clé. */
  enregistrer(ligne: T): Promise<void>;
  /** Première ligne qui remplit le filtre, ou null. */
  trouver(filtre: Filtre<T>, options?: Pick<OptionsListe, 'verrouiller'>): Promise<T | null>;
  liste(filtre?: Filtre<T>, options?: OptionsListe): Promise<T[]>;
  /** Change ces champs sur les lignes du filtre ; renvoie leur nombre. */
  modifier(filtre: Filtre<T>, champs: Partial<T>): Promise<number>;
  /** Retire les lignes du filtre, et ce qui les désigne ; renvoie leur nombre. */
  supprimer(filtre: Filtre<T>): Promise<number>;
  compter(filtre?: Filtre<T>): Promise<number>;
  sommer(champ: keyof T & string, filtre?: Filtre<T>): Promise<number>;
  /** Nombre de lignes et somme d'un champ par valeur d'un autre, dans l'ordre de ces valeurs. */
  grouper(
    par: keyof T & string,
    champ: keyof T & string,
    filtre?: Filtre<T>,
  ): Promise<{ cle: string; lignes: number; somme: number }[]>;
}

export type DepotsDecrits = { [K in NomDecrit]: DepotTable<LignesDecrites[K]> };

/** Description sans le détail de ses types, pour les adaptateurs et l'outil de migration. */
export type DescriptionLibre = DescriptionTable<Record<string, unknown>>;

export function descriptionDe(nom: NomDecrit): DescriptionLibre {
  return TABLES_DECRITES[nom] as unknown as DescriptionLibre;
}

/**
 * Nom de la première règle qu'une ligne enfreint (longueur, nombre entier, cohérence), ou null. La base applique les
 * mêmes par ses contraintes ; le fichier JSON et l'analyse avant import les appliquent ici.
 */
export function regleEnfreinte(description: DescriptionLibre, ligne: Record<string, unknown>): string | null {
  const { table, champs, longueurs = {}, controles = [] } = description;
  for (const [champ, nature] of Object.entries(champs)) {
    if (nature.type !== 'nombre' || !nature.entier) continue;
    if (typeof ligne[champ] === 'number' && !Number.isInteger(ligne[champ])) return `${table}.${colonneDe(champ)}`;
  }
  for (const [champ, max] of Object.entries(longueurs)) {
    const valeur = ligne[champ];
    if (typeof valeur === 'string' && [...valeur].length > (max ?? 0)) return `${table}_${colonneDe(champ)}_check`;
  }
  return controles.find((controle) => !controle.respecte(ligne))?.nom ?? null;
}

/** Un filtre vide sur une modification ou une suppression toucherait toute la table : c'est toujours un oubli. */
export function exigerFiltre(filtre: object, geste: string): void {
  if (Object.values(filtre).every((critere) => critere === undefined)) {
    throw new Error(`Filtre vide : « ${geste} » toucherait toutes les lignes.`);
  }
}
