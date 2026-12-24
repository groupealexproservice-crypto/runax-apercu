/**
 * Textes des clubs, challenges et événements (#141), par langue. Même type dans les deux langues ;
 * tests/unit/langues.test.ts vérifie la même forme et les mêmes marques. Noms, titres, lieux et descriptions sont
 * montrés tels que leur créateur les a écrits ; les refus sont dans messages/*.json (« social »). Aucun membre, aucun
 * rang et aucun événement n'est inventé. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesSocial {
  communaute: string;
  champs: {
    nom: string;
    titre: string;
    description: string;
    lieu: string;
    date: string;
    debut: string;
    fin: string;
    club: string;
    sansClub: string;
    /** Marque « {max} ». */
    nomIndice: string;
    /** Marque « {max} ». */
    descriptionIndice: string;
  };
  aucuneDescription: string;
  classement: string;
  /** Marques « {pseudo} », « {km} » et « {n} ». */
  rang: Formes;
  modifierTitre: string;
  enregistrer: string;
  supprimerBouton: string;
  /** Avertissement avant une suppression. */
  supprimerAvertissement: string;
  clubs: {
    metaTitre: string;
    titre: string;
    lead: string;
    aucun: string;
    creer: string;
    bouton: string;
    kicker: string;
    /** Marque « {n} ». */
    membres: Formes;
    classementLead: string;
    aucuneSortie: string;
    rejoindre: string;
    quitter: string;
    departSeul: string;
    departCreateur: string;
    supprimer: string;
    supprimerAvertissement: string;
  };
  challenges: {
    metaTitre: string;
    titre: string;
    /** Balise « <lien> » : /challenges. */
    collectifs: string;
    lead: string;
    aucun: string;
    creer: string;
    bouton: string;
    kicker: string;
    /** Marques « {debut} » et « {fin} ». */
    periode: string;
    /** Marque « {n} ». */
    participants: Formes;
    aucuneSortie: string;
    rejoindre: string;
    quitter: string;
    supprimer: string;
  };
  evenements: {
    metaTitre: string;
    titre: string;
    lead: string;
    aucun: string;
    creer: string;
    bouton: string;
    kicker: string;
    /** Marques « {lieu} » et « {date} ». */
    ligne: string;
    /** Marque « {n} ». */
    inscriptions: Formes;
    gratuit: string;
    rejoindre: string;
    quitter: string;
    supprimer: string;
  };
}

