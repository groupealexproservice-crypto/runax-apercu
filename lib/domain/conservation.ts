/**
 * Durées de conservation (conformité, C3) : une seule source pour la purge planifiée (lib/serveur/taches.ts), la
 * politique de confidentialité (lib/contenu/runax.ts) et les brouillons juridiques en français et en anglais
 * (docs/juridique : politique et registre des traitements). Changer une durée ici la change partout ; les tests
 * vérifient qu'elle reste cohérente avec les durées techniques (session, liens, sauvegardes, témoins) et que les
 * brouillons la reprennent mot pour mot (tests/unit/juridique.test.ts). Les durées sont à relire par un juriste
 * (docs/a-confirmer.md).
 *
 * Principe (RGPD, art. 5.1.e ; Loi 25, art. 23) : une donnée n'est gardée que le temps nécessaire à sa finalité, puis
 * détruite. Ce qui appartient au compte part avec lui ; le reste a une durée fixe, appliquée par le serveur.
 */

import { INVITATION_ORGANISATION_JOURS, JOURNAL_ORGANISATION_JOURS } from './organisations';

export const JOUR_MS = 24 * 60 * 60 * 1000;

/** Comment la durée est appliquée. */
export type ApplicationConservation =
  /** Supprimé avec le compte, dans la même transaction (Mon espace › Confidentialité). */
  | 'avec-le-compte'
  /** Retiré par la tâche planifiée du serveur, à chaque tour (lib/serveur/taches.ts). */
  | 'purge-planifiee'
  /** Gardé dans le navigateur de la personne, jamais sur le serveur. */
  | 'navigateur'
  /** Retiré par la rotation des sauvegardes (npm run sauvegarde:creer). */
  | 'rotation-des-sauvegardes';

/** Langues des textes de conservation : le site est en français ; l'anglais sert aux brouillons (docs/juridique). */
export type LangueConservation = 'fr' | 'en';

export interface RegleConservation {
  /** Données visées, telles que la politique de confidentialité les nomme. */
  donnees: string;
  /** Durée, telle que la politique l'écrit. */
  duree: string;
  /** Les mêmes, en anglais, pour la version anglaise de la politique et du registre. */
  en: { donnees: string; duree: string };
  /** Durée en jours après le point de départ de la règle ; null quand elle suit la vie du compte. */
  jours: number | null;
  application: ApplicationConservation;
}

