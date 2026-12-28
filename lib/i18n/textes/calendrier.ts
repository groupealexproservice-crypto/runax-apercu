/** Textes du calendrier de l'athlète (Mon espace), par langue. Titres et lieux sont montrés tels qu'écrits. */
import type { ConflitDeSaison } from '@/lib/domain/saison';
import type { Formes } from '../remplir';
import { textesParLangue } from '../typographie';

type Regle = ConflitDeSaison<unknown, unknown>['regle'];

interface TextesCalendrier {
  metaTitre: string;
  titre: string;
  lead: string;
  vide: string;
  liens: string;
  objectifNeuf: string;
  plans: string;
  evenements: string;
  clubs: string;
  laboratoire: string;
  /** Ce qui se contredit : le titre et l'explication de chaque règle (lib/domain/saison.ts). */
  verifier: {
    titre: string;
    regles: Record<Regle, { titre: string; texte: string }>;
    /** Ce que la page compare, et ce qu'elle ne compare pas. */
    methode: { titre: string; texte: string; limite: string };
  };
  saison: {
    titre: string;
    aucun: string;
    /** Marques « {debut} » et « {fin} ». */
    avant: string;
    /** La semaine d'avant a commencé. */
    dIci: string;
    seances: Formes;
    /** Après le nombre de séances ; marque « {n} ». */
    dures: Formes;
    rien: string;
  };
  jours: { titre: string; suite: Formes };
  course: string;
  but: string;
  courseLigne: string;
  objectif: string;
  seance: string;
  dure: string;
  minutes: string;
  /** Accueil : un plan est placé, mais il se repose aujourd'hui. */
  jourSansSeance: string;
  sortieClub: string;
  evenement: string;
  annule: string;
  peutEtre: string;
  heure: string;
  programme: { titre: string; texte: string; lien: string };
  note: string;
}

export const textesCalendrier = textesParLangue<TextesCalendrier>({
  fr: {
    metaTitre: 'Calendrier',
    titre: 'Votre calendrier',
    lead: 'Vos objectifs, les séances de vos plans et les événements où vous avez dit venir.',
    vide: 'Rien de prévu pour l’instant.',
    liens: 'Ajouter une date',
    objectifNeuf: 'Fixer un objectif',
    plans: 'Placer un plan',
    evenements: 'Voir les événements',
    clubs: 'Voir les clubs',
    laboratoire: 'Prévoir une séance ou une course',
    verifier: {
      titre: 'À vérifier',
      regles: {
        memeJour: {
          titre: 'Plusieurs courses le même jour',
          texte: 'Vos objectifs gardent ces courses à la même date.',
        },
        veille: {
          titre: 'Séance dure la veille d’une course A',
          texte: 'Cette séance tombe la veille d’une course que vous avez notée A.',
        },
        jour: {
          titre: 'Séance dure le jour d’une course',
          texte: 'Cette séance tombe le jour où vous courez.',
        },
      },
      methode: {
        titre: 'Ce que cette page compare',
        texte:
          'Les dates de vos courses et de vos séances, avec trois règles : plusieurs courses le même jour, une séance dure la veille d’une course A, une séance dure le jour d’une course. Une séance est dure quand votre plan la donne ainsi : répétitions, seuil, côtes ou sortie longue.',
        limite:
          'Une séance prévue dans le laboratoire ne dit pas sa nature : elle n’est pas comparée. Rien n’est changé dans vos plans, c’est à vous de décider.',
      },
    },
    saison: {
      titre: 'Vos objectifs',
      aucun: 'Aucun objectif à venir.',
      avant: 'La semaine d’avant, du {debut} au {fin} :',
      dIci: 'D’ici là :',
      seances: { un: '{n} séance prévue', plusieurs: '{n} séances prévues' },
      dures: { un: 'dont {n} dure', plusieurs: 'dont {n} dures' },
      rien: 'aucune séance prévue',
    },
    jours: {
      titre: 'Jour par jour',
      suite: { un: 'Plus tard : {n} autre jour', plusieurs: 'Plus tard : {n} autres jours' },
    },
    course: 'Course',
    but: 'But personnel',
    courseLigne: '{km} km',
    objectif: 'objectif {temps}',
    seance: 'Séance prévue',
    dure: 'séance dure',
    minutes: '{n} min',
    jourSansSeance: 'Votre calendrier n’a aucune séance aujourd’hui.',
    sortieClub: 'Sortie du club {club}',
    evenement: 'Événement',
    annule: 'Annulé',
    peutEtre: 'Peut-être',
    heure: '{heure}, heure de {ville}',
    programme: {
      titre: 'Programme de votre coach',
      texte: 'Il est écrit en texte libre, sans dates : ses séances ne se placent pas ici.',
      lien: 'Lire le programme',
    },
    note: 'Ce calendrier réunit vos dates déjà enregistrées. Il n’inscrit à aucune course et ne confirme rien auprès d’un organisateur.',
  },
  en: {
    metaTitre: 'Calendar',
    titre: 'Your calendar',
    lead: 'Your goals, the sessions of your plans, and the events you said you would attend.',
    vide: 'Nothing planned yet.',
    liens: 'Add a date',
    objectifNeuf: 'Set a goal',
    plans: 'Place a plan',
    evenements: 'See events',
    clubs: 'See clubs',
    laboratoire: 'Plan a session or a race',
    verifier: {
      titre: 'To check',
      regles: {
        memeJour: {
          titre: 'Several races on the same day',
          texte: 'Your goals keep these races on the same date.',
        },
        veille: {
          titre: 'Hard session on the eve of an A race',
          texte: 'This session falls on the day before a race you marked A.',
        },
        jour: {
          titre: 'Hard session on a race day',
          texte: 'This session falls on the day you race.',
        },
      },
      methode: {
        titre: 'What this page compares',
        texte:
          'The dates of your races and sessions, with three rules: several races on the same day, a hard session on the eve of an A race, a hard session on a race day. A session is hard when your plan says so: repetitions, threshold, hills or long run.',
        limite:
          'A session planned in the lab does not say what it is: it is not compared. Nothing is changed in your plans, the decision is yours.',
      },
    },
    saison: {
      titre: 'Your goals',
      aucun: 'No upcoming goal.',
      avant: 'The week before, from {debut} to {fin}:',
      dIci: 'Until then:',
      seances: { un: '{n} planned session', plusieurs: '{n} planned sessions' },
      dures: { un: 'including {n} hard one', plusieurs: 'including {n} hard ones' },
      rien: 'no planned session',
    },
    jours: {
      titre: 'Day by day',
      suite: { un: 'Later: {n} more day', plusieurs: 'Later: {n} more days' },
    },
    course: 'Race',
    but: 'Personal goal',
    courseLigne: '{km} km',
    objectif: 'goal {temps}',
    seance: 'Planned session',
    dure: 'hard session',
    minutes: '{n} min',
    jourSansSeance: 'Your calendar has no session today.',
    sortieClub: '{club} club run',
    evenement: 'Event',
    annule: 'Cancelled',
    peutEtre: 'Maybe',
    heure: '{heure}, {ville} time',
    programme: {
      titre: 'Your coach’s programme',
      texte: 'It is written as free text, without dates: its sessions cannot be placed here.',
      lien: 'Read the programme',
    },
    note: 'This calendar gathers dates you already saved. It does not enter you in any race or confirm anything with an organizer.',
  },
});
