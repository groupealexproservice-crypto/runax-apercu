/**
 * Textes publics des stages, par langue : catalogue (/espaces/camps), page d'un stage, demande d'intérêt et refus. Titre,
 * programme, encadrement et conditions d'un stage sont écrits par l'équipe dans chaque langue ; l'accord est dans
 * lib/domain/stages.ts. L'administration est en français seulement.
 */
import type { MotifFermeture, PhaseStage } from '@/lib/domain/stages';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesStages {
  metaDescription: string;
  titre: string;
  lead: string;
  /** Rappel affiché partout où une demande se fait. */
  sansEngagement: string;
  catalogue: {
    titre: string;
    vide: string;
    videSuite: string;
    videLiens: { cours: string; clubs: string; plan: string };
  };
  mesDemandes: { titre: string; faite: string; relire: string; suspendue: string; contactee: string };
  periode: string;
  unJour: string;
  duree: Formes;
  places: Formes;
  phases: Record<Exclude<PhaseStage, 'brouillon' | 'archive'>, string>;
  /** Pourquoi une demande n'est pas possible, sur la page du stage. */
  fermee: Record<MotifFermeture | 'limite' | 'commence' | 'termine', string>;
  fiche: {
    retour: string;
    quand: string;
    ou: string;
    niveau: string;
    places: string;
    fuseau: string;
    description: string;
    programme: string;
    jour: string;
    jourTitre: string;
    jourVide: string;
    encadrement: string;
    conditions: string;
    contact: string;
    contactTexte: string;
  };
  demande: {
    titre: string;
    titreMoi: string;
    creerCompte: string;
    connexion: string;
    visiteur: string;
    /** Balise « <lien> ». */
    politique: string;
    confirmer: string;
    mineur: string;
    bouton: string;
    faite: string;
    contactee: string;
    changee: string;
    suspendue: string;
    reconfirmer: string;
    retirer: string;
    retirerTexte: string;
    retirerBouton: string;
  };
  reponses: { enregistree: string; deja: string; retiree: string; cocher: string };
  refus: {
    introuvable: string;
    change: string;
    complete: string;
    periode: string;
    inconnue: string;
    accord: string;
    trop: string;
  };
}

