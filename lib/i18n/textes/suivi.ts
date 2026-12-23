/**
 * Textes du suivi en direct (/mon-espace/sorties/direct), par langue. Même type dans les deux langues : un texte
 * oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide. Vocabulaire anglais des pages déjà
 * traduites : « run », « log », « route » et « privacy zones ». Traduction à relire (docs/a-confirmer.md, point 7).
 */
import { textesParLangue } from '@/lib/i18n/typographie';

const fr = {
  metaTitre: 'Chronomètre et suivi',
  titre: 'Chronomètre et suivi',
  lead: 'Mesurez une sortie avec cet appareil. La position n’est demandée qu’après votre accord ; si vous la refusez, le chronomètre reste utilisable.',
  fil: 'Suivi',
  mesures: 'Mesures de la sortie',
  duree: 'Durée',
  distance: 'Distance',
  allure: 'Allure moyenne',
  avecGps: 'Démarrer avec le GPS',
  sansGps: 'Démarrer le chronomètre seul',
  recherche: 'Recherche de la position…',
  pause: 'Pause',
  reprendre: 'Reprendre',
  terminer: 'Terminer',
  garderOuvert:
    'Gardez cette page ouverte et l’écran allumé pendant la sortie : si la page est fermée ou l’appareil verrouillé, la mesure s’arrête.',
  positions:
    'Vos positions restent sur cet appareil. À l’enregistrement, seul un dessin du tracé est gardé : sans coordonnées, sans le départ ni l’arrivée, et sans vos zones de confidentialité.',
  etats: {
    autorisee: 'Position autorisée.',
    absente: 'Ce navigateur ne donne pas la position. Le chronomètre est lancé seul : indiquez la distance à la fin.',
    refusee: 'Position refusée. Le chronomètre est lancé seul : indiquez la distance à la fin.',
    introuvable: 'Position introuvable. Le chronomètre est lancé seul : indiquez la distance à la fin.',
    seul: 'Chronomètre lancé seul : indiquez la distance à la fin.',
    retiree: 'Position retirée. La distance déjà mesurée est proposée à la fin : corrigez-la au besoin.',
    perdue: 'Position momentanément indisponible. La distance déjà mesurée est gardée.',
    revenue: 'Position revenue. Une partie de la sortie n’a pas été mesurée : vérifiez la distance à la fin.',
  },
  fin: {
    titre: 'Enregistrer cette sortie',
    aide: 'Vérifiez les chiffres avant d’enregistrer. La sortie reste privée jusqu’à ce que vous la partagiez.',
    distanceManquante: 'La distance n’a pas été mesurée : indiquez-la avant d’enregistrer.',
    distancePartielle: 'Une partie de la sortie n’a pas été mesurée : corrigez la distance avant d’enregistrer.',
    titreSortie: 'Sortie chronométrée',
    bouton: 'Enregistrer dans mon journal',
  },
};

export type TextesSuivi = typeof fr;

const en: TextesSuivi = {
  metaTitre: 'Stopwatch and tracking',
  titre: 'Stopwatch and tracking',
  lead: 'Measure a run with this device. Your position is requested only after you agree; if you refuse, the stopwatch still works.',
  fil: 'Tracking',
  mesures: 'Run measurements',
  duree: 'Duration',
  distance: 'Distance',
  allure: 'Average pace',
  avecGps: 'Start with GPS',
  sansGps: 'Start the stopwatch only',
  recherche: 'Finding your position…',
  pause: 'Pause',
  reprendre: 'Resume',
  terminer: 'Finish',
  garderOuvert:
    'Keep this page open and the screen on during the run: if the page is closed or the device is locked, the measurement stops.',
  positions:
    'Your positions stay on this device. When you save, only a drawing of the route is kept: without coordinates, without the start or the finish, and without your privacy zones.',
  etats: {
    autorisee: 'Position allowed.',
    absente: 'This browser does not give a position. The stopwatch runs on its own: enter the distance at the end.',
    refusee: 'Position refused. The stopwatch runs on its own: enter the distance at the end.',
    introuvable: 'Position not found. The stopwatch runs on its own: enter the distance at the end.',
    seul: 'The stopwatch runs on its own: enter the distance at the end.',
    retiree: 'Position withdrawn. The distance measured so far is suggested at the end: correct it if needed.',
    perdue: 'Position temporarily unavailable. The distance measured so far is kept.',
    revenue: 'Position is back. Part of the run was not measured: check the distance at the end.',
  },
  fin: {
    titre: 'Save this run',
    aide: 'Check the numbers before saving. The run stays private until you share it.',
    distanceManquante: 'The distance was not measured: enter it before saving.',
    distancePartielle: 'Part of the run was not measured: correct the distance before saving.',
    titreSortie: 'Timed run',
    bouton: 'Save to my log',
  },
};

export const textesSuivi = textesParLangue<TextesSuivi>({ fr, en });
