/**
 * Textes des rapports du laboratoire et de deux périodes côte à côte. Même forme dans les deux langues. Un rapport se lit
 * aussi par le coach : le contenu n'y dit jamais « vous ». Aucune promesse, aucun avis médical.
 */
import { textesParLangue } from '@/lib/i18n/typographie';
import type { ReserveBlocs } from '@/lib/performance-lab/blocs';

interface Accord {
  un: string;
  plusieurs: string;
}

export type NatureAffichee = 'mesuree' | 'declaree' | 'mixte' | 'estimee';

export type LigneDeBloc =
  | 'distance'
  | 'courses'
  | 'dureeCourse'
  | 'plusLongue'
  | 'seances'
  | 'duree'
  | 'declarees'
  | 'jours'
  | 'facile'
  | 'soutenu'
  | 'dur'
  | 'inconnu'
  | 'charge';

interface TextesRapports {
  kicker: string;
  metaTitre: string;
  lead: string;
  /** Lien vers les rapports depuis le laboratoire. */
  lien: string;
  /** Marques « {debut} » et « {fin} ». */
  periode: string;
  natures: Record<NatureAffichee, string>;
  blocs: {
    legende: string;
    mesure: string;
    ecart: string;
    aucunEcart: string;
    lignes: Record<LigneDeBloc, string>;
    sansCharge: string;
    aide: string;
    nonComparables: string;
    reserves: Record<ReserveBlocs, string>;
  };
  liste: {
    nouveau: string;
    titre: string;
    vide: string;
    /** Marques « {debut} », « {fin} » et « {date} ». */
    ligne: string;
    sansTitre: string;
    partage: string;
    champs: {
      titre: string;
      titreIndice: string;
      debut: string;
      debutIndice: string;
      semaines: string;
      note: string;
      noteIndice: string;
    };
    semaines: Accord;
    creer: string;
  };
  rapport: {
    /** Marques « {debut} », « {fin} » et « {date} ». */
    lead: string;
    illisible: string;
    note: string;
    resume: string;
    semaines: string;
    natureSemaines: Record<'mesuree' | 'declaree' | 'mixte', string>;
    colonnes: { semaine: string; distance: string; courses: string; seances: string; charge: string };
    temps: string;
    aucunTemps: string;
    tests: string;
    aucunTest: string;
    valide: string;
    aValider: string;
    donnees: string;
    courses: Accord;
    sansEffort: Accord;
    sansTerrain: Accord;
    exclus: string;
    mention: string;
    imprimer: string;
    csv: string;
    supprimer: { titre: string; texte: string; bouton: string };
  };
  partage: {
    titre: string;
    sansCoach: string;
    /** Marque « {pseudo} ». */
    texte: string;
    partager: string;
    /** Marques « {pseudo} » et « {date} ». */
    ouvert: string;
    reprendre: string;
  };
  coach: {
    kicker: string;
    titre: string;
    lead: string;
    vide: string;
    /** Marques « {pseudo} », « {debut} », « {fin} » et « {date} ». */
    rapport: string;
    retour: string;
    /** Comparer deux périodes : « lead » a la marque « {pseudo} ». */
    periodes: { titre: string; lead: string; aide: string };
  };
  csv: {
    fichier: string;
    rapport: string;
    periode: string;
    creeLe: string;
    nature: string;
    avant: string;
    apres: string;
    km: string;
    minutes: string;
    temps: string;
    date: string;
    test: string;
  };
}

