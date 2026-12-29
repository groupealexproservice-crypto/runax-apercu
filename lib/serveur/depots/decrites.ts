/**
 * Registre des tables décrites. Une seule description par table (colonnes, clé, contraintes d'unicité, références) sert à
 * l'adaptateur JSON (./decrites-json.ts), à l'adaptateur PostgreSQL (./decrites-postgres.ts), à la lecture complète, à
 * l'outil de migration des données et aux tests, qui la comparent au schéma réel de la base. Le nom d'une colonne se tire
 * de celui du champ : « campagneId » -> « campagne_id ». Pour ajouter une table : sa ligne (../modele-decrit.ts), sa
 * migration SQL, sa description ici, un exemple fictif (scripts/donnees-fictives.ts).
 */
import { BUTS_ACCES, ROLES_ACCES, RUBRIQUES_LAB } from '@/lib/domain/acces-lab';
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
import { TEMPERATURE_MAX, TEMPERATURE_MIN, VENTS } from '@/lib/domain/comparateur';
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
import { INDICATEURS, NATURES_MESURE, SOURCES_MESURE } from '@/lib/domain/mesures';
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
import {
  CODES_PROTOCOLE,
  NOM_APPROBATION_MAX,
  PROTOCOLES_DU_SITE,
  QUALITE_APPROBATION_MAX,
  REFERENCE_APPROBATION_MAX,
} from '@/lib/domain/protocoles';
import {
  ORIGINES_REFERENCE,
  STATUTS_EN_ATTENTE,
  STATUTS_REFERENCE,
  type StatutReference,
} from '@/lib/domain/references-allure';
import { AVIS_REVUE } from '@/lib/domain/revues';
import { locales } from '@/lib/i18n/locales';
import { estJeton } from '../coffre';
import type { LignesDecrites, NomDecrit } from '../modele-decrit';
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
  objet,
  objetOuNul,
  texte,
  texteOuNul,
  type Nature,
} from './natures';

const enAttente = (statut: StatutReference) => (STATUTS_EN_ATTENTE as readonly string[]).includes(statut);

