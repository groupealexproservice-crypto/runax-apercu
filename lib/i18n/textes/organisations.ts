import { textesParLangue } from '@/lib/i18n/typographie';

/**
 * Textes de l'espace des organisations (docs/organisations.md) : la page qui dit qu'il n'est pas ouvert, et les refus du
 * serveur. Les écrans de gestion n'existent pas encore.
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
          'Les écrans pour créer et gérer une organisation.',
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
          'The screens to create and manage an organisation.',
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
    },
  },
});