export const CONSERVATION = {
  compte: {
    donnees:
      'Compte, profil, sorties, plans, accords et leur historique, décisions de modération qui visent vos contenus ou votre profil',
    duree: 'tant que le compte existe ; supprimés avec lui',
    en: {
      donnees:
        'Account, profile, activities, plans, consents and their history, moderation decisions about your content or your profile',
      duree: 'as long as the account exists; deleted with it',
    },
    jours: null,
    application: 'avec-le-compte',
  },
  rapportsLaboratoire: {
    donnees: 'Rapports de votre laboratoire (chiffres d’une période)',
    duree:
      'jusqu’à ce que vous les supprimiez, ou avec le compte ; supprimer une sortie ne la retire pas des chiffres d’un rapport déjà créé',
    en: {
      donnees: 'Reports from your lab (figures for a period)',
      duree:
        'until you delete them, or with the account; deleting an activity does not take it out of the figures of a report already created',
    },
    jours: null,
    application: 'avec-le-compte',
  },
  sessions: {
    donnees: 'Sessions de connexion (empreinte seulement)',
    duree: '30 jours au plus',
    en: { donnees: 'Sign-in sessions (hash only)', duree: '30 days at most' },
    jours: 30,
    application: 'purge-planifiee',
  },
  liens: {
    donnees: 'Liens envoyés par courriel (empreinte seulement)',
    duree:
      '60 minutes pour choisir un mot de passe, 48 heures pour confirmer l’adresse, 24 heures pour confirmer une nouvelle adresse, 7 jours pour rétablir l’ancienne, puis retirés',
    en: {
      donnees: 'Links sent by email (hash only)',
      duree:
        '60 minutes to choose a password, 48 hours to confirm the address, 24 hours to confirm a new address, 7 days to restore the previous one, then removed',
    },
    jours: 7,
    application: 'purge-planifiee',
  },
  adresseEnAttente: {
    donnees: 'Nouvelle adresse courriel demandée, pas encore confirmée',
    duree: '2 jours au plus, puis retirée ; l’adresse du compte ne change qu’à la confirmation',
    en: {
      donnees: 'New email address requested, not yet confirmed',
      duree: '2 days at most, then removed; the account address changes only once it is confirmed',
    },
    jours: 2,
    application: 'purge-planifiee',
  },
  adresseQuittee: {
    donnees: 'Adresse courriel que le compte a quittée (changement ou rétablissement)',
    duree:
      'jusqu’à l’envoi de l’avis qui lui est adressé ; après un changement, 7 jours de plus, le temps que le lien « Ce n’était pas moi » permette de la rétablir, puis retirée',
    en: {
      donnees: 'Email address the account left (change or restoration)',
      duree:
        'until the notice addressed to it is sent; after a change, 7 more days, while the “This wasn’t me” link can restore it, then removed',
    },
    jours: 7,
    application: 'purge-planifiee',
  },
  courriels: {
    donnees: 'Trace des courriels traités, sans adresse ni texte',
    duree: '30 jours',
    en: { donnees: 'Record of processed emails, without address or text', duree: '30 days' },
    jours: 30,
    application: 'purge-planifiee',
  },
  signalements: {
    donnees: 'Signalements fermés',
    duree: '1 an après leur fermeture',
    en: { donnees: 'Closed reports', duree: '1 year after they are closed' },
    jours: 365,
    application: 'purge-planifiee',
  },
  decisionsLevees: {
    donnees: 'Décisions de modération levées (contenu rétabli ou mesure sur le profil levée)',
    duree: '1 an après leur levée',
    en: {
      donnees: 'Lifted moderation decisions (content restored or profile measure lifted)',
      duree: '1 year after they are lifted',
    },
    jours: 365,
    application: 'purge-planifiee',
  },
  profilRetire: {
    donnees: 'Pseudo et présentation retirés d’un profil par une décision de modération',
    duree:
      'la présentation, le temps de la contestation : 6 mois sans contestation, ou jusqu’à la réponse de l’équipe ; le pseudo, tant que la décision est en vigueur, pour que personne ne le reprenne',
    en: {
      donnees: 'Username and profile description removed by a moderation decision',
      duree:
        'the description, for the time allowed to appeal: 6 months without an appeal, or until the team answers it; the username, as long as the decision is in force, so that nobody can take it again',
    },
    // Délai de contestation (lib/domain/moderation.ts, DELAI_CONTESTATION_JOURS) : un test vérifie qu'ils restent égaux.
    jours: 183,
    application: 'purge-planifiee',
  },
  journal: {
    donnees: 'Journal des décisions de l’équipe et des suppressions de compte, sans texte saisi',
    duree: '2 ans',
    en: { donnees: 'Log of team decisions and account deletions, without typed text', duree: '2 years' },
    jours: 730,
    application: 'purge-planifiee',
  },
  avisIncidents: {
    donnees: 'Texte des avis d’incident de confidentialité, le même pour toutes les personnes avisées',
    duree: '60 jours après l’envoi ; une version préparée mais jamais envoyée, 7 jours',
    en: {
      donnees: 'Text of privacy incident notices, the same for everyone notified',
      duree: '60 days after sending; a version prepared but never sent, 7 days',
    },
    jours: 60,
    application: 'purge-planifiee',
  },
  syntheses: {
    donnees: 'Synthèses hebdomadaires du poste de pilotage (séances notées et charge)',
    duree: '90 jours après leur calcul',
    en: {
      donnees: 'Weekly summaries of the coaching dashboard (rated sessions and load)',
      duree: '90 days after they are calculated',
    },
    jours: 90,
    application: 'purge-planifiee',
  },
  rappels: {
    donnees: 'Rappels de séance créés à votre demande',
    duree: '90 jours après leur création',
    en: { donnees: 'Session reminders created at your request', duree: '90 days after they are created' },
    jours: 90,
    application: 'purge-planifiee',
  },
  alertes: {
    donnees: 'Alertes de suivi (charge, récupération) et décision du coach',
    duree: '1 an après leur détection',
    en: {
      donnees: 'Follow-up alerts (load, recovery) and the coach’s decision',
      duree: '1 year after they are detected',
    },
    jours: 365,
    application: 'purge-planifiee',
  },
  paiements: {
    donnees: 'Événements de paiement reçus de Stripe (type et date, sans montant ni carte)',
    duree: '90 jours après leur réception',
    en: {
      donnees: 'Payment events received from Stripe (type and date, without amount or card)',
      duree: '90 days after they are received',
    },
    jours: 90,
    application: 'purge-planifiee',
  },
  receptions: {
    donnees: 'Messages reçus d’un service connecté à votre compte (aucun n’est ouvert aujourd’hui)',
    duree: '30 jours après leur réception ; l’activité décrite s’efface dès que le message est traité',
    en: {
      donnees: 'Messages received from a service connected to your account (none is open today)',
      duree:
        '30 days after they are received; the activity they describe is erased as soon as the message is processed',
    },
    jours: 30,
    application: 'purge-planifiee',
  },
  avis: {
    donnees: 'Notifications de vos clubs et de vos challenges (nature et date, sans texte)',
    duree: '90 jours après leur création',
    en: {
      donnees: 'Notifications from your clubs and your challenges (type and date, without text)',
      duree: '90 days after they are created',
    },
    jours: 90,
    application: 'purge-planifiee',
  },
  reponsesClub: {
    donnees: 'Réponses aux sorties d’un club (oui, peut-être ou non)',
    duree: '90 jours après la sortie',
    en: { donnees: 'Answers to a club’s runs (yes, maybe or no)', duree: '90 days after the run' },
    jours: 90,
    application: 'purge-planifiee',
  },
  invitations: {
    donnees: 'Invitations à un club (empreinte du lien seulement)',
    duree: 'jusqu’à leur échéance, 30 jours au plus',
    en: { donnees: 'Club invitations (hash of the link only)', duree: 'until they expire, 30 days at most' },
    jours: 30,
    application: 'purge-planifiee',
  },
  demandesPartenariat: {
    donnees: 'Demandes de partenariat reçues par le formulaire (entreprise, nom, adresse courriel et message)',
    duree: '12 mois après leur réception, ou moins si la personne demande leur suppression',
    en: {
      donnees: 'Partnership requests received through the form (company, name, email address and message)',
      duree: '12 months after they are received, or less if the person asks for them to be deleted',
    },
    jours: 365,
    application: 'purge-planifiee',
  },
  demandesStage: {
    donnees: 'Demandes d’intérêt pour un stage',
    duree:
      '90 jours après la fin du stage, son annulation ou son archivage, ou tout de suite si la personne retire sa demande',
    en: {
      donnees: 'Requests signalling interest in a training camp',
      duree:
        '90 days after the camp ends, is cancelled or is archived, or right away if the person withdraws their request',
    },
    jours: 90,
    application: 'purge-planifiee',
  },
  invitationsOrganisation: {
    donnees: 'Invitations à une organisation (espace pas encore ouvert)',
    duree: 'jusqu’à leur échéance, 14 jours au plus',
    en: { donnees: 'Invitations to an organisation (space not open yet)', duree: 'until they expire, 14 days at most' },
    jours: INVITATION_ORGANISATION_JOURS,
    application: 'purge-planifiee',
  },
  journalOrganisation: {
    donnees:
      'Journal d’une organisation, avec les arrivées, les départs, les rôles et les invitations (espace pas encore ouvert)',
    duree: '12 mois ; votre nom en part avec votre compte',
    en: {
      donnees: 'Log of an organisation, with arrivals, departures, roles and invitations (space not open yet)',
      duree: '12 months; your name leaves it with your account',
    },
    jours: JOURNAL_ORGANISATION_JOURS,
    application: 'purge-planifiee',
  },
  tiragesSimules: {
    donnees: 'Essais de tirage au sort faits par l’équipe, sans aucun lot remis',
    duree: '30 jours après l’essai',
    en: { donnees: 'Trial draws made by the team, with no prize given', duree: '30 days after the trial' },
    jours: 30,
    application: 'purge-planifiee',
  },
  temoins: {
    donnees: 'Choix des témoins, dans votre navigateur',
    duree: '6 mois, puis redemandé',
    en: { donnees: 'Cookie choice, in your browser', duree: '6 months, then asked again' },
    jours: null,
    application: 'navigateur',
  },
  sauvegardes: {
    donnees: 'Copies de sauvegarde chiffrées',
    duree: '30 jours, puis retirées par rotation ; les 7 plus récentes sont toujours gardées',
    en: {
      donnees: 'Encrypted backup copies',
      duree: '30 days, then removed by rotation; the 7 most recent are always kept',
    },
    jours: 30,
    application: 'rotation-des-sauvegardes',
  },
} as const satisfies Record<string, RegleConservation>;

export type CategorieConservation = keyof typeof CONSERVATION;

/** Ordre d'affichage (politique de confidentialité, registre des traitements). */
export const CATEGORIES_CONSERVATION = Object.keys(CONSERVATION) as CategorieConservation[];

/** Instant avant lequel une donnée de cette catégorie est arrivée au terme de sa conservation. */
export function limiteConservation(jours: number, maintenant: Date): Date {
  return new Date(maintenant.getTime() - jours * JOUR_MS);
}

/** Une ligne par catégorie, pour la politique de confidentialité (français : « données : durée. »). */
export function lignesConservation(langue: LangueConservation = 'fr'): string[] {
  return CATEGORIES_CONSERVATION.map((c) => {
    const regle: RegleConservation = CONSERVATION[c];
    return langue === 'en' ? `${regle.en.donnees}: ${regle.en.duree}.` : `${regle.donnees} : ${regle.duree}.`;
  });
}
