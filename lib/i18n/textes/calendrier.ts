/** Textes du calendrier de l'athlète (Mon espace), par langue. Titres et lieux sont montrés tels qu'écrits. */
import type { Locale } from '../locales';

interface TextesCalendrier {
  metaTitre: string;
  titre: string;
  lead: string;
  vide: string;
  liens: string;
  evenements: string;
  clubs: string;
  laboratoire: string;
  course: string;
  courseLigne: string;
  objectif: string;
  seance: string;
  sortieClub: string;
  evenement: string;
  annule: string;
  peutEtre: string;
  heure: string;
  note: string;
}

export const textesCalendrier: Record<Locale, TextesCalendrier> = {
  fr: {
    metaTitre: 'Calendrier',
    titre: 'Votre calendrier',
    lead: 'Votre course visée, vos séances prévues, et les événements où vous avez dit venir.',
    vide: 'Rien de prévu pour l’instant.',
    liens: 'Ajouter une date',
    evenements: 'Voir les événements',
    clubs: 'Voir les clubs',
    laboratoire: 'Prévoir une séance ou une course',
    course: 'Course visée',
    courseLigne: '{km} km',
    objectif: 'objectif {temps}',
    seance: 'Séance prévue',
    sortieClub: 'Sortie du club {club}',
    evenement: 'Événement',
    annule: 'Annulé',
    peutEtre: 'Peut-être',
    heure: '{heure}, heure de {ville}',
    note: 'Ce calendrier réunit vos dates déjà enregistrées. Il n’inscrit à aucune course et ne confirme rien auprès d’un organisateur.',
  },
  en: {
    metaTitre: 'Calendar',
    titre: 'Your calendar',
    lead: 'Your target race, your planned sessions, and the events you said you would attend.',
    vide: 'Nothing planned yet.',
    liens: 'Add a date',
    evenements: 'See events',
    clubs: 'See clubs',
    laboratoire: 'Plan a session or a race',
    course: 'Target race',
    courseLigne: '{km} km',
    objectif: 'goal {temps}',
    seance: 'Planned session',
    sortieClub: '{club} club run',
    evenement: 'Event',
    annule: 'Cancelled',
    peutEtre: 'Maybe',
    heure: '{heure}, {ville} time',
    note: 'This calendar gathers dates you already saved. It does not enter you in any race or confirm anything with an organizer.',
  },
};
