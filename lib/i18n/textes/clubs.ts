/**
 * Textes des clubs (docs/clubs.md), par langue : catalogue, page d'un club, gestion, invitation, sorties de club et carte
 * de Mon espace. Même type dans les deux langues ; tests/unit/langues.test.ts vérifie la même forme et les mêmes marques.
 * Noms, présentations, nouvelles et sorties sont montrés tels que leur auteur les a écrits ; les refus et les réponses
 * sont dans messages/*.json (« clubs »). Une balise vide (« <titre></titre> ») reçoit un texte écrit par une personne :
 * il n'est jamais mêlé à la phrase. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { AccesClub, EtatInvitation, PublicationClub, ReponseSortie, RoleClub } from '@/lib/domain/clubs';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesClubs {
  communaute: string;
  /** Étiquette courte : qui voit le club. */
  acces: Record<AccesClub, string>;
  roles: Record<RoleClub, string>;
  /** Rôle de la personne à qui le club appartient. */
  responsable: string;
  /** Marque « {n} ». */
  effectif: Formes;
  catalogue: {
    metaTitre: string;
    description: string;
    titre: string;
    lead: string;
    miens: string;
    autres: string;
    ouverts: string;
    aucun: string;
    aucunPublic: string;
    /** Balise « <lien> » : la connexion. */
    visiteur: string;
    creer: string;
    creerVisiteur: string;
    creerCompte: string;
    /** Balise « <lien> » : la page du compte où recevoir un nouveau lien. */
    confirmer: string;
  };
  champs: {
    nom: string;
    /** Marque « {max} ». */
    nomIndice: string;
    presentation: string;
    /** Marque « {max} ». */
    presentationIndice: string;
    acces: string;
    choixAcces: Record<AccesClub, string>;
    publication: string;
    choixPublication: Record<PublicationClub, string>;
    fuseau: string;
    creer: string;
    enregistrer: string;
    titre: string;
    lieu: string;
    lieuIndice: string;
    jour: string;
    heure: string;
    /** Marque « {lieu} ». */
    heureIndice: string;
    details: string;
    detailsIndice: string;
  };
  page: {
    kicker: string;
    sansPresentation: string;
    faits: { acces: string; membres: string; heure: string; role: string };
    /** Marque « {n} ». */
    effectifMasque: string;
    creerCompte: string;
    connexion: string;
    /** Balise « <lien> ». */
    politique: string;
    /** Balise « <lien> ». */
    confirmer: string;
    rejoindre: string;
    exclu: string;
    gerer: string;
    proposer: string;
  };
  sorties: {
    titre: string;
    aucune: string;
    reserve: string;
    /** Marque « {n} ». */
    oui: Formes;
    reponse: Record<ReponseSortie, string>;
    sansReponse: string;
    annulee: string;
  };
  nouvelles: {
    titre: string;
    aucune: string;
    champ: string;
    /** Marque « {max} ». */
    indice: string;
    bouton: string;
    retirer: string;
    retirerTexte: string;
    retirerBouton: string;
  };
  regularite: {
    titre: string;
    lead: string;
    aucune: string;
    /** Marques « {n} » et « {total} ». */
    semaines: Formes;
  };
  challenges: {
    titre: string;
    /** Marques « {debut} » et « {fin} ». */
    periode: string;
  };
  membres: { titre: string };
  adhesion: {
    titre: string;
    /** Balise « <lien> » : /mon-espace/notifications. */
    avisOuverts: string;
    avisCoupes: string;
    couper: string;
    retablir: string;
    quitter: string;
    quitterTexte: string;
    departSeul: string;
    departResponsable: string;
  };
  gestion: {
    metaTitre: string;
    titre: string;
    lead: string;
    sortie: { titre: string; lead: string; bouton: string };
    invitations: {
      titre: string;
      lead: string;
      jours: string;
      durees: Record<'1' | '7' | '30', string>;
      places: string;
      bouton: string;
      lien: string;
      copier: string;
      copie: string;
      aCopier: string;
      enCours: string;
      aucune: string;
      /** Marques « {utilisees} », « {places} » et « {date} ». */
      ligne: string;
      /** Balise « <pseudo> ». */
      par: string;
      etats: Record<EtatInvitation, string>;
      retirer: string;
    };
    membres: {
      titre: string;
      lead: string;
      vous: string;
      gerer: string;
      role: string;
      enregistrer: string;
      retirer: string;
      retirerTexte: string;
    };
    exclus: {
      titre: string;
      lead: string;
      /** Marque « {date} ». */
      ligne: string;
      lever: string;
    };
    reglages: { titre: string; adresse: string };
    supprimer: { titre: string; texte: string };
  };
  invitation: {
    metaTitre: string;
    kicker: string;
    titre: string;
    /** Balise « <nom> ». */
    titreClub: string;
    lead: string;
    visible: string;
    visiteur: string;
    accepter: string;
    deja: string;
    ouvrir: string;
    expiree: string;
    complete: string;
    inconnue: string;
    clubs: string;
  };
  sortie: {
    kicker: string;
    faits: { depart: string; lieu: string; heure: string; club: string };
    annulee: string;
    commencee: string;
    question: string;
    reponses: Record<ReponseSortie, string>;
    changer: string;
    qui: string;
    personne: string;
    /** Marque « {n} ». */
    oui: Formes;
    /** Marque « {n} ». */
    peutEtre: Formes;
    /** Marque « {n} ». */
    non: Formes;
    prudence: string;
    modifier: string;
    modifierLead: string;
    enregistrer: string;
    annuler: string;
    annulerTexte: string;
    supprimer: string;
    supprimerTexte: string;
  };
  espace: {
    titre: string;
    aucune: string;
    invitation: string;
    voir: string;
    /** Marque « {n} ». */
    avis: Formes;
    lireAvis: string;
  };
}

