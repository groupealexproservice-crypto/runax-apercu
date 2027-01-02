/**
 * Description des données du fichier JSON pour l'outil de migration (A2.5) : pour chaque collection, ses champs et leur
 * nature, ses clés uniques et ses références vers les comptes. Elle sert à l'analyse avant import et au calcul des
 * empreintes. Elle suit lib/serveur/modele.ts et db/migrations (0001 à 0026) ; un test vérifie qu'elle correspond
 * exactement aux champs relus dans PostgreSQL. La migration 0008 (compte des tentatives, limitation_tentatives) n'ajoute
 * rien au fichier : ce compte n'existe qu'en mémoire avec le fichier JSON, et ne se migre pas.
 *
 * Les contraintes partielles de la base (une seule affectation proposée ou active par athlète, un seul signalement
 * ouvert par personne et par cible, un seul accord actif par personne et par type, une seule décision de modération
 * en vigueur par contenu, sauf sur un profil), la règle coach ≠ athlète, les bornes (âge minimal, fréquence cardiaque,
 * code de pays, retrait après l'accord), la cohérence des dates de fermeture et de contestation, celle des mesures sur
 * un profil, celle d'un changement d'adresse en cours, celle des adresses gardées pour un avis ou un rétablissement et
 * celle des avis d'incident (envoi, comptes choisis, texte, lien des messages) sont vérifiées à part, dans analyse.ts.
 *
 * Les tables décrites (../depots/decrites.ts) donnent elles-mêmes leurs champs, leurs clés, leurs références et leurs
 * contrôles : elles s'ajoutent à la fin de la liste.
 */
import { ACTIONS_AUDIT, ROLES_ACTEUR, TYPES_CIBLE_AUDIT } from './valeurs';
import { CIBLES_AVIS, STATUTS_AVIS } from '@/lib/domain/avis-incident';
import { ACCES_CLUB, PUBLICATION_CLUB, REPONSES_SORTIE, ROLES_CLUB } from '@/lib/domain/clubs';
import { STATUTS_AFFECTATION, STATUTS_PROGRAMME } from '@/lib/domain/coaching';
import { TYPES_CONSENTEMENT } from '@/lib/domain/consentements';
import { locales } from '@/lib/i18n/locales';
import { ETATS_DECISION, IDS_REGLES, STATUTS_CONTESTATION, TYPES_CIBLE_DECISION } from '@/lib/domain/moderation';
import { STATUTS_ABONNEMENT } from '@/lib/domain/paiement';
import { CODES_ALERTE, STATUTS_ALERTE } from '@/lib/domain/pilotage';
import { ORIGINES_SORTIE, SPORTS_SORTIE, TERRAINS_SORTIE } from '@/lib/domain/sorties';
import { descriptionDe, NOMS_DECRITS } from '../depots/decrites';
import {
  booleen,
  horodatage,
  horodatageOuNul,
  jsonbOuNul,
  liste,
  listeOuNulle,
  nombre,
  nombreOuNul,
  texte,
  texteOuNul,
  type Champs,
} from '../depots/natures';
import { LANGUES_COURRIEL, MODELES_COURRIEL, STATUTS_COURRIEL, TYPES_JETON } from '../modele';
import type { NomDecrit } from '../modele-decrit';

export type { Champs, Nature } from '../depots/natures';

/** Champs d'un commentaire, rangé dans sa sortie. */
export const CHAMPS_COMMENTAIRE: Champs = {
  id: texte,
  auteurId: texte,
  texte,
  creeLe: horodatage,
  masque: booleen,
  suspenduLe: horodatageOuNul,
};

export interface DescriptionCollection {
  champs: Champs;
  /** Groupes de champs uniques dans la collection (clé primaire et contraintes d'unicité). */
  uniques: readonly (readonly string[])[];
  /** Champs qui désignent un compte (clé étrangère vers usagers). */
  comptes: readonly string[];
  /** Champ d'identification affiché dans les rapports, sans donnée personnelle ; null : seulement la position. */
  identifiant: string | null;
  /** Absente des fichiers créés avant son ajout : elle est alors lue comme vide. */
  facultative?: true;
}

