import type { GesteOrganisation, RoleOrganisation } from '@/lib/domain/organisations';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

/**
 * Textes de l'espace des organisations (docs/organisations.md) : la page qui dit qu'il n'est pas ouvert (`page`), les
 * écrans de l'espace ouvert, les réponses aux gestes et les refus du serveur. Les gestes de l'équipe sont en français
 * seulement, dans leur page (app/administration/organisations).
 */
interface TextesOrganisations {
  page: {
    metaTitre: string;
    description: string;
    kicker: string;
    lead: string;
    prevu: { titre: string; points: readonly string[] };
    jamais: { titre: string; texte: string; connait: string };
    avant: { titre: string; points: readonly string[] };
    /** Pages qui existent déjà, chacune avec son lien. */
    maintenant: { titre: string; liens: readonly { href: string; libelle: string; texte: string }[] };
  };
  /** Chaque rôle, et ce qu'il permet. */
  roles: Record<RoleOrganisation, { nom: string; permet: string }>;
  /** Ce qu'une organisation connaît d'une personne : écrit avant « Accepter », puis sur la page de l'organisation. */
  voit: { titre: string; connait: string; jamais: string; partage: string; journal: string };
  /** /organisations, une fois l'espace ouvert. */
  accueil: {
    description: string;
    kicker: string;
    lead: string;
    /** <lien> : la connexion. */
    visiteur: string;
    creation: string;
    roles: string;
    invitations: {
      titre: string;
      aucune: string;
      role: string;
      echeance: string;
      accepter: string;
      refuser: string;
      refus: string;
      /** <lien> : la page où demander un nouveau lien de confirmation. */
      confirmer: string;
      /** Sur la page des notifications. <lien> : /organisations. */
      rappel: Formes;
    };
    miennes: { titre: string; aucune: string; ligne: string; suspendue: string };
    fermees: { titre: string; texte: string };
  };
  /** /organisations/[id]. */
  detail: {
    metaTitre: string;
    lead: string;
    administration: { titre: string; liste: string; personne: string };
    membres: {
      titre: string;
      effectif: Formes;
      vous: string;
      ligne: string;
      gerer: string;
      role: string;
      enregistrer: string;
      retirer: string;
      retirerTexte: string;
    };
    inviter: { titre: string; lead: string; pseudo: string; role: string; bouton: string };
    attente: { titre: string; aucune: string; ligne: string; retirer: string };
    nom: { titre: string; label: string; bouton: string };
    journal: {
      titre: string;
      lead: string;
      aucun: string;
      gestes: Record<GesteOrganisation, string>;
      supprime: string;
    };
    depart: { titre: string; texte: string; seul: string; bloque: string; bouton: string };
  };
  /** Réponses aux gestes réussis. */
  reponses: {
    bienvenue: string;
    parti: string;
    refusee: string;
    invitee: string;
    invitationRetiree: string;
    role: string;
    retiree: string;
    nom: string;
  };
  refus: {
    ferme: string;
    inconnue: string;
    droit: string;
    personne: string;
    deja: string;
    invitation: string;
    complet: string;
    membre: string;
    dernier: string;
    administree: string;
    nom: string;
    reserve: string;
    limite: string;
  };
}