export const textesSocial = textesParLangue<TextesSocial>({
  fr: {
    communaute: 'Communauté',
    champs: {
      nom: 'Nom',
      titre: 'Titre',
      description: 'Description (facultatif)',
      lieu: 'Lieu',
      date: 'Date',
      debut: 'Début',
      fin: 'Fin',
      club: 'Club',
      sansClub: 'Sans club',
      nomIndice: 'De 3 à {max} caractères. Le nom du site est réservé.',
      descriptionIndice: 'Jusqu’à {max} caractères.',
    },
    aucuneDescription: 'Aucune description.',
    classement: 'Classement',
    rang: { un: '{pseudo} · {km} km · {n} sortie', plusieurs: '{pseudo} · {km} km · {n} sorties' },
    modifierTitre: 'Modifier ou supprimer',
    enregistrer: 'Enregistrer les modifications',
    supprimerBouton: 'Supprimer définitivement',
    supprimerAvertissement: 'La suppression est définitive : les inscriptions partent avec.',
    clubs: {
      metaTitre: 'Clubs',
      titre: 'Clubs',
      lead: 'Un club ne compte que les sorties que chaque membre a choisi de partager. Aucun classement n’est inventé.',
      aucun: 'Aucun club pour l’instant. Le premier club apparaîtra quand un membre le créera.',
      creer: 'Créer un club',
      bouton: 'Créer le club',
      kicker: 'Club',
      membres: { un: '{n} membre.', plusieurs: '{n} membres.' },
      classementLead:
        'Le classement des 28 derniers jours ne compte que les courses à pied partagées avec les membres, chacune une fois.',
      aucuneSortie: 'Aucune course partagée par les membres sur cette période.',
      rejoindre: 'Rejoindre le club',
      quitter: 'Quitter le club',
      departSeul: 'Vous êtes le seul membre : en partant, le club et ses challenges sont supprimés.',
      departCreateur: 'En partant, le club passe au membre le plus ancien, qui en devient responsable.',
      supprimer: 'Supprimer le club',
      supprimerAvertissement:
        'La suppression est définitive : les membres, les challenges du club et leurs inscriptions partent avec.',
    },
    challenges: {
      metaTitre: 'Challenges entre membres',
      titre: 'Challenges entre membres',
      collectifs: 'L’équipe propose aussi <lien>les challenges collectifs</lien> : un total commun, sans classement.',
      lead: 'Le classement d’un challenge ne compte que les courses à pied partagées, datées dans la période.',
      aucun: 'Aucun challenge pour l’instant.',
      creer: 'Créer un challenge',
      bouton: 'Créer le challenge',
      kicker: 'Challenge',
      periode: 'Du {debut} au {fin}',
      participants: { un: '{n} participant.', plusieurs: '{n} participants.' },
      aucuneSortie: 'Aucune course partagée par les participants sur cette période.',
      rejoindre: 'Rejoindre le challenge',
      quitter: 'Quitter le challenge',
      supprimer: 'Supprimer le challenge',
    },
    evenements: {
      metaTitre: 'Événements',
      titre: 'Événements sportifs',
      lead: 'Un événement est créé par un membre. Aucun événement n’est inventé, et aucun droit d’entrée n’est encaissé.',
      aucun: 'Aucun événement publié pour l’instant.',
      creer: 'Proposer un événement',
      bouton: 'Publier l’événement',
      kicker: 'Événement',
      ligne: '{lieu} · {date}',
      inscriptions: { un: '{n} inscription.', plusieurs: '{n} inscriptions.' },
      gratuit: 'Aucun paiement n’est demandé.',
      rejoindre: 'M’inscrire',
      quitter: 'Annuler mon inscription',
      supprimer: 'Supprimer l’événement',
    },
  },
  en: {
    communaute: 'Community',
    champs: {
      nom: 'Name',
      titre: 'Title',
      description: 'Description (optional)',
      lieu: 'Place',
      date: 'Date',
      debut: 'Start',
      fin: 'End',
      club: 'Club',
      sansClub: 'No club',
      nomIndice: 'From 3 to {max} characters. The site’s name is reserved.',
      descriptionIndice: 'Up to {max} characters.',
    },
    aucuneDescription: 'No description.',
    classement: 'Ranking',
    rang: { un: '{pseudo} · {km} km · {n} run', plusieurs: '{pseudo} · {km} km · {n} runs' },
    modifierTitre: 'Edit or delete',
    enregistrer: 'Save the changes',
    supprimerBouton: 'Delete permanently',
    supprimerAvertissement: 'Deleting is final: the sign-ups go with it.',
    clubs: {
      metaTitre: 'Clubs',
      titre: 'Clubs',
      lead: 'A club only counts the runs each member chose to share. No ranking is made up.',
      aucun: 'No club yet. The first club will appear when a member creates it.',
      creer: 'Create a club',
      bouton: 'Create the club',
      kicker: 'Club',
      membres: { un: '{n} member.', plusieurs: '{n} members.' },
      classementLead: 'The ranking for the last 28 days only counts runs shared with members, each one once.',
      aucuneSortie: 'No run shared by members over this period.',
      rejoindre: 'Join the club',
      quitter: 'Leave the club',
      departSeul: 'You are the only member: if you leave, the club and its challenges are deleted.',
      departCreateur: 'If you leave, the club passes to the longest-standing member, who becomes responsible for it.',
      supprimer: 'Delete the club',
      supprimerAvertissement: 'Deleting is final: the members, the club’s challenges and their sign-ups go with it.',
    },
    challenges: {
      metaTitre: 'Member challenges',
      titre: 'Member challenges',
      collectifs: 'The team also runs <lien>group challenges</lien>: a shared total, with no ranking.',
      lead: 'A challenge’s ranking only counts shared runs dated within the period.',
      aucun: 'No challenge yet.',
      creer: 'Create a challenge',
      bouton: 'Create the challenge',
      kicker: 'Challenge',
      periode: 'From {debut} to {fin}',
      participants: { un: '{n} participant.', plusieurs: '{n} participants.' },
      aucuneSortie: 'No run shared by participants over this period.',
      rejoindre: 'Join the challenge',
      quitter: 'Leave the challenge',
      supprimer: 'Delete the challenge',
    },
    evenements: {
      metaTitre: 'Events',
      titre: 'Sports events',
      lead: 'An event is created by a member. No event is made up, and no entry fee is collected.',
      aucun: 'No event published yet.',
      creer: 'Propose an event',
      bouton: 'Publish the event',
      kicker: 'Event',
      ligne: '{lieu} · {date}',
      inscriptions: { un: '{n} sign-up.', plusieurs: '{n} sign-ups.' },
      gratuit: 'No payment is requested.',
      rejoindre: 'Sign me up',
      quitter: 'Cancel my sign-up',
      supprimer: 'Delete the event',
    },
  },
});