const fr: TextesRapports = {
  kicker: 'Laboratoire',
  metaTitre: 'Rapports',
  lead: 'Un rapport garde les chiffres de votre journal le jour où vous le créez. Corriger ou supprimer une sortie ensuite ne le change pas.',
  lien: 'Garder une période dans un rapport',
  periode: 'Du {debut} au {fin}',
  natures: { mesuree: 'Mesuré', declaree: 'Déclaré', mixte: 'Mesuré et déclaré', estimee: 'Estimé' },
  blocs: {
    legende: 'Les deux périodes, la plus ancienne d’abord',
    mesure: 'Mesure',
    ecart: 'Écart',
    aucunEcart: 'Aucun',
    lignes: {
      distance: 'Distance courue',
      courses: 'Courses',
      dureeCourse: 'Temps de course',
      plusLongue: 'Course la plus longue',
      seances: 'Séances de tous sports',
      duree: 'Temps de toutes les séances',
      declarees: 'Séances saisies à la main',
      jours: 'Jours sans séance',
      facile: 'Temps à effort facile (1 à 4)',
      soutenu: 'Temps à effort soutenu (5 à 7)',
      dur: 'Temps à effort dur (8 à 10)',
      inconnu: 'Temps sans effort noté',
      charge: 'Charge',
    },
    sansCharge: 'Non donnée',
    aide: 'Charge : l’effort noté de 1 à 10, multiplié par les minutes. Elle ne prédit pas une blessure. Un écart de volume n’est ni un progrès ni un recul.',
    nonComparables: 'Ces deux périodes ne se comparent pas. Aucun écart n’est donné.',
    reserves: {
      'periode-en-cours': 'L’une des deux périodes n’est pas finie.',
      'periode-vide': 'L’une des deux périodes n’a aucune séance.',
      'avant-suivi': 'L’une des deux périodes commence avant votre suivi : vous n’en lisez qu’une partie.',
      'effort-incomplet': 'Trop de séances n’ont pas d’effort noté : leur charge n’est pas donnée.',
    },
  },
  liste: {
    nouveau: 'Nouveau rapport',
    titre: 'Vos rapports',
    vide: 'Aucun rapport pour l’instant.',
    ligne: 'Du {debut} au {fin}, créé le {date}',
    sansTitre: 'Rapport du {debut} au {fin}',
    partage: 'Partagé avec votre coach',
    champs: {
      titre: 'Titre (facultatif)',
      titreIndice: 'Votre coach le lit si vous partagez le rapport.',
      debut: 'Début de la période',
      debutIndice: 'La période part du lundi de la semaine choisie.',
      semaines: 'Durée',
      note: 'Note (facultatif)',
      noteIndice: 'Pour vous seulement : votre coach ne la voit jamais. Elle s’imprime avec le rapport.',
    },
    semaines: { un: '{n} semaine', plusieurs: '{n} semaines' },
    creer: 'Créer le rapport',
  },
  rapport: {
    lead: 'Du {debut} au {fin}. Créé le {date} ; ses chiffres ne changent plus.',
    illisible: 'Le contenu de ce rapport ne peut pas être lu. Aucun chiffre n’est affiché.',
    note: 'Votre note',
    resume: 'La période et celle d’avant',
    semaines: 'Semaine par semaine',
    natureSemaines: {
      mesuree: 'Distances et séances mesurées.',
      declaree: 'Distances et séances déclarées à la main.',
      mixte: 'Distances et séances mesurées, ou déclarées à la main.',
    },
    colonnes: {
      semaine: 'Semaine du',
      distance: 'Distance',
      courses: 'Courses',
      seances: 'Séances',
      charge: 'Charge estimée',
    },
    temps: 'Meilleurs temps de la période',
    aucunTemps: 'Aucun temps sur une distance usuelle pendant cette période.',
    tests: 'Tests de la période',
    aucunTest: 'Aucun test pendant cette période.',
    valide: 'Déclaré, validé par un coach',
    aValider: 'Déclaré, pas encore validé',
    donnees: 'Sur quoi repose ce rapport',
    courses: { un: '{n} course.', plusieurs: '{n} courses.' },
    sansEffort: { un: '{n} séance sans effort noté.', plusieurs: '{n} séances sans effort noté.' },
    sansTerrain: { un: '{n} course sans terrain noté.', plusieurs: '{n} courses sans terrain noté.' },
    exclus: 'Les sorties venues de Strava et la fréquence cardiaque n’y entrent pas.',
    mention: 'Ce rapport décrit un entraînement. Il n’est ni un diagnostic ni un avis médical.',
    imprimer: 'Imprimer ou enregistrer en PDF',
    csv: 'Télécharger les chiffres (CSV)',
    supprimer: {
      titre: 'Supprimer ce rapport',
      texte: 'Il s’efface pour de bon, et votre coach ne peut plus l’ouvrir. Votre journal ne change pas.',
      bouton: 'Supprimer le rapport',
    },
  },
  partage: {
    titre: 'Partage avec votre coach',
    sansCoach: 'Aucun coach ne vous suit en ce moment. Un rapport se partage seulement avec le coach de votre suivi.',
    texte:
      '{pseudo} lira le titre et les chiffres de cette page, ceux de la période d’avant compris. Il ne verra ni votre note, ni votre fréquence cardiaque. Vous pouvez reprendre ce rapport à tout moment ; la fin du suivi ou un blocage le reprend aussi.',
    partager: 'Partager ce rapport',
    ouvert: '{pseudo} peut lire ce rapport depuis le {date}.',
    reprendre: 'Reprendre ce rapport',
  },
  coach: {
    kicker: 'Espace coach',
    titre: 'Rapports partagés',
    lead: 'Des périodes que votre athlète a choisi de vous montrer. Il peut les reprendre à tout moment.',
    vide: 'Aucun rapport partagé pour l’instant.',
    rapport: 'Partagé par {pseudo}. Du {debut} au {fin}, créé le {date} ; ses chiffres ne changent plus.',
    retour: 'Suivi de {pseudo}',
    periodes: {
      titre: 'Comparer deux périodes',
      lead: 'L’entraînement de {pseudo}, d’après ce que vous pouvez lire de son journal.',
      aide: 'Rien n’est gardé : l’adresse de cette page redonne la même comparaison tant que dure le suivi. Les sorties venues de Strava ne sont pas comptées.',
    },
  },
  csv: {
    fichier: 'runax-rapport',
    rapport: 'Rapport',
    periode: 'Période',
    creeLe: 'Créé le',
    nature: 'Nature',
    avant: 'Période d’avant',
    apres: 'Période du rapport',
    km: 'km',
    minutes: 'min',
    temps: 'Temps',
    date: 'Date',
    test: 'Test',
  },
};