export const textesStages = textesParLangue<TextesStages>({
  fr: {
    metaDescription: `Les stages de course publiés par l’équipe ${MARQUE} : lieu, dates, programme et encadrement. Vous signalez votre intérêt, sans engagement.`,
    titre: 'Stages',
    lead: 'Lieu, dates, programme de chaque jour, encadrement et conditions. Vous signalez votre intérêt, sans engagement.',
    sansEngagement:
      'Demande d’intérêt, sans engagement : ce n’est ni une inscription ni une réservation, et rien ne se paie ici.',
    catalogue: {
      titre: 'Stages annoncés',
      vide: 'Aucun stage n’est annoncé pour l’instant.',
      videSuite: 'Un stage paraît ici quand l’équipe l’a écrit en entier et relu. En attendant :',
      videLiens: {
        cours: 'Lire les cours de technique et d’allure',
        clubs: 'Trouver un club',
        plan: 'Préparer un plan d’entraînement',
      },
    },
    mesDemandes: {
      titre: 'Vos demandes',
      faite: 'Intérêt signalé le {date}.',
      relire: 'Les dates, le lieu ou le niveau ont changé depuis : relisez le stage.',
      suspendue: 'Demande suspendue : l’équipe ne la voit plus. Confirmez-la sur la page du stage, ou retirez-la.',
      contactee: 'L’équipe a noté vous avoir écrit le {date}.',
    },
    periode: 'Du {debut} au {fin}',
    unJour: 'Le {debut}',
    duree: { un: '{n} jour', plusieurs: '{n} jours' },
    places: { un: '{n} place', plusieurs: '{n} places' },
    phases: {
      ouvert: 'Demandes ouvertes',
      limite: 'Demandes en pause',
      closes: 'Demandes fermées',
      complet: 'Complet',
      annule: 'Annulé',
      commence: 'En cours',
      termine: 'Terminé',
    },
    fermee: {
      limite: 'Le nombre de demandes prévu est atteint. Une demande retirée rouvre la possibilité d’en faire une.',
      closes: 'L’équipe a fermé les demandes pour ce stage.',
      complet: 'Ce stage est complet.',
      annule: 'Ce stage est annulé.',
      commence: 'Ce stage a commencé : les demandes sont fermées.',
      termine: 'Ce stage est terminé.',
    },
    fiche: {
      retour: 'Tous les stages',
      quand: 'Dates',
      ou: 'Lieu',
      niveau: 'Niveau',
      places: 'Places',
      fuseau: 'Heure locale',
      description: 'Le stage',
      programme: 'Programme jour par jour',
      jour: 'Jour {n}, {date}',
      jourTitre: 'Jour {n}, {date} : {titre}',
      jourVide: 'Programme de cette journée à venir.',
      encadrement: 'Organisation et encadrement',
      conditions: 'Conditions',
      contact: 'Une question ?',
      contactTexte: 'Écrivez à l’équipe : <lien>{adresse}</lien>.',
    },
    demande: {
      titre: 'Ce stage vous intéresse ?',
      titreMoi: 'Votre demande',
      creerCompte: 'Créer un compte',
      connexion: 'J’ai déjà un compte',
      visiteur: 'Il faut un compte gratuit et une adresse courriel confirmée pour signaler votre intérêt.',
      politique:
        'Pour signaler votre intérêt, acceptez d’abord la version en vigueur de la politique de confidentialité. <lien>Lire et accepter</lien>',
      confirmer:
        'Pour signaler votre intérêt, confirmez d’abord votre adresse courriel : le lien est dans le message reçu à l’inscription. <lien>Recevoir un nouveau lien</lien>',
      mineur:
        'Une personne mineure ne fait pas de demande ici : un parent, un tuteur ou une tutrice écrit à l’adresse de contact.',
      bouton: 'Signaler mon intérêt',
      faite: 'Votre intérêt est signalé depuis le {date}. Aucune place n’est réservée.',
      contactee: 'L’équipe a noté vous avoir écrit le {date}, à l’adresse de votre compte.',
      changee:
        'Les dates, le lieu ou le niveau ont changé depuis votre demande. Relisez le stage, puis confirmez ou retirez votre demande.',
      suspendue:
        'Votre demande est suspendue : l’équipe ne la voit plus. Confirmez-la quand les demandes sont ouvertes, ou retirez-la.',
      reconfirmer: 'Confirmer mon intérêt',
      retirer: 'Retirer ma demande',
      retirerTexte: 'Votre demande est effacée tout de suite. L’équipe ne la voit plus.',
      retirerBouton: 'Retirer ma demande',
    },
    reponses: {
      enregistree:
        'Votre intérêt est signalé. Aucune place n’est réservée. L’équipe peut vous écrire à l’adresse de votre compte.',
      deja: 'Votre intérêt était déjà signalé.',
      retiree: 'Votre demande est retirée et effacée.',
      cocher: 'Cochez cette case pour continuer.',
    },
    refus: {
      introuvable: 'Ce stage est introuvable : rouvrez la liste.',
      change: 'Ce stage vient de changer. Relisez la page à jour, puis envoyez de nouveau votre demande.',
      complete: 'Le nombre de demandes prévu vient d’être atteint.',
      periode: 'Ce stage a commencé : les demandes sont fermées.',
      inconnue: 'Les demandes sont fermées pour ce stage.',
      accord: 'Le texte de l’accord a changé. Rechargez la page pour le lire, puis recommencez.',
      trop: 'Trop d’essais : attendez une heure, puis recommencez.',
    },
  },
  en: {
    metaDescription: `Running camps published by the ${MARQUE} team: place, dates, programme and coaching staff. You let us know you are interested, with no commitment.`,
    titre: 'Training camps',
    lead: 'Place, dates, day-by-day programme, coaching staff and conditions. You let us know you are interested, with no commitment.',
    sansEngagement:
      'A sign of interest, with no commitment: this is neither a registration nor a booking, and nothing is paid here.',
    catalogue: {
      titre: 'Announced camps',
      vide: 'No camp is announced yet.',
      videSuite: 'A camp appears here once the team has fully written and reviewed it. In the meantime:',
      videLiens: {
        cours: 'Read the technique and pacing lessons',
        clubs: 'Find a club',
        plan: 'Prepare a training plan',
      },
    },
    mesDemandes: {
      titre: 'Your requests',
      faite: 'Interest signalled on {date}.',
      relire: 'The dates, place or level have changed since: read the camp again.',
      suspendue: 'Request on hold: the team no longer sees it. Confirm it on the camp page, or withdraw it.',
      contactee: 'The team noted that it wrote to you on {date}.',
    },
    periode: 'From {debut} to {fin}',
    unJour: '{debut}',
    duree: { un: '{n} day', plusieurs: '{n} days' },
    places: { un: '{n} place', plusieurs: '{n} places' },
    phases: {
      ouvert: 'Requests open',
      limite: 'Requests paused',
      closes: 'Requests closed',
      complet: 'Full',
      annule: 'Cancelled',
      commence: 'Under way',
      termine: 'Over',
    },
    fermee: {
      limite:
        'The planned number of requests has been reached. When a request is withdrawn, a new one becomes possible.',
      closes: 'The team has closed requests for this camp.',
      complet: 'This camp is full.',
      annule: 'This camp is cancelled.',
      commence: 'This camp has started: requests are closed.',
      termine: 'This camp is over.',
    },
    fiche: {
      retour: 'All camps',
      quand: 'Dates',
      ou: 'Place',
      niveau: 'Level',
      places: 'Places',
      fuseau: 'Local time',
      description: 'The camp',
      programme: 'Day-by-day programme',
      jour: 'Day {n}, {date}',
      jourTitre: 'Day {n}, {date}: {titre}',
      jourVide: 'The programme for this day is coming.',
      encadrement: 'Organisers and coaching staff',
      conditions: 'Conditions',
      contact: 'Any questions?',
      contactTexte: 'Write to the team: <lien>{adresse}</lien>.',
    },
    demande: {
      titre: 'Interested in this camp?',
      titreMoi: 'Your request',
      creerCompte: 'Create an account',
      connexion: 'I already have an account',
      visiteur: 'You need a free account and a confirmed email address to signal your interest.',
      politique:
        'To signal your interest, first accept the current version of the privacy policy. <lien>Read and accept</lien>',
      confirmer:
        'To signal your interest, first confirm your email address: the link is in the message you received when you signed up. <lien>Get a new link</lien>',
      mineur: 'A minor does not send a request here: a parent or guardian writes to the contact address.',
      bouton: 'Signal my interest',
      faite: 'Your interest has been signalled since {date}. No place is reserved.',
      contactee: 'The team noted that it wrote to you on {date}, at your account’s address.',
      changee:
        'The dates, place or level have changed since your request. Read the camp again, then confirm or withdraw your request.',
      suspendue:
        'Your request is on hold: the team no longer sees it. Confirm it when requests are open, or withdraw it.',
      reconfirmer: 'Confirm my interest',
      retirer: 'Withdraw my request',
      retirerTexte: 'Your request is erased right away. The team no longer sees it.',
      retirerBouton: 'Withdraw my request',
    },
    reponses: {
      enregistree:
        'Your interest is signalled. No place is reserved. The team may write to you at your account’s address.',
      deja: 'Your interest was already signalled.',
      retiree: 'Your request is withdrawn and erased.',
      cocher: 'Tick this box to continue.',
    },
    refus: {
      introuvable: 'This camp cannot be found: open the list again.',
      change: 'This camp has just changed. Read the updated page, then send your request again.',
      complete: 'The planned number of requests has just been reached.',
      periode: 'This camp has started: requests are closed.',
      inconnue: 'Requests are closed for this camp.',
      accord: 'The wording of the consent has changed. Reload the page to read it, then try again.',
      trop: 'Too many attempts: wait an hour, then try again.',
    },
  },
});