export const textesClubs = textesParLangue<TextesClubs>({
  fr: {
    communaute: 'Communauté',
    acces: { public: 'Public', membres: 'Membres du site', prive: 'Sur invitation' },
    roles: { admin: 'Administration', animateur: 'Animation', membre: 'Membre' },
    responsable: 'Responsable',
    effectif: { un: '{n} membre', plusieurs: '{n} membres' },
    catalogue: {
      metaTitre: 'Clubs de course',
      description:
        'Des clubs de course à pied créés par les membres : des sorties à heure dite, un groupe qui s’organise, sans classement au kilomètre.',
      titre: 'Courir en club',
      lead: 'Des sorties à heure dite, un groupe qui s’organise, et aucun classement au kilomètre.',
      miens: 'Mes clubs',
      autres: 'Clubs à découvrir',
      ouverts: 'Clubs ouverts',
      aucun: 'Aucun autre club pour l’instant. Le prochain peut être le vôtre.',
      aucunPublic: 'Aucun club public pour l’instant.',
      visiteur: 'Certains clubs ne se montrent qu’aux membres du site : <lien>connectez-vous</lien> pour les voir.',
      creer: 'Créer un club',
      creerVisiteur: 'Un compte gratuit suffit pour créer un club ou en rejoindre un.',
      creerCompte: 'Créer un compte',
      confirmer:
        'Pour créer un club, ouvrez d’abord le lien reçu par courriel, puis revenez ici. <lien>Recevoir un nouveau lien</lien>',
    },
    champs: {
      nom: 'Nom du club',
      nomIndice: 'De 3 à {max} caractères. Le nom du site est réservé.',
      presentation: 'Présentation (facultatif)',
      presentationIndice: 'Le quartier, l’allure, l’esprit du groupe. Jusqu’à {max} caractères.',
      acces: 'Qui voit le club',
      choixAcces: {
        public: 'Tout le monde, même sans compte',
        membres: 'Les membres du site',
        prive: 'Ses membres seulement, sur invitation',
      },
      publication: 'Qui publie des nouvelles',
      choixPublication: { equipe: 'L’animation et l’administration', membres: 'Tous les membres' },
      fuseau: 'Heure locale des sorties',
      creer: 'Créer le club',
      enregistrer: 'Enregistrer les réglages',
      titre: 'Titre',
      lieu: 'Lieu de rendez-vous',
      lieuIndice: 'Un lieu public et facile à trouver : un parc, une piste, une station.',
      jour: 'Jour',
      heure: 'Heure du départ',
      heureIndice: 'Heure locale : {lieu}.',
      details: 'Détails (facultatif)',
      detailsIndice: 'La distance, l’allure, ce qu’il faut apporter.',
    },
    page: {
      kicker: 'Club',
      sansPresentation: 'Ce club n’a pas encore de présentation.',
      faits: { acces: 'Accès', membres: 'Membres', heure: 'Heure locale', role: 'Votre rôle' },
      effectifMasque: 'Affichés à partir de {n}',
      creerCompte: 'Créer un compte et rejoindre',
      connexion: 'J’ai déjà un compte',
      politique: 'Pour rejoindre ce club, <lien>acceptez d’abord la politique de confidentialité</lien>.',
      confirmer:
        'Pour rejoindre un club, ouvrez d’abord le lien reçu par courriel, puis revenez ici. <lien>Recevoir un nouveau lien</lien>',
      rejoindre: 'Rejoindre le club',
      exclu: 'Un responsable vous a retiré de ce club : vous ne pouvez pas le rejoindre.',
      gerer: 'Gérer le club',
      proposer: 'Proposer une sortie',
    },
    sorties: {
      titre: 'Prochaines sorties',
      aucune: 'Aucune sortie prévue pour l’instant.',
      reserve: 'Le lieu et l’heure sont donnés aux membres du club.',
      oui: { un: '{n} personne y va', plusieurs: '{n} personnes y vont' },
      reponse: { oui: 'Vous y allez', 'peut-etre': 'Vous y allez peut-être', non: 'Vous n’y allez pas' },
      sansReponse: 'Vous n’avez pas répondu',
      annulee: 'Annulée',
    },
    nouvelles: {
      titre: 'Nouvelles',
      aucune: 'Aucune nouvelle pour l’instant.',
      champ: 'Écrire au club',
      indice: 'Lue par les membres du club, et par eux seuls. Jusqu’à {max} caractères.',
      bouton: 'Publier',
      retirer: 'Retirer cette nouvelle',
      retirerTexte: 'Le retrait est définitif.',
      retirerBouton: 'Retirer définitivement',
    },
    regularite: {
      titre: 'Régularité',
      lead: 'Les quatre dernières semaines. Une course partagée suffit pour valider la sienne ; les kilomètres ne comptent pas.',
      aucune: 'Aucune course partagée par les membres sur ces quatre semaines.',
      semaines: { un: '{n} semaine sur {total}', plusieurs: '{n} semaines sur {total}' },
    },
    challenges: { titre: 'Challenges du club', periode: 'du {debut} au {fin}' },
    membres: { titre: 'Membres' },
    adhesion: {
      titre: 'Mon adhésion',
      avisOuverts: 'Les sorties et les nouvelles de ce club arrivent dans <lien>vos notifications</lien>.',
      avisCoupes: 'Les notifications de ce club sont coupées, sauf pour une sortie où vous avez répondu.',
      couper: 'Couper les notifications du club',
      retablir: 'Recevoir les notifications du club',
      quitter: 'Quitter le club',
      quitterTexte:
        'Vos nouvelles, vos invitations et vos réponses aux sorties partent avec vous. Les sorties que vous avez proposées restent au club.',
      departSeul:
        'Vous êtes le seul membre : si vous partez, le club est supprimé, avec ses sorties, ses nouvelles et ses challenges.',
      departResponsable: 'Si vous partez, le club passe au membre du plus haut rôle, puis au plus ancien.',
    },
    gestion: {
      metaTitre: 'Gérer un club',
      titre: 'Gérer le club',
      lead: 'Ses sorties, ses invitations, ses membres et ses réglages.',
      sortie: {
        titre: 'Proposer une sortie',
        lead: 'Les membres sont prévenus. Le titre et le jour se lisent par toute personne qui voit le club ; le lieu, l’heure et les détails, par ses membres seulement.',
        bouton: 'Proposer la sortie',
      },
      invitations: {
        titre: 'Inviter',
        lead: 'Un lien à envoyer vous-même. Il s’arrête à la date choisie, ou quand toutes ses places sont prises.',
        jours: 'Durée du lien',
        durees: { '1': 'Un jour', '7': 'Sept jours', '30': 'Trente jours' },
        places: 'Nombre de personnes',
        bouton: 'Créer le lien',
        lien: 'Lien d’invitation',
        copier: 'Copier le lien',
        copie: 'Lien copié.',
        aCopier: 'Le lien est sélectionné : copiez-le.',
        enCours: 'Invitations en cours',
        aucune: 'Aucune invitation en cours.',
        ligne: '{utilisees} sur {places} · jusqu’au {date}',
        par: 'Créée par <pseudo></pseudo>',
        etats: { valable: 'Ouverte', expiree: 'Expirée', complete: 'Complète' },
        retirer: 'Retirer l’invitation',
      },
      membres: {
        titre: 'Membres et rôles',
        lead: 'L’animation propose des sorties, invite et publie. L’administration règle aussi le club et ses membres.',
        vous: 'vous',
        gerer: 'Rôle et retrait',
        role: 'Rôle',
        enregistrer: 'Enregistrer le rôle',
        retirer: 'Retirer du club',
        retirerTexte:
          'Cette personne quitte le club et ne peut pas revenir, même invitée, tant que son retrait n’est pas levé. Elle en est prévenue.',
      },
      exclus: {
        titre: 'Personnes retirées',
        lead: 'Elles ne peuvent pas revenir dans le club tant que leur retrait n’est pas levé.',
        ligne: 'Retrait du {date}',
        lever: 'Lever le retrait',
      },
      reglages: {
        titre: 'Réglages',
        adresse: 'L’adresse de la page ne change pas, même si le nom change : les liens déjà partagés restent bons.',
      },
      supprimer: {
        titre: 'Supprimer le club',
        texte:
          'La suppression est définitive : les membres, les sorties, les nouvelles et les challenges du club partent avec.',
      },
    },
    invitation: {
      metaTitre: 'Invitation à un club',
      kicker: 'Invitation',
      titre: 'Invitation à un club',
      titreClub: 'Rejoindre <nom></nom>',
      lead: 'Ouvrir ce lien ne vous engage à rien : c’est à vous de choisir.',
      visible: 'En entrant, votre pseudo se montre aux membres du club, et vous voyez le lieu et l’heure des sorties.',
      visiteur: 'Créez un compte gratuit ou connectez-vous : vous reviendrez à cette invitation.',
      accepter: 'Rejoindre le club',
      deja: 'Vous êtes déjà membre de ce club.',
      ouvrir: 'Ouvrir le club',
      expiree: 'Cette invitation a expiré. Demandez un nouveau lien au club.',
      complete: 'Toutes les places de cette invitation sont prises. Demandez un nouveau lien au club.',
      inconnue: 'Cette invitation a expiré ou a été retirée. Demandez un nouveau lien au club.',
      clubs: 'Voir les clubs',
    },
    sortie: {
      kicker: 'Sortie de club',
      faits: { depart: 'Départ', lieu: 'Rendez-vous', heure: 'Heure locale', club: 'Club' },
      annulee: 'Cette sortie est annulée.',
      commencee: 'Cette sortie a commencé : les réponses sont closes.',
      question: 'Y allez-vous ?',
      reponses: { oui: 'Oui', 'peut-etre': 'Peut-être', non: 'Non' },
      changer: 'Vous pouvez changer d’avis jusqu’au départ. Une réponse annonce une présence, personne ne la contrôle.',
      qui: 'Qui vient',
      personne: 'Aucune réponse pour l’instant.',
      oui: { un: '{n} personne y va', plusieurs: '{n} personnes y vont' },
      peutEtre: { un: '{n} personne y va peut-être', plusieurs: '{n} personnes y vont peut-être' },
      non: { un: '{n} personne n’y va pas', plusieurs: '{n} personnes n’y vont pas' },
      prudence:
        'Cette sortie est organisée par un membre, pas par l’équipe du site. Retrouvez-vous dans un lieu public, et prévenez un proche si vous n’y connaissez personne.',
      modifier: 'Modifier la sortie',
      modifierLead: 'Les personnes attendues sont prévenues si le lieu, le jour ou l’heure change.',
      enregistrer: 'Enregistrer la sortie',
      annuler: 'Annuler la sortie',
      annulerTexte:
        'Les personnes qui ont répondu oui ou peut-être sont prévenues. Une sortie annulée ne se rouvre pas : proposez-en une autre.',
      supprimer: 'Supprimer la sortie',
      supprimerTexte: 'La suppression est définitive : les réponses partent avec.',
    },
    espace: {
      titre: 'Mes clubs',
      aucune: 'Aucune sortie prévue dans vos clubs.',
      invitation: 'Courir à plusieurs, à heure dite : rejoignez un club, ou créez le vôtre.',
      voir: 'Voir les clubs',
      avis: { un: '{n} notification non lue', plusieurs: '{n} notifications non lues' },
      lireAvis: 'Lire mes notifications',
    },
  },
  en: {
    communaute: 'Community',
    acces: { public: 'Public', membres: 'Site members', prive: 'By invitation' },
    roles: { admin: 'Administration', animateur: 'Leader', membre: 'Member' },
    responsable: 'Owner',
    effectif: { un: '{n} member', plusieurs: '{n} members' },
    catalogue: {
      metaTitre: 'Running clubs',
      description:
        'Running clubs created by members: runs at a set time, a group that organizes itself, and no mileage ranking.',
      titre: 'Run with a club',
      lead: 'Runs at a set time, a group that organizes itself, and no mileage ranking.',
      miens: 'My clubs',
      autres: 'Clubs to discover',
      ouverts: 'Open clubs',
      aucun: 'No other club yet. The next one could be yours.',
      aucunPublic: 'No public club yet.',
      visiteur: 'Some clubs are only shown to site members: <lien>sign in</lien> to see them.',
      creer: 'Create a club',
      creerVisiteur: 'A free account is all you need to create or join a club.',
      creerCompte: 'Create an account',
      confirmer:
        'To create a club, first open the link we sent you by email, then come back here. <lien>Get a new link</lien>',
    },
    champs: {
      nom: 'Club name',
      nomIndice: 'From 3 to {max} characters. The site’s name is reserved.',
      presentation: 'About the club (optional)',
      presentationIndice: 'The neighbourhood, the pace, the spirit of the group. Up to {max} characters.',
      acces: 'Who sees the club',
      choixAcces: {
        public: 'Everyone, even without an account',
        membres: 'Site members',
        prive: 'Its members only, by invitation',
      },
      publication: 'Who posts news',
      choixPublication: { equipe: 'Leaders and administration', membres: 'All members' },
      fuseau: 'Local time of the runs',
      creer: 'Create the club',
      enregistrer: 'Save the settings',
      titre: 'Title',
      lieu: 'Meeting place',
      lieuIndice: 'A public place that is easy to find: a park, a track, a station.',
      jour: 'Day',
      heure: 'Start time',
      heureIndice: 'Local time: {lieu}.',
      details: 'Details (optional)',
      detailsIndice: 'The distance, the pace, what to bring.',
    },
    page: {
      kicker: 'Running club',
      sansPresentation: 'This club has not introduced itself yet.',
      faits: { acces: 'Access', membres: 'Members', heure: 'Local time', role: 'Your role' },
      effectifMasque: 'Shown from {n}',
      creerCompte: 'Create an account and join',
      connexion: 'I already have an account',
      politique: 'To join this club, <lien>accept the privacy policy first</lien>.',
      confirmer:
        'To join a club, first open the link we sent you by email, then come back here. <lien>Get a new link</lien>',
      rejoindre: 'Join the club',
      exclu: 'Someone running this club removed you from it: you cannot join it.',
      gerer: 'Manage the club',
      proposer: 'Propose a run',
    },
    sorties: {
      titre: 'Upcoming runs',
      aucune: 'No run planned yet.',
      reserve: 'The place and time are given to club members.',
      oui: { un: '{n} person going', plusieurs: '{n} people going' },
      reponse: { oui: 'You are going', 'peut-etre': 'You may be going', non: 'You are not going' },
      sansReponse: 'You have not replied',
      annulee: 'Cancelled',
    },
    nouvelles: {
      titre: 'News',
      aucune: 'No news yet.',
      champ: 'Write to the club',
      indice: 'Read by club members, and by them alone. Up to {max} characters.',
      bouton: 'Post',
      retirer: 'Remove this post',
      retirerTexte: 'Removing it is final.',
      retirerBouton: 'Remove permanently',
    },
    regularite: {
      titre: 'Consistency',
      lead: 'The last four weeks. One shared run is enough for a week to count; kilometres do not matter.',
      aucune: 'No run shared by members over these four weeks.',
      semaines: { un: '{n} week out of {total}', plusieurs: '{n} weeks out of {total}' },
    },
    challenges: { titre: 'Club challenges', periode: 'from {debut} to {fin}' },
    membres: { titre: 'Members' },
    adhesion: {
      titre: 'My membership',
      avisOuverts: 'This club’s runs and news appear in <lien>your notifications</lien>.',
      avisCoupes: 'This club’s notifications are muted, except about a run you replied to.',
      couper: 'Mute the club’s notifications',
      retablir: 'Receive the club’s notifications',
      quitter: 'Leave the club',
      quitterTexte:
        'Your posts, your invitations and your replies to runs leave with you. The runs you proposed stay with the club.',
      departSeul:
        'You are the only member: if you leave, the club is deleted, with its runs, its posts and its challenges.',
      departResponsable:
        'If you leave, the club passes to the member with the highest role, then to the longest-standing one.',
    },
    gestion: {
      metaTitre: 'Manage a club',
      titre: 'Manage the club',
      lead: 'Its runs, invitations, members and settings.',
      sortie: {
        titre: 'Propose a run',
        lead: 'Members are told. The title and day can be read by anyone who can see the club; the place, time and details, by its members only.',
        bouton: 'Propose the run',
      },
      invitations: {
        titre: 'Invite people',
        lead: 'A link for you to send. It stops on the date you choose, or once all its places are taken.',
        jours: 'How long the link lasts',
        durees: { '1': 'One day', '7': 'Seven days', '30': 'Thirty days' },
        places: 'Number of people',
        bouton: 'Create the link',
        lien: 'Invitation link',
        copier: 'Copy the link',
        copie: 'Link copied.',
        aCopier: 'The link is selected: copy it.',
        enCours: 'Open invitations',
        aucune: 'No open invitation.',
        ligne: '{utilisees} of {places} · until {date}',
        par: 'Created by <pseudo></pseudo>',
        etats: { valable: 'Open', expiree: 'Expired', complete: 'Full' },
        retirer: 'Remove the invitation',
      },
      membres: {
        titre: 'Members and roles',
        lead: 'Leaders propose runs, invite people and post news. The administration also manages the club and its members.',
        vous: 'you',
        gerer: 'Role and removal',
        role: 'Role',
        enregistrer: 'Save the role',
        retirer: 'Remove from the club',
        retirerTexte:
          'This person leaves the club and cannot come back, even if invited, until the removal is lifted. They are told about it.',
      },
      exclus: {
        titre: 'People removed',
        lead: 'They cannot come back to the club until their removal is lifted.',
        ligne: 'Removed on {date}',
        lever: 'Lift the removal',
      },
      reglages: {
        titre: 'Settings',
        adresse: 'The page’s address stays the same even if the name changes: links already shared still work.',
      },
      supprimer: {
        titre: 'Delete the club',
        texte: 'Deleting is final: the club’s members, runs, news and challenges go with it.',
      },
    },
    invitation: {
      metaTitre: 'Club invitation',
      kicker: 'You are invited',
      titre: 'Club invitation',
      titreClub: 'Join <nom></nom>',
      lead: 'Opening this link commits you to nothing: the choice is yours.',
      visible: 'If you join, club members see your username, and you see the place and time of the runs.',
      visiteur: 'Create a free account or sign in: you will come back to this invitation.',
      accepter: 'Join the club',
      deja: 'You are already a member of this club.',
      ouvrir: 'Open the club',
      expiree: 'This invitation has expired. Ask the club for a new link.',
      complete: 'All the places on this invitation are taken. Ask the club for a new link.',
      inconnue: 'This invitation has expired or was removed. Ask the club for a new link.',
      clubs: 'See the clubs',
    },
    sortie: {
      kicker: 'Club run',
      faits: { depart: 'Start', lieu: 'Meeting place', heure: 'Local time', club: 'Run by' },
      annulee: 'This run is cancelled.',
      commencee: 'This run has started: replies are closed.',
      question: 'Are you going?',
      reponses: { oui: 'Yes', 'peut-etre': 'Maybe', non: 'No' },
      changer: 'You can change your mind until the start. A reply only says you plan to come: nobody checks it.',
      qui: 'Who is coming',
      personne: 'No reply yet.',
      oui: { un: '{n} person going', plusieurs: '{n} people going' },
      peutEtre: { un: '{n} person may go', plusieurs: '{n} people may go' },
      non: { un: '{n} person not going', plusieurs: '{n} people not going' },
      prudence:
        'This run is organized by a member, not by the site’s team. Meet in a public place, and tell someone close to you if you do not know anyone there.',
      modifier: 'Edit the run',
      modifierLead: 'The people expected are told if the place, day or time changes.',
      enregistrer: 'Save the run',
      annuler: 'Cancel the run',
      annulerTexte:
        'People who answered yes or maybe are told. A cancelled run cannot be reopened: propose another one instead.',
      supprimer: 'Delete the run',
      supprimerTexte: 'Deleting is final: the replies go with it.',
    },
    espace: {
      titre: 'My clubs',
      aucune: 'No run planned in your clubs.',
      invitation: 'Run together, at a set time: join a club, or create your own.',
      voir: 'See the clubs',
      avis: { un: '{n} unread notification', plusieurs: '{n} unread notifications' },
      lireAvis: 'Read my notifications',
    },
  },
});
