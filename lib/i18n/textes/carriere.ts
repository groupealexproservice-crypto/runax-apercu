/**
 * Textes du passeport de carrière (Mon espace) et du fichier que la personne emporte, par langue. Rien n'y est certifié :
 * chaque ligne dit d'où elle vient. Les noms de sorties et d'objectifs sont montrés tels qu'écrits.
 */
import type { OrigineSortie } from '@/lib/domain/sorties';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Formes } from '../remplir';
import { textesParLangue } from '../typographie';

interface TextesCarriere {
  metaTitre: string;
  titre: string;
  lead: string;
  vide: { texte: string; sortie: string; importer: string; objectif: string };
  marques: {
    titre: string;
    aucune: string;
    /** Marque « {distances} ». */
    absentes: string;
    regle: string;
  };
  courses: { titre: string; aucune: string; noter: string; sansTemps: string };
  /** Marque « {ecart} ». */
  atteints: { titre: string; aucun: string; but: string; avance: string; juste: string };
  saisons: {
    titre: string;
    /** Une saison est une année civile ; marque « {date} », premier jour du journal. */
    regle: string;
    depuis: string;
    enCours: string;
    colonnes: Record<'saison' | 'sorties' | 'km' | 'temps' | 'jours' | 'plusLongue' | 'courses' | 'atteints', string>;
    /** Case sans donnée : le journal n'a aucune course à pied cette année-là. */
    absent: string;
    recap: string;
  };
  progression: {
    titre: string;
    regle: string;
    aucune: string;
    colonnes: Record<'saison' | 'temps' | 'ecart' | 'jour', string>;
    premiere: string;
    egal: string;
    /** Marque « {ecart} ». */
    plusVite: string;
    plusLent: string;
  };
  source: {
    journal: Record<OrigineSortie, string>;
    saisie: string;
    dite: string;
  };
  sources: { titre: string; journal: string; saisie: string; officielle: string; rien: string };
  fichier: {
    titre: string;
    texte: string;
    strava: Formes;
    bouton: string;
    /** Dans le fichier : marques « {pseudo} » et « {date} ». */
    etabli: string;
    vide: string;
    exclues: Formes;
    colonnes: Record<
      'nom' | 'date' | 'distance' | 'temps' | 'vise' | 'precisions' | 'saison' | 'ecart' | 'source',
      string
    >;
    /** Début du nom du fichier. */
    nom: string;
  };
}