export const textesOrganisations = textesParLangue<TextesOrganisations>({
  fr: {
    page: {
      metaTitre: 'Organisations',
      description:
        'L’espace des organisations n’est pas ouvert. Ce qu’il fera, ce qu’il ne montrera jamais, et ce qu’un groupe peut déjà faire.',
      kicker: 'Pas encore ouvert',
      lead: 'Cet espace n’est pas ouvert. Aucune organisation n’y est inscrite, et cette page ne recueille rien.',
      prevu: {
        titre: 'Ce qu’il fera',
        points: [
          'Une entreprise, une école ou une fédération y réunit des personnes, invitées une par une.',
          'Personne n’y entre sans avoir accepté, et chacun peut partir.',
          'Trois rôles : administrer, gérer les invitations, être membre. La dernière personne qui administre confie ce rôle avant de partir.',
        ],
      },
      jamais: {
        titre: 'Ce qu’une organisation ne verra jamais',
        texte: 'Votre journal, vos données de santé, vos messages et votre suivi avec un coach.',
        connait: 'Elle ne connaîtra que votre pseudo, votre rôle et la date de votre arrivée.',
      },
      avant: {
        titre: 'Ce qui manque avant l’ouverture',
        points: [
          'Un contrat type et une relecture juridique.',
          'Une revue de sécurité, par une personne qui n’a pas écrit cet espace.',
          'La décision d’ouvrir, avec un premier besoin réel.',
        ],
      },
      maintenant: {
        titre: 'Ce qu’un groupe peut déjà faire',
        liens: [
          {
            href: '/clubs',
            libelle: 'Former un club',
            texte: 'Public, réservé aux membres ou privé, sur invitation. Il faut un compte.',
          },
          {
            href: '/challenges',
            libelle: 'Suivre les challenges collectifs',
            texte: 'Un total commun, sans classement. Gratuit.',
          },
          {
            href: '/partenaires',
            libelle: 'Soutenir un challenge',
            texte: 'Pour une marque, avec un accord signé d’abord.',
          },
        ],
      },
    },
    roles: {
      administration: {
        nom: 'Administration',
        permet: 'Inviter et retirer des personnes, donner les rôles, changer le nom, lire le journal des gestes.',
      },
      gestion: { nom: 'Gestion', permet: 'Voir les membres, inviter et retirer un membre.' },
      membre: {
        nom: 'Membre',
        permet: 'En faire partie. Un membre ne voit que les pseudos de ceux qui administrent.',
      },
    },
    voit: {
      titre: 'Ce qu’une organisation voit de vous',
      connait: 'Votre pseudo, votre rôle et votre date d’arrivée.',
      jamais: 'Aucun entraînement, aucune donnée de santé, aucun message, aucun suivi avec un coach.',
      partage: 'Une sortie que vous partagez avec les membres du site reste visible pour eux tous, comme avant.',
      journal: 'Son administration garde douze mois la trace des invitations, des arrivées, des rôles et des départs.',
    },
    accueil: {
      description:
        'Les organisations réunissent des personnes invitées une par une. Ce qu’elles voient de vous, et ce qu’elles ne voient jamais.',
      kicker: 'Sur invitation',
      lead: 'Une entreprise, une école ou une fédération y réunit des personnes, invitées une par une. Personne n’y entre sans avoir accepté.',
      visiteur: '<lien>Connectez-vous</lien> pour voir vos invitations et vos organisations.',
      creation: `L’équipe ${MARQUE} crée chaque organisation.`,
      roles: 'Trois rôles',
      invitations: {
        titre: 'Vos invitations',
        aucune: 'Aucune invitation en attente.',
        role: 'Rôle proposé : {role}.',
        echeance: 'Valable jusqu’au {date}.',
        accepter: 'Accepter',
        refuser: 'Refuser',
        refus: 'Refuser efface cette invitation. Aucun avis n’est envoyé.',
        confirmer:
          'Pour accepter, ouvrez d’abord le lien reçu par courriel, puis revenez ici. <lien>Recevoir un nouveau lien</lien>',
        rappel: {
          un: 'Une organisation vous invite. <lien>Voir l’invitation</lien>',
          plusieurs: '{n} organisations vous invitent. <lien>Voir les invitations</lien>',
        },
      },
      miennes: {
        titre: 'Vos organisations',
        aucune: 'Vous ne faites partie d’aucune organisation.',
        ligne: '{role}, depuis le {date}',
        suspendue: 'Votre accès est suspendu. Pour revenir, il faut une nouvelle invitation.',
      },
      fermees: {
        titre: 'Organisations fermées',
        texte: 'Plus personne ne les lit. Vous pouvez encore les quitter.',
      },
    },
    detail: {
      metaTitre: 'Votre organisation',
      lead: 'Votre rôle : {role}, depuis le {date}.',
      administration: {
        titre: 'Qui l’administre',
        liste: '{noms}.',
        personne: 'Personne pour l’instant.',
      },
      membres: {
        titre: 'Membres',
        effectif: { un: '{n} personne', plusieurs: '{n} personnes' },
        vous: 'vous',
        ligne: '{role}, depuis le {date}',
        gerer: 'Gérer',
        role: 'Rôle',
        enregistrer: 'Enregistrer le rôle',
        retirer: 'Retirer de l’organisation',
        retirerTexte: 'Cette personne n’en fera plus partie. Pour revenir, il lui faudra une nouvelle invitation.',
      },
      inviter: {
        titre: 'Inviter une personne',
        lead: 'L’invitation est au nom d’un compte et vaut {n} jours. Aucun courriel ne part : dites à cette personne d’ouvrir sa page Organisations.',
        pseudo: 'Pseudo de la personne',
        role: 'Rôle proposé',
        bouton: 'Inviter',
      },
      attente: {
        titre: 'Invitations en attente',
        aucune: 'Aucune invitation en attente.',
        ligne: '{role}, valable jusqu’au {date}',
        retirer: 'Retirer l’invitation',
      },
      nom: { titre: 'Nom de l’organisation', label: 'Nom', bouton: 'Enregistrer le nom' },
      journal: {
        titre: 'Journal des gestes',
        lead: 'Douze mois, du plus récent au plus ancien. Un refus n’y est jamais écrit.',
        aucun: 'Aucun geste pour l’instant.',
        gestes: {
          invitation: 'Invitation : {cible}, par {acteur}. Rôle : {role}.',
          'invitation-retiree': 'Invitation retirée : {cible}, par {acteur}.',
          arrivee: 'Arrivée : {cible}. Rôle : {role}.',
          role: 'Rôle changé : {cible}, par {acteur}. Nouveau rôle : {role}.',
          depart: 'Départ : {cible}.',
          retrait: 'Retrait : {cible}, par {acteur}.',
          nom: 'Nom changé, par {acteur}.',
        },
        supprime: 'compte supprimé',
      },
      depart: {
        titre: 'Partir',
        texte:
          'Vous n’en ferez plus partie. Pour revenir, il faudra une nouvelle invitation. Votre départ reste douze mois au journal de l’organisation.',
        seul: 'Vous en êtes la dernière personne : après votre départ, elle restera vide.',
        bloque: 'Personne d’autre n’administre cette organisation. Donnez ce rôle à quelqu’un avant de partir.',
        bouton: 'Quitter l’organisation',
      },
    },
    reponses: {
      bienvenue: 'Vous faites maintenant partie de cette organisation.',
      parti: 'Vous avez quitté l’organisation.',
      refusee: 'Invitation refusée.',
      invitee: 'Invitation enregistrée. Dites à cette personne d’ouvrir sa page Organisations.',
      invitationRetiree: 'Invitation retirée.',
      role: 'Rôle enregistré.',
      retiree: 'Cette personne ne fait plus partie de l’organisation.',
      nom: 'Nom enregistré.',
    },
    refus: {
      ferme: 'L’espace des organisations n’est pas ouvert.',
      inconnue: 'Cette organisation est introuvable.',
      droit: 'Votre rôle ne permet pas ce geste.',
      personne: 'Aucun compte ne peut être invité sous ce pseudo.',
      deja: 'Cette personne est déjà membre.',
      invitation: 'Cette invitation n’est plus valable.',
      complet: 'Cette organisation n’a plus de place.',
      membre: 'Cette personne n’est pas membre.',
      dernier: 'Personne d’autre n’administre cette organisation. Confiez d’abord ce rôle.',
      administree: 'Quelqu’un administre déjà cette organisation.',
      nom: 'Le nom compte de 2 à 80 caractères.',
      reserve: 'Ce nom reprend le nom du site, qui lui est réservé. Choisissez-en un autre.',
      limite: 'Beaucoup de gestes en peu de temps. Réessayez dans une heure.',
    },
  },
  en: {
    page: {
      metaTitre: 'Organisations',
      description:
        'The organisations space is not open. What it will do, what it will never show, and what a group can already do.',
      kicker: 'Not open yet',
      lead: 'This space is not open. No organisation is registered in it, and this page collects nothing.',
      prevu: {
        titre: 'What it will do',
        points: [
          'A company, a school or a federation brings people together, invited one by one.',
          'No one joins without accepting, and anyone can leave.',
          'Three roles: administer, manage invitations, be a member. The last person who administers hands over that role before leaving.',
        ],
      },
      jamais: {
        titre: 'What an organisation will never see',
        texte: 'Your log, your health data, your messages and your work with a coach.',
        connait: 'It will only know your username, your role and the date you joined.',
      },
      avant: {
        titre: 'What is missing before it opens',
        points: [
          'A standard contract and a legal review.',
          'A security review, by someone who did not write this space.',
          'The decision to open, with a first real need.',
        ],
      },
      maintenant: {
        titre: 'What a group can already do',
        liens: [
          {
            href: '/clubs',
            libelle: 'Form a club',
            texte: 'Public, for members only, or private by invitation. You need an account.',
          },
          {
            href: '/challenges',
            libelle: 'Follow the group challenges',
            texte: 'A shared total, with no ranking. Free.',
          },
          {
            href: '/partenaires',
            libelle: 'Support a challenge',
            texte: 'For a brand, with a signed agreement first.',
          },
        ],
      },
    },
    roles: {
      administration: {
        nom: 'Administration',
        permet: 'Invite and remove people, give roles, change the name, read the activity log.',
      },
      gestion: { nom: 'Management', permet: 'See the members, invite and remove a member.' },
      membre: {
        nom: 'Member',
        permet: 'Be part of it. A member only sees the usernames of those who administer.',
      },
    },
    voit: {
      titre: 'What an organisation sees about you',
      connait: 'Your username, your role and the date you joined.',
      jamais: 'No training, no health data, no messages, no work with a coach.',
      partage: 'A run you share with the members of the site stays visible to all of them, as before.',
      journal: 'Its administration keeps a record of invitations, arrivals, roles and departures for twelve months.',
    },
    accueil: {
      description:
        'Organisations bring together people invited one by one. What they see about you, and what they never see.',
      kicker: 'By invitation',
      lead: 'A company, a school or a federation brings people together, invited one by one. No one joins without accepting.',
      visiteur: '<lien>Sign in</lien> to see your invitations and your organisations.',
      creation: `The ${MARQUE} team creates each organisation.`,
      roles: 'Three roles',
      invitations: {
        titre: 'Your invitations',
        aucune: 'No pending invitation.',
        role: 'Proposed role: {role}.',
        echeance: 'Valid until {date}.',
        accepter: 'Accept',
        refuser: 'Decline',
        refus: 'Declining deletes this invitation. No notice is sent.',
        confirmer:
          'To accept, first open the link we sent you by email, then come back here. <lien>Get a new link</lien>',
        rappel: {
          un: 'An organisation invites you. <lien>See the invitation</lien>',
          plusieurs: '{n} organisations invite you. <lien>See the invitations</lien>',
        },
      },
      miennes: {
        titre: 'Your organisations',
        aucune: 'You are not part of any organisation.',
        ligne: '{role}, since {date}',
        suspendue: 'Your access is suspended. To come back, you need a new invitation.',
      },
      fermees: {
        titre: 'Closed organisations',
        texte: 'No one can read them any more. You can still leave them.',
      },
    },
    detail: {
      metaTitre: 'Your organisation',
      lead: 'Your role: {role}, since {date}.',
      administration: {
        titre: 'Who administers it',
        liste: '{noms}.',
        personne: 'No one for now.',
      },
      membres: {
        titre: 'Members',
        effectif: { un: '{n} person', plusieurs: '{n} people' },
        vous: 'you',
        ligne: '{role}, since {date}',
        gerer: 'Manage',
        role: 'Role',
        enregistrer: 'Save the role',
        retirer: 'Remove from the organisation',
        retirerTexte: 'This person will no longer be part of it. To come back, they will need a new invitation.',
      },
      inviter: {
        titre: 'Invite a person',
        lead: 'The invitation is in the name of an account and lasts {n} days. No email is sent: tell this person to open their Organisations page.',
        pseudo: 'Username of the person',
        role: 'Proposed role',
        bouton: 'Invite',
      },
      attente: {
        titre: 'Pending invitations',
        aucune: 'No pending invitation.',
        ligne: '{role}, valid until {date}',
        retirer: 'Withdraw the invitation',
      },
      nom: { titre: 'Name of the organisation', label: 'Name', bouton: 'Save the name' },
      journal: {
        titre: 'Activity log',
        lead: 'Twelve months, most recent first. A declined invitation is never written here.',
        aucun: 'Nothing yet.',
        gestes: {
          invitation: 'Invitation: {cible}, by {acteur}. Role: {role}.',
          'invitation-retiree': 'Invitation withdrawn: {cible}, by {acteur}.',
          arrivee: 'Arrival: {cible}. Role: {role}.',
          role: 'Role changed: {cible}, by {acteur}. New role: {role}.',
          depart: 'Departure: {cible}.',
          retrait: 'Removal: {cible}, by {acteur}.',
          nom: 'Name changed, by {acteur}.',
        },
        supprime: 'deleted account',
      },
      depart: {
        titre: 'Leave',
        texte:
          'You will no longer be part of it. To come back, you will need a new invitation. Your departure stays in the log of the organisation for twelve months.',
        seul: 'You are the last person in it: once you leave, it will be empty.',
        bloque: 'No one else administers this organisation. Give that role to someone before you leave.',
        bouton: 'Leave the organisation',
      },
    },
    reponses: {
      bienvenue: 'You are now part of this organisation.',
      parti: 'You have left the organisation.',
      refusee: 'Invitation declined.',
      invitee: 'Invitation saved. Tell this person to open their Organisations page.',
      invitationRetiree: 'Invitation withdrawn.',
      role: 'Role saved.',
      retiree: 'This person is no longer part of the organisation.',
      nom: 'Name saved.',
    },
    refus: {
      ferme: 'The organisations space is not open.',
      inconnue: 'This organisation cannot be found.',
      droit: 'Your role does not allow this.',
      personne: 'No account can be invited under this username.',
      deja: 'This person is already a member.',
      invitation: 'This invitation is no longer valid.',
      complet: 'This organisation has no places left.',
      membre: 'This person is not a member.',
      dernier: 'No one else administers this organisation. Give that role to someone first.',
      administree: 'Someone already administers this organisation.',
      nom: 'The name has 2 to 80 characters.',
      reserve: 'This name uses the name of the site, which is reserved for it. Choose another one.',
      limite: 'Too many actions in a short time. Try again in an hour.',
    },
  },
});