const COLLECTIONS_DECRITES = Object.fromEntries(
  NOMS_DECRITS.map((nom): [NomDecrit, DescriptionCollection] => {
    const { champs, cle, uniques = [], references = {} } = descriptionDe(nom);
    return [
      nom,
      {
        champs,
        uniques: [cle, ...uniques.filter((contrainte) => contrainte.si === undefined).map(({ champs }) => champs)],
        comptes: Object.keys(references).filter((champ) => references[champ]?.vers === 'usagers'),
        identifiant: 'id' in champs ? 'id' : null,
        facultative: true,
      },
    ];
  }),
) as Record<NomDecrit, DescriptionCollection>;

/** Collections dans l'ordre d'import : chacune ne désigne que des comptes ou des sorties déjà importés. */
export const COLLECTIONS = {
  usagers: {
    champs: {
      id: texte,
      pseudo: texte,
      pseudoNormalise: texte,
      prenom: texte,
      courriel: texte,
      motDePasse: texte,
      profilPublic: booleen,
      biographie: texte,
      creeLe: horodatage,
      politiqueVersion: texte,
      consentementLe: horodatage,
      courrielVerifieLe: horodatageOuNul,
      langue: liste(LANGUES_COURRIEL),
      pays: texteOuNul,
      ageMinimum: nombre,
      courrielEnAttente: texteOuNul,
      courrielEnAttenteLe: horodatageOuNul,
      secondFacteurSecret: texteOuNul,
      secondFacteurCodes: texteOuNul,
      secondFacteurActiveLe: horodatageOuNul,
      secondFacteurDernierPas: nombreOuNul,
    },
    uniques: [['id'], ['courriel'], ['pseudoNormalise']],
    comptes: [],
    identifiant: 'id',
  },
  sessions: {
    champs: { empreinte: texte, usagerId: texte, creeLe: horodatage, expireLe: horodatage },
    uniques: [['empreinte']],
    comptes: ['usagerId'],
    identifiant: null,
  },
  sorties: {
    champs: {
      id: texte,
      auteurId: texte,
      date: { type: 'date' },
      type: texte,
      titre: texte,
      distanceM: nombre,
      dureeS: nombre,
      deniveleM: nombreOuNul,
      notes: texte,
      fcMoyenne: nombreOuNul,
      fcMax: nombreOuNul,
      cadenceMoyenne: nombreOuNul,
      empreinteFichier: texteOuNul,
      tours: jsonbOuNul,
      passages: jsonbOuNul,
      ressenti: texte,
      rpe: nombreOuNul,
      traceGps: jsonbOuNul,
      traceMasquee: booleen,
      debutLe: horodatageOuNul,
      fuseau: texteOuNul,
      sport: liste(SPORTS_SORTIE),
      terrain: listeOuNulle(TERRAINS_SORTIE),
      origine: liste(ORIGINES_SORTIE),
      sourceExterne: texteOuNul,
      identifiantExterne: texteOuNul,
      versionSource: horodatageOuNul,
      chiffresCorriges: booleen,
      distincte: booleen,
      partage: liste(['prive', 'membres']),
      partageLe: horodatageOuNul,
      bravos: { type: 'identifiants' },
      commentaires: { type: 'commentaires' },
      masquee: booleen,
      creeLe: horodatage,
      modifieLe: horodatage,
      affectationId: texteOuNul,
      accordsNotes: jsonbOuNul,
    },
    uniques: [['id']],
    comptes: ['auteurId'],
    identifiant: 'id',
  },
  blocages: {
    champs: { auteurId: texte, cibleId: texte, creeLe: horodatage },
    uniques: [['auteurId', 'cibleId']],
    comptes: ['auteurId', 'cibleId'],
    identifiant: null,
  },
  signalements: {
    champs: {
      id: texte,
      signaleParId: texteOuNul,
      cibleType: liste(TYPES_CIBLE_DECISION),
      cibleId: texte,
      sortieId: texteOuNul,
      motif: texte,
      precision: texte,
      creeLe: horodatage,
      statut: liste(['ouvert', 'traite', 'classe']),
      cibleSupprimee: booleen,
      fermeLe: horodatageOuNul,
    },
    uniques: [['id']],
    comptes: ['signaleParId'],
    identifiant: 'id',
  },
  audit: {
    champs: {
      id: texte,
      creeLe: horodatage,
      action: liste(ACTIONS_AUDIT),
      acteurId: texte,
      acteurRole: liste(ROLES_ACTEUR),
      cibleType: liste(TYPES_CIBLE_AUDIT),
      cibleId: texte,
      signalementId: texteOuNul,
    },
    uniques: [['id']],
    // La trace d'équipe garde l'identifiant de l'acteur même après la suppression de son compte : pas de référence.
    comptes: [],
    identifiant: 'id',
    facultative: true,
  },
  plans: {
    champs: {
      id: texte,
      usagerId: texte,
      creeLe: horodatage,
      titre: texte,
      plan: { type: 'objet' },
      affectationId: texteOuNul,
    },
    uniques: [['id']],
    comptes: ['usagerId'],
    identifiant: 'id',
    facultative: true,
  },
  coachs: {
    champs: { usagerId: texte, accordeLe: horodatage, accordeParId: texte },
    uniques: [['usagerId']],
    comptes: ['usagerId'],
    identifiant: 'usagerId',
    facultative: true,
  },
  affectations: {
    champs: {
      id: texte,
      coachId: texte,
      athleteId: texte,
      statut: liste(STATUTS_AFFECTATION),
      proposeeLe: horodatage,
      proposeeParId: texte,
      repondueLe: horodatageOuNul,
      termineeLe: horodatageOuNul,
    },
    uniques: [['id']],
    comptes: ['coachId', 'athleteId'],
    identifiant: 'id',
    facultative: true,
  },
  programmes: {
    champs: {
      id: texte,
      coachId: texte,
      athleteId: texte,
      titre: texte,
      contenu: texte,
      statut: liste(STATUTS_PROGRAMME),
      creeLe: horodatage,
      modifieLe: horodatage,
      publieLe: horodatageOuNul,
      affectationId: texteOuNul,
    },
    uniques: [['id']],
    comptes: ['coachId', 'athleteId'],
    identifiant: 'id',
    facultative: true,
  },
  jetons: {
    champs: {
      empreinte: texte,
      type: liste(TYPES_JETON),
      usagerId: texte,
      creeLe: horodatage,
      expireLe: horodatage,
      utiliseLe: horodatageOuNul,
      courrielARetablir: texteOuNul,
    },
    uniques: [['empreinte']],
    comptes: ['usagerId'],
    // L'empreinte d'un jeton n'est jamais affichée, même dans un rapport : seulement la position.
    identifiant: null,
    facultative: true,
  },
  avisIncidents: {
    champs: {
      id: texte,
      creeLe: horodatage,
      statut: liste(STATUTS_AVIS),
      cible: liste(CIBLES_AVIS),
      // Comptes choisis, le temps de la préparation : de simples identifiants, sans clé étrangère. Un compte supprimé
      // avant l'envoi ne reçoit rien ; la liste est vidée à l'envoi.
      destinataires: { type: 'identifiants' },
      contenu: { type: 'objet' },
      envoyeLe: horodatageOuNul,
      nombre: nombreOuNul,
    },
    uniques: [['id']],
    comptes: [],
    identifiant: 'id',
    facultative: true,
  },
  courriels: {
    champs: {
      id: texte,
      modele: liste(MODELES_COURRIEL),
      usagerId: texte,
      creeLe: horodatage,
      aEnvoyerLe: horodatage,
      perimeLe: horodatage,
      statut: liste(STATUTS_COURRIEL),
      tentatives: nombre,
      verrouilleLe: horodatageOuNul,
      traiteLe: horodatageOuNul,
      erreur: texteOuNul,
      destinataire: texteOuNul,
      // Avis d'incident dont le message porte le texte (clé étrangère vers avisIncidents, vérifiée dans analyse.ts).
      avisId: texteOuNul,
    },
    uniques: [['id']],
    comptes: ['usagerId'],
    identifiant: 'id',
    facultative: true,
  },
  consentements: {
    champs: {
      id: texte,
      usagerId: texte,
      type: liste(TYPES_CONSENTEMENT),
      version: texte,
      // Langue du texte lu (migration 0018).
      langue: liste(locales),
      accordeLe: horodatage,
      retireLe: horodatageOuNul,
      causeFin: listeOuNulle(['retrait', 'renouvellement']),
    },
    uniques: [['id']],
    comptes: ['usagerId'],
    identifiant: 'id',
    facultative: true,
  },
  decisions: {
    champs: {
      id: texte,
      // Simple référence au signalement d'origine, sans clé étrangère : il peut avoir disparu avec son auteur.
      signalementId: texteOuNul,
      cibleType: liste(TYPES_CIBLE_DECISION),
      cibleId: texte,
      // Nul pour une décision sur un profil (migration 0007).
      sortieId: texteOuNul,
      auteurId: texte,
      regle: liste(IDS_REGLES),
      explication: texte,
      decideLe: horodatage,
      etat: liste(ETATS_DECISION),
      leveeLe: horodatageOuNul,
      contestation: liste(STATUTS_CONTESTATION),
      contestationTexte: texte,
      contesteLe: horodatageOuNul,
      reponse: texte,
      reponduLe: horodatageOuNul,
      pseudoRemplace: booleen,
      ancienPseudo: texte,
      pseudoAttribue: texte,
      presentationRetiree: booleen,
      anciennePresentation: texte,
    },
    uniques: [['id']],
    comptes: ['auteurId'],
    identifiant: 'id',
    facultative: true,
  },
  profils: {
    champs: {
      usagerId: texte,
      discipline: texte,
      objectif: texte,
      niveau: texte,
      volumeHebdoMin: nombre,
      disponibilites: texte,
      historique: texte,
      misAJourLe: horodatage,
      modulesTermines: texte,
    },
    uniques: [['usagerId']],
    comptes: ['usagerId'],
    identifiant: 'usagerId',
    facultative: true,
  },
  abonnements: {
    champs: {
      usagerId: texte,
      statut: liste(STATUTS_ABONNEMENT),
      clientStripe: texteOuNul,
      abonnementStripe: texteOuNul,
      misAJourLe: horodatage,
      evenementLe: horodatageOuNul,
      forfait: liste(['free', 'plus', 'performance', 'human-coach'] as const),
    },
    uniques: [['usagerId']],
    comptes: ['usagerId'],
    identifiant: 'usagerId',
    facultative: true,
  },
  evenementsPaiement: {
    champs: {
      id: texte,
      typeEvenement: texte,
      recuLe: horodatage,
    },
    uniques: [['id']],
    comptes: [],
    identifiant: 'id',
    facultative: true,
  },
  messagesCoach: {
    champs: {
      id: texte,
      athleteId: texte,
      coachId: texte,
      auteurId: texte,
      texte: texte,
      creeLe: horodatage,
      // Message automatique né d'une alerte (migration 0019), ou null.
      alerteCode: { type: 'liste', valeurs: CODES_ALERTE, nul: true },
      affectationId: texteOuNul,
      consentementId: texteOuNul,
    },
    uniques: [['id']],
    comptes: ['athleteId', 'coachId', 'auteurId'],
    identifiant: 'id',
    facultative: true,
  },
  synthesesHebdo: {
    champs: {
      usagerId: texte,
      fin: { type: 'date' },
      seancesRpe: nombre,
      charge: nombreOuNul,
      suffisant: booleen,
      calculeLe: horodatage,
    },
    uniques: [['usagerId', 'fin']],
    comptes: ['usagerId'],
    identifiant: 'usagerId',
    facultative: true,
  },
  alertesSuivi: {
    champs: {
      id: texte,
      athleteId: texte,
      code: liste(CODES_ALERTE),
      statut: liste(STATUTS_ALERTE),
      fenetreFin: { type: 'date' },
      detail: texte,
      detecteeLe: horodatage,
      decideeLe: horodatageOuNul,
      motifDecision: texteOuNul,
      affectationId: texteOuNul,
      consentementId: texteOuNul,
    },
    uniques: [['id']],
    comptes: ['athleteId'],
    identifiant: 'id',
    facultative: true,
  },
  bilansRecuperation: {
    champs: {
      athleteId: texte,
      dateBilan: { type: 'date' },
      fatigue: nombreOuNul,
      sommeilMin: nombreOuNul,
      qualiteSommeil: nombreOuNul,
      note: texteOuNul,
      saisiLe: horodatage,
      affectationId: texteOuNul,
      consentementId: texteOuNul,
    },
    uniques: [['athleteId', 'dateBilan']],
    comptes: ['athleteId'],
    identifiant: 'athleteId',
    facultative: true,
  },
  preferencesRappels: {
    champs: {
      usagerId: texte,
      actif: booleen,
      delaiJours: nombre,
      misAJourLe: horodatage,
    },
    uniques: [['usagerId']],
    comptes: ['usagerId'],
    identifiant: 'usagerId',
    facultative: true,
  },
  rappelsEnvoyes: {
    champs: {
      id: texte,
      usagerId: texte,
      creeLe: horodatage,
      luLe: horodatageOuNul,
      motif: texte,
    },
    uniques: [['id']],
    comptes: ['usagerId'],
    identifiant: 'id',
    facultative: true,
  },
  clubs: {
    champs: {
      id: texte,
      nom: texte,
      description: texte,
      createurId: texte,
      creeLe: horodatage,
      masque: booleen,
      slug: texte,
      acces: liste(ACCES_CLUB),
      publication: liste(PUBLICATION_CLUB),
      fuseau: texte,
    },
    uniques: [['id'], ['slug']],
    comptes: ['createurId'],
    identifiant: 'id',
    facultative: true,
  },
  clubMembres: {
    champs: {
      clubId: texte,
      usagerId: texte,
      role: liste(ROLES_CLUB),
      rejointLe: horodatage,
      avis: booleen,
    },
    uniques: [['clubId', 'usagerId']],
    comptes: ['usagerId'],
    identifiant: 'clubId',
    facultative: true,
  },
  challenges: {
    champs: {
      id: texte,
      clubId: texteOuNul,
      titre: texte,
      description: texte,
      debut: { type: 'date' },
      fin: { type: 'date' },
      createurId: texte,
      creeLe: horodatage,
      masque: booleen,
    },
    uniques: [['id']],
    comptes: ['createurId'],
    identifiant: 'id',
    facultative: true,
  },
  challengeParticipants: {
    champs: {
      challengeId: texte,
      usagerId: texte,
      rejointLe: horodatage,
    },
    uniques: [['challengeId', 'usagerId']],
    comptes: ['usagerId'],
    identifiant: 'challengeId',
    facultative: true,
  },
  evenementsSportifs: {
    champs: {
      id: texte,
      titre: texte,
      lieu: texte,
      debutLe: { type: 'date' },
      description: texte,
      createurId: texte,
      creeLe: horodatage,
      masque: booleen,
      clubId: texteOuNul,
      heure: texteOuNul,
      fuseau: texte,
      annuleLe: horodatageOuNul,
      rappeleLe: horodatageOuNul,
    },
    uniques: [['id']],
    comptes: ['createurId'],
    identifiant: 'id',
    facultative: true,
  },
  evenementParticipants: {
    champs: {
      evenementId: texte,
      usagerId: texte,
      rejointLe: horodatage,
      reponse: liste(REPONSES_SORTIE),
    },
    uniques: [['evenementId', 'usagerId']],
    comptes: ['usagerId'],
    identifiant: 'evenementId',
    facultative: true,
  },
  ...COLLECTIONS_DECRITES,
} as const satisfies Record<string, DescriptionCollection>;

export type NomCollection = keyof typeof COLLECTIONS;

export const NOMS_COLLECTIONS = Object.keys(COLLECTIONS) as NomCollection[];