export const textesCarriere = textesParLangue<TextesCarriere>({
  fr: {
    metaTitre: 'Passeport de carrière',
    titre: 'Votre passeport de carrière',
    lead: 'Vos marques, vos courses et vos saisons, tirées de votre journal et de vos objectifs. Personne d’autre que vous ne le voit.',
    vide: {
      texte:
        'Votre passeport est encore vide. Il se remplit tout seul, avec vos sorties et les résultats de vos objectifs.',
      sortie: 'Ajouter une sortie',
      importer: 'Importer un fichier',
      objectif: 'Fixer un objectif',
    },
    marques: {
      titre: 'Meilleures marques',
      aucune: 'Aucune sortie de votre journal ne fait 1 km, 5 km, 10 km, un semi-marathon ou un marathon.',
      absentes: 'Pas encore de sortie à cette mesure : {distances}.',
      regle:
        'Une marque est le temps d’une sortie entière, qui couvre la distance sans la dépasser de plus de 2 %. Un temps de passage n’en est pas une.',
    },
    courses: {
      titre: 'Courses terminées',
      aucune: 'Aucune course terminée. Une fois votre course passée, notez son résultat dans vos objectifs.',
      noter: 'Ouvrir vos objectifs',
      sansTemps: 'Sans temps noté',
    },
    atteints: {
      titre: 'Objectifs atteints',
      aucun: 'Aucun objectif atteint pour l’instant.',
      but: 'But personnel',
      avance: '{ecart} d’avance sur le temps visé',
      juste: 'temps visé tenu à la seconde près',
    },
    saisons: {
      titre: 'Vos saisons',
      regle: 'Une saison est une année civile. Les sorties sont vos courses à pied, chacune comptée une fois.',
      depuis: 'Votre journal commence le {date} : rien avant n’est compté.',
      enCours: 'en cours',
      colonnes: {
        saison: 'Saison',
        sorties: 'Sorties',
        km: 'Kilomètres',
        temps: 'Temps',
        jours: 'Jours courus',
        plusLongue: 'Plus longue',
        courses: 'Courses terminées',
        atteints: 'Objectifs atteints',
      },
      absent: 'Rien au journal',
      recap: 'Récap {annee}',
    },
    progression: {
      titre: 'Progression',
      regle: 'Votre meilleur temps de chaque saison, comparé à celui de la saison d’avant qui en a un.',
      aucune: 'Il faut une sortie à la même mesure dans deux saisons pour comparer. Rien à comparer pour l’instant.',
      colonnes: { saison: 'Saison', temps: 'Temps', ecart: 'Écart', jour: 'Sortie' },
      premiere: 'Première saison',
      egal: 'Même temps',
      plusVite: '{ecart} de moins',
      plusLent: '{ecart} de plus',
    },
    source: {
      journal: {
        saisie: 'Journal, saisie à la main',
        fichier: 'Journal, fichier de montre',
        direct: 'Journal, suivi en direct',
        connecteur: 'Journal, service connecté',
        strava: 'Journal, Strava',
      },
      saisie: 'Temps écrit dans l’objectif',
      dite: 'Marqué atteint par vous',
    },
    sources: {
      titre: 'D’où viennent ces lignes',
      journal: 'Journal : une sortie que vous avez saisie, importée ou enregistrée. Le lien l’ouvre.',
      saisie: 'Temps écrit dans l’objectif : le résultat que vous avez noté vous-même.',
      officielle: `Preuve officielle : aucune. ${MARQUE} ne reçoit les résultats d’aucun organisateur ni d’aucune fédération.`,
      rien: 'Rien ici n’est certifié.',
    },
    fichier: {
      titre: 'Emporter votre passeport',
      texte:
        'Un document que vous pouvez lire, imprimer ou montrer. Il porte votre pseudo, vos marques, vos courses, vos objectifs atteints et vos saisons, avec leurs sources. Vos notes, votre ressenti, vos tracés et votre fréquence cardiaque n’y sont pas.',
      strava: {
        un: '{n} sortie venue de Strava n’y sera pas : ces données ne se partagent pas. Les marques et les saisons y sont donc recalculées sans elle.',
        plusieurs:
          '{n} sorties venues de Strava n’y seront pas : ces données ne se partagent pas. Les marques et les saisons y sont donc recalculées sans elles.',
      },
      bouton: 'Télécharger le document',
      etabli: '{pseudo}, le {date}',
      vide: 'Aucune donnée à montrer.',
      exclues: {
        un: '{n} sortie venue de Strava n’est pas dans ce document.',
        plusieurs: '{n} sorties venues de Strava ne sont pas dans ce document.',
      },
      colonnes: {
        nom: 'Nom',
        date: 'Date',
        distance: 'Distance',
        temps: 'Temps',
        vise: 'Temps visé',
        precisions: 'Allure et terrain',
        saison: 'Saison',
        ecart: 'Écart',
        source: 'Source',
      },
      nom: 'runax-passeport',
    },
  },
  en: {
    metaTitre: 'Career passport',
    titre: 'Your career passport',
    lead: 'Your marks, races and seasons, drawn from your journal and your goals. Nobody but you can see it.',
    vide: {
      texte: 'Your passport is still empty. It fills up on its own, from your runs and the results of your goals.',
      sortie: 'Add a run',
      importer: 'Import a file',
      objectif: 'Set a goal',
    },
    marques: {
      titre: 'Best marks',
      aucune: 'No run in your journal measures 1 km, 5 km, 10 km, a half marathon or a marathon.',
      absentes: 'No run at this distance yet: {distances}.',
      regle:
        'A mark is the time of a whole run that covers the distance without going over it by more than 2%. A split time does not count.',
    },
    courses: {
      titre: 'Finished races',
      aucune: 'No finished race. Once your race is over, record its result in your goals.',
      noter: 'Open your goals',
      sansTemps: 'No time recorded',
    },
    atteints: {
      titre: 'Goals reached',
      aucun: 'No goal reached yet.',
      but: 'Personal goal',
      avance: '{ecart} ahead of the target time',
      juste: 'on the target time, to the second',
    },
    saisons: {
      titre: 'Your seasons',
      regle: 'A season is a calendar year. Only your runs are counted, each of them once.',
      depuis: 'Your journal starts on {date}: nothing before that is counted.',
      enCours: 'in progress',
      colonnes: {
        saison: 'Season',
        sorties: 'Runs',
        km: 'Kilometres',
        temps: 'Time',
        jours: 'Days run',
        plusLongue: 'Longest',
        courses: 'Finished races',
        atteints: 'Goals reached',
      },
      absent: 'Nothing in the journal',
      recap: 'Recap {annee}',
    },
    progression: {
      titre: 'Progression',
      regle: 'Your best time of each season, compared with the previous season that has one.',
      aucune: 'It takes a run at the same distance in two seasons to compare. Nothing to compare yet.',
      colonnes: { saison: 'Season', temps: 'Time', ecart: 'Difference', jour: 'Run' },
      premiere: 'First season',
      egal: 'Same time',
      plusVite: '{ecart} faster',
      plusLent: '{ecart} slower',
    },
    source: {
      journal: {
        saisie: 'Journal, entered by hand',
        fichier: 'Journal, watch file',
        direct: 'Journal, live tracking',
        connecteur: 'Journal, connected service',
        strava: 'Journal, Strava',
      },
      saisie: 'Time written in the goal',
      dite: 'Marked as reached by you',
    },
    sources: {
      titre: 'Where these lines come from',
      journal: 'Journal: a run you entered, imported or recorded. The link opens it.',
      saisie: 'Time written in the goal: the result you recorded yourself.',
      officielle: `Official proof: none. ${MARQUE} receives no results from any organiser or federation.`,
      rien: 'Nothing here is certified.',
    },
    fichier: {
      titre: 'Take your passport with you',
      texte:
        'A document you can read, print or show. It carries your username, your marks, your races, the goals you reached and your seasons, with their sources. Your notes, how you felt, your routes and your heart rate are not in it.',
      strava: {
        un: '{n} run from Strava will be left out: this data is not for sharing. Marks and seasons are therefore worked out again without it.',
        plusieurs:
          '{n} runs from Strava will be left out: this data is not for sharing. Marks and seasons are therefore worked out again without them.',
      },
      bouton: 'Download the document',
      etabli: '{pseudo}, {date}',
      vide: 'No data to show.',
      exclues: {
        un: '{n} run from Strava is not in this document.',
        plusieurs: '{n} runs from Strava are not in this document.',
      },
      colonnes: {
        nom: 'Name',
        date: 'Date',
        distance: 'Distance',
        temps: 'Time',
        vise: 'Target time',
        precisions: 'Pace and terrain',
        saison: 'Season',
        ecart: 'Difference',
        source: 'Source',
      },
      nom: 'runax-passport',
    },
  },
});