const en: TextesRapports = {
  kicker: 'Lab',
  metaTitre: 'Reports',
  lead: 'A report keeps the figures of your log on the day you create it. Correcting or deleting a run afterwards does not change it.',
  lien: 'Keep a period in a report',
  periode: '{debut} to {fin}',
  natures: {
    mesuree: 'Measured',
    declaree: 'Entered by hand',
    mixte: 'Measured and entered by hand',
    estimee: 'Estimated',
  },
  blocs: {
    legende: 'The two periods, the oldest first',
    mesure: 'Measure',
    ecart: 'Gap',
    aucunEcart: 'None',
    lignes: {
      distance: 'Distance run',
      courses: 'Runs',
      dureeCourse: 'Running time',
      plusLongue: 'Longest run',
      seances: 'Sessions of any sport',
      duree: 'Time of all sessions',
      declarees: 'Sessions entered by hand',
      jours: 'Days without a session',
      facile: 'Time at easy effort (1 to 4)',
      soutenu: 'Time at sustained effort (5 to 7)',
      dur: 'Time at hard effort (8 to 10)',
      inconnu: 'Time without a rated effort',
      charge: 'Load',
    },
    sansCharge: 'Not given',
    aide: 'Load: the effort rated from 1 to 10, multiplied by the minutes. It does not predict an injury. A gap in volume is neither progress nor a setback.',
    nonComparables: 'These two periods cannot be compared. No gap is given.',
    reserves: {
      'periode-en-cours': 'One of the two periods is not over.',
      'periode-vide': 'One of the two periods has no sessions.',
      'avant-suivi': 'One of the two periods starts before your coaching: you can only read part of it.',
      'effort-incomplet': 'Too many sessions have no rated effort: their load is not given.',
    },
  },
  liste: {
    nouveau: 'New report',
    titre: 'Your reports',
    vide: 'No reports yet.',
    ligne: '{debut} to {fin}, created on {date}',
    sansTitre: 'Report from {debut} to {fin}',
    partage: 'Shared with your coach',
    champs: {
      titre: 'Title (optional)',
      titreIndice: 'Your coach reads it if you share the report.',
      debut: 'Start of the period',
      debutIndice: 'The period starts on the Monday of the chosen week.',
      semaines: 'Length',
      note: 'Note (optional)',
      noteIndice: 'For you only: your coach never sees it. It is printed with the report.',
    },
    semaines: { un: '{n} week', plusieurs: '{n} weeks' },
    creer: 'Create the report',
  },
  rapport: {
    lead: '{debut} to {fin}. Created on {date}; its figures no longer change.',
    illisible: 'The content of this report cannot be read. No figure is shown.',
    note: 'Your note',
    resume: 'The period and the one before',
    semaines: 'Week by week',
    natureSemaines: {
      mesuree: 'Measured distances and sessions.',
      declaree: 'Distances and sessions entered by hand.',
      mixte: 'Distances and sessions measured, or entered by hand.',
    },
    colonnes: {
      semaine: 'Week of',
      distance: 'Distance',
      courses: 'Runs',
      seances: 'Sessions',
      charge: 'Estimated load',
    },
    temps: 'Best times of the period',
    aucunTemps: 'No time over a usual distance during this period.',
    tests: 'Tests of the period',
    aucunTest: 'No test during this period.',
    valide: 'Entered by hand, validated by a coach',
    aValider: 'Entered by hand, not validated yet',
    donnees: 'What this report is based on',
    courses: { un: '{n} run.', plusieurs: '{n} runs.' },
    sansEffort: { un: '{n} session without a rated effort.', plusieurs: '{n} sessions without a rated effort.' },
    sansTerrain: { un: '{n} run without a noted surface.', plusieurs: '{n} runs without a noted surface.' },
    exclus: 'Runs that came from Strava and heart rate are not part of it.',
    mention: 'This report describes training. It is neither a diagnosis nor medical advice.',
    imprimer: 'Print or save as PDF',
    csv: 'Download the figures (CSV)',
    supprimer: {
      titre: 'Delete this report',
      texte: 'It is erased for good, and your coach can no longer open it. Your log does not change.',
      bouton: 'Delete the report',
    },
  },
  partage: {
    titre: 'Sharing with your coach',
    sansCoach: 'No coach is following you at the moment. A report can only be shared with the coach who follows you.',
    texte:
      '{pseudo} will read the title and the figures on this page, including those of the period before. They will see neither your note nor your heart rate. You can take this report back at any time; the end of the coaching or a block takes it back too.',
    partager: 'Share this report',
    ouvert: '{pseudo} has been able to read this report since {date}.',
    reprendre: 'Take this report back',
  },
  coach: {
    kicker: 'Coach space',
    titre: 'Shared reports',
    lead: 'Periods your athlete chose to show you. They can take them back at any time.',
    vide: 'No shared report yet.',
    rapport: 'Shared by {pseudo}. {debut} to {fin}, created on {date}; its figures no longer change.',
    retour: 'Coaching of {pseudo}',
    periodes: {
      titre: 'Compare two periods',
      lead: 'How {pseudo} trained, from the part of their log you can read.',
      aide: 'Nothing is kept: the address of this page gives the same comparison as long as the coaching lasts. Activities that came from Strava are not counted.',
    },
  },
  csv: {
    fichier: 'runax-report',
    rapport: 'Report',
    periode: 'Period',
    creeLe: 'Created on',
    nature: 'Nature',
    avant: 'Period before',
    apres: 'Report period',
    km: 'km',
    minutes: 'min',
    temps: 'Time',
    date: 'Date',
    test: 'Test',
  },
};

export const textesRapports = textesParLangue({ fr, en });