/** Ce qu'une ligne peut désigner : un compte, une sortie, un club, un événement, ou une autre table décrite. */
export type Cible = 'usagers' | 'sorties' | 'clubs' | 'evenementsSportifs' | NomDecrit;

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
  approbationsProtocoles: {
    table: 'approbations_protocoles',
    champs: {
      id: texte,
      protocole: liste(PROTOCOLES_DU_SITE),
      version: entier,
      nom: texte,
      qualite: texte,
      reference: texte,
      approuveLe: date,
      consigneParId: texteOuNul,
      creeLe: horodatage,
      retireeLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [
      {
        nom: 'approbations_protocoles_en_vigueur_idx',
        champs: ['protocole', 'version'],
        si: (a) => a.retireeLe === null,
      },
    ],
    references: { consigneParId: nul('usagers') },
    longueurs: { nom: NOM_APPROBATION_MAX, qualite: QUALITE_APPROBATION_MAX, reference: REFERENCE_APPROBATION_MAX },
    controles: [
      { nom: 'approbations_protocoles_version_check', respecte: (a) => a.version >= 1 },
      {
        nom: 'approbations_protocoles_vide_check',
        respecte: (a) => a.nom !== '' && a.qualite !== '' && a.reference !== '',
      },
    ],
    export: { absente: 'une décision de l’équipe sur un protocole, sans donnée du compte' },
  },
  testsSportifs: {
    table: 'tests_sportifs',
    champs: {
      id: texte,
      usagerId: texte,
      protocole: liste(CODES_PROTOCOLE),
      version: entier,
      statut: liste(['prevu', 'fait']),
      jour: date,
      contenu: texteOuNul,
      creeLe: horodatage,
      modifieLe: horodatage,
    },
    cle: ['id'],
    uniques: [{ nom: 'tests_sportifs_jour_key', champs: ['usagerId', 'protocole', 'jour'] }],
    references: { usagerId: cascade('usagers') },
    export: { section: 'performanceLab' },
    controles: [
      { nom: 'tests_sportifs_version_check', respecte: (t) => t.version >= 1 },
      {
        nom: 'tests_sportifs_statut_contenu_check',
        respecte: (t) => (t.statut === 'fait') === (t.contenu !== null),
      },
      { nom: 'tests_sportifs_chiffre_check', respecte: (t) => t.contenu === null || estJeton(t.contenu, 8000) },
    ],
  },
  mesures: {
    table: 'mesures',
    champs: {
      id: texte,
      usagerId: texte,
      indicateur: liste(INDICATEURS),
      nature: liste(NATURES_MESURE),
      source: liste(SOURCES_MESURE),
      mesureLe: date,
      contenu: texte,
      remplaceId: texteOuNul,
      retireeLe: horodatageOuNul,
      motifRetrait: listeOuNulle(['corrigee', 'erreur']),
      creeLe: horodatage,
      testId: texteOuNul,
    },
    cle: ['id'],
    uniques: [
      {
        nom: 'mesures_en_vigueur_idx',
        champs: ['usagerId', 'indicateur', 'mesureLe', 'source'],
        si: (m) => m.retireeLe === null,
      },
    ],
    references: { usagerId: cascade('usagers'), remplaceId: nul('mesures'), testId: cascade('testsSportifs') },
    export: { section: 'performanceLab' },
    controles: [
      { nom: 'mesures_chiffre_check', respecte: (m) => estJeton(m.contenu, 4000) },
      { nom: 'mesures_retrait_check', respecte: (m) => (m.retireeLe === null) === (m.motifRetrait === null) },
      {
        nom: 'mesures_test_check',
        respecte: (m) => (m.testId === null ? m.source !== 'test' : m.source === 'test' || m.source === 'laboratoire'),
      },
    ],
  },
  conditionsSorties: {
    table: 'conditions_sorties',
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
        nom: 'conditions_sorties_temperature_check',
        respecte: (c) =>
          c.temperatureC === null || (c.temperatureC >= TEMPERATURE_MIN && c.temperatureC <= TEMPERATURE_MAX),
      },
      { nom: 'conditions_sorties_vide_check', respecte: (c) => c.temperatureC !== null || c.vent !== null },
    ],
  },
  comparaisons: {
    table: 'comparaisons',
    champs: { id: texte, usagerId: texte, sortieAId: texte, sortieBId: texte, note: texte, creeLe: horodatage },
    cle: ['id'],
    uniques: [{ nom: 'comparaisons_sorties_key', champs: ['sortieAId', 'sortieBId'] }],
    references: { usagerId: cascade('usagers'), sortieAId: cascade('sorties'), sortieBId: cascade('sorties') },
    export: { section: 'performanceLab' },
    controles: [
      { nom: 'comparaisons_ordre_check', respecte: (c) => c.sortieAId < c.sortieBId },
      { nom: 'comparaisons_chiffre_check', respecte: (c) => estJeton(c.note, 4000) },
    ],
  },
  rapports: {
    table: 'rapports',
    champs: {
      id: texte,
      usagerId: texte,
      debut: date,
      fin: date,
      sante: booleen,
      contenu: texte,
      creeLe: horodatage,
    },
    cle: ['id'],
    references: { usagerId: cascade('usagers') },
    export: { section: 'performanceLab' },
    controles: [
      { nom: 'rapports_dates_check', respecte: (r) => r.fin >= r.debut },
      { nom: 'rapports_chiffre_check', respecte: (r) => estJeton(r.contenu, 60_000) },
    ],
  },
  accesLab: {
    table: 'acces_lab',
    champs: {
      id: texte,
      athleteId: texte,
      beneficiaireId: texte,
      role: liste(ROLES_ACCES),
      profil: booleen,
      mesures: booleen,
      tests: booleen,
      comparaisons: booleen,
      rapports: booleen,
      but: liste(BUTS_ACCES),
      jusquau: date,
      ouvertLe: horodatage,
      derniereLecture: horodatageOuNul,
      fermeLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [
      { nom: 'acces_lab_ouvert_idx', champs: ['athleteId', 'beneficiaireId'], si: (a) => a.fermeLe === null },
    ],
    references: { athleteId: cascade('usagers'), beneficiaireId: cascade('usagers') },
    export: { section: 'performanceLab' },
    controles: [
      { nom: 'acces_lab_personnes_check', respecte: (a) => a.athleteId !== a.beneficiaireId },
      { nom: 'acces_lab_rubriques_check', respecte: (a) => RUBRIQUES_LAB.some((rubrique) => a[rubrique]) },
    ],
  },
  revues: {
    table: 'revues',
    champs: {
      id: texte,
      athleteId: texte,
      auteurId: texte,
      testId: texteOuNul,
      comparaisonId: texteOuNul,
      rapportId: texteOuNul,
      avis: liste(AVIS_REVUE),
      commentaire: texte,
      creeLe: horodatage,
      modifieLe: horodatage,
    },
    cle: ['id'],
    uniques: [
      { nom: 'revues_test_idx', champs: ['testId', 'auteurId'], si: (r) => r.testId !== null },
      { nom: 'revues_comparaison_idx', champs: ['comparaisonId', 'auteurId'], si: (r) => r.comparaisonId !== null },
      { nom: 'revues_rapport_idx', champs: ['rapportId', 'auteurId'], si: (r) => r.rapportId !== null },
    ],
    references: {
      athleteId: cascade('usagers'),
      auteurId: cascade('usagers'),
      testId: cascade('testsSportifs'),
      comparaisonId: cascade('comparaisons'),
      rapportId: cascade('rapports'),
    },
    export: { section: 'performanceLab' },
    controles: [
      { nom: 'revues_personnes_check', respecte: (r) => r.athleteId !== r.auteurId },
      {
        nom: 'revues_objet_check',
        respecte: (r) => [r.testId, r.comparaisonId, r.rapportId].filter((id) => id !== null).length === 1,
      },
      { nom: 'revues_chiffre_check', respecte: (r) => estJeton(r.commentaire, 8000) },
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
      distanceM: entier,
      dureeS: entier,
      realiseeLe: date,
      sortieId: texteOuNul,
      testId: texteOuNul,
      retourVers: entierOuNul,
      coachId: texteOuNul,
      raison: texte,
      creeLe: horodatage,
      decideeLe: horodatageOuNul,
    },
    cle: ['id'],
    uniques: [
      { nom: 'references_allure_version_key', champs: ['usagerId', 'version'] },
      { nom: 'references_allure_en_vigueur_idx', champs: ['usagerId'], si: (r) => r.statut === 'en-vigueur' },
      { nom: 'references_allure_attente_idx', champs: ['usagerId'], si: (r) => enAttente(r.statut) },
    ],
    references: {
      usagerId: cascade('usagers'),
      sortieId: nul('sorties'),
      testId: nul('testsSportifs'),
      coachId: nul('usagers'),
    },
    export: { section: 'performanceLab' },
    controles: [
      { nom: 'references_allure_version_check', respecte: (r) => r.version >= 1 },
      {
        nom: 'references_allure_performance_check',
        respecte: (r) => r.distanceM >= 1000 && r.distanceM <= 100_000 && r.dureeS >= 1 && r.dureeS <= 86_400,
      },
      { nom: 'references_allure_retour_check', respecte: (r) => (r.origine === 'retour') === (r.retourVers !== null) },
      { nom: 'references_allure_decision_check', respecte: (r) => enAttente(r.statut) === (r.decideeLe === null) },
      { nom: 'references_allure_chiffre_check', respecte: (r) => estJeton(r.raison, 4000) },
    ],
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
