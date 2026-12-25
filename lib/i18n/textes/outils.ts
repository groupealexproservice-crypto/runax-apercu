/**
 * Textes des outils traduits (chronomètre, minuteur d'intervalles, calculateur d'allure), par langue. La version
 * anglaise a le même type que la version française : un texte oublié ne compile pas, et tests/unit/langues.test.ts
 * vérifie qu'aucun n'est vide. Les bornes du minuteur viennent de lib/domain/intervalles.ts, les distances de
 * lib/domain/riegel.ts ; les nombres sont écrits à la manière de chaque langue par le code. Les marques « {n} » sont
 * remplacées par la page. Traduction à relire avant de publier l'anglais (docs/a-confirmer.md).
 */
import { textesParLangue } from '@/lib/i18n/typographie';

const fr = {
  /** Mise en page commune (components/outils/PageOutil.tsx). */
  commun: {
    kicker: 'Outils',
    outils: 'Outils',
    zone: 'Outil',
    pause: 'Pause',
    reprendre: 'Reprendre',
    demarrer: 'Démarrer',
    reinitialiser: 'Réinitialiser',
  },
  chronometre: {
    metaTitre: 'Chronomètre',
    description: "Chronomètre d'entraînement avec tours et écarts, qui fonctionne dans votre navigateur.",
    titre: 'Chronomètre',
    lead: 'Départ, pause, tours et écarts entre tours. Fonctionne dans votre navigateur.',
    tempsEcoule: 'Temps écoulé',
    commandes: 'Commandes du chronomètre',
    tour: 'Tour',
    legende: 'Tours marqués',
    colonnes: { tour: 'Tour', total: 'Temps total', duTour: 'Temps du tour', ecart: 'Écart' },
    note: "Chronomètre d'entraînement, qui fonctionne dans votre navigateur. Il ne remplace pas un chronométrage officiel.",
  },
  intervalles: {
    metaTitre: "Minuteur d'intervalles",
    description: "Minuteur d'efforts et de récupérations répétés, avec le temps restant de chaque phase.",
    titre: "Minuteur d'intervalles",
    lead: 'Efforts et récupérations répétés, avec le temps restant de chaque phase.',
    effort: 'Effort (secondes)',
    recuperation: 'Récupération (secondes)',
    repetitions: 'Répétitions',
    dureeTotale: 'Durée totale estimée : {duree}. Pas de récupération après le dernier effort.',
    commandes: 'Commandes du minuteur',
    termine: 'Terminé',
    terminees: 'Les {n} répétitions sont terminées.',
    phaseEffort: 'Effort',
    phaseRecuperation: 'Récupération',
    repetitionEnCours: ', répétition {rep} sur {n}',
    apresRepetition: ' après la répétition {rep}',
    avancement: 'Avancement de la phase en cours',
    restantes: 'Répétitions restantes après celle-ci : {n}.',
    appuyer: 'Appuyez sur Démarrer pour lancer le minuteur.',
    phases:
      "{n} phases au total. Le minuteur calcule l'avancement à partir de l'horloge, il reste juste même si l'onglet passe en arrière-plan. Pas de signal sonore dans cette version.",
    bornes: 'Bornes : effort de {min} s à 1 h ; répétitions de {rmin} à {rmax}.',
  },
  allure: {
    metaTitre: "Calculateur d'allure et prédiction",
    description:
      "Allure à partir d'un temps réalisé, et estimations de temps sur d'autres distances (méthode de Riegel).",
    titre: "Calculateur d'allure",
    lead: "Allure à partir d'un temps réalisé, puis estimations sur d'autres distances. Ce sont des estimations, pas des promesses.",
    distance: 'Distance réalisée',
    temps: 'Temps réalisé',
    exemple: 'Ex. 25:00 ou 1:23:45',
    format: 'Format : minutes et secondes (25:00) ou heures, minutes et secondes (1:23:45).',
    illisible: 'Temps illisible. Saisissez par exemple 25:00 ou 1:23:45.',
    allureMoyenne: 'Allure moyenne',
    vitesseMoyenne: 'Vitesse moyenne',
    tempsSaisi: 'Temps saisi',
    legende: "Estimations sur d'autres distances (méthode de Riegel)",
    colonnes: { distance: 'Distance', temps: 'Temps estimé', allure: 'Allure estimée' },
    marathon:
      'Au marathon, ce calcul est trop rapide pour la plupart des gens. Le <lien>Performance Lab</lien> donne une fourchette, et dit d’où elle vient.',
    note: "Ces valeurs sont des estimations. Elles supposent une forme, un terrain et des conditions comparables. Une prédiction n'est jamais une promesse de performance.",
  },
};

export type TextesOutils = typeof fr;

const en: TextesOutils = {
  commun: {
    kicker: 'Tools',
    outils: 'Tools',
    zone: 'Tool',
    pause: 'Pause',
    reprendre: 'Resume',
    demarrer: 'Start',
    reinitialiser: 'Reset',
  },
  chronometre: {
    metaTitre: 'Stopwatch',
    description: 'Training stopwatch with laps and differences, running in your browser.',
    titre: 'Stopwatch',
    lead: 'Start, pause, laps and the difference between laps. Runs in your browser.',
    tempsEcoule: 'Elapsed time',
    commandes: 'Stopwatch controls',
    tour: 'Lap',
    legende: 'Recorded laps',
    colonnes: { tour: 'Lap', total: 'Total time', duTour: 'Lap time', ecart: 'Difference' },
    note: 'Training stopwatch, running in your browser. It does not replace official timing.',
  },
  intervalles: {
    metaTitre: 'Interval timer',
    description: 'Timer for repeated efforts and recoveries, with the time left in each phase.',
    titre: 'Interval timer',
    lead: 'Repeated efforts and recoveries, with the time left in each phase.',
    effort: 'Effort (seconds)',
    recuperation: 'Recovery (seconds)',
    repetitions: 'Repetitions',
    dureeTotale: 'Estimated total time: {duree}. No recovery after the last effort.',
    commandes: 'Timer controls',
    termine: 'Done',
    terminees: 'All {n} repetitions are done.',
    phaseEffort: 'Effort',
    phaseRecuperation: 'Recovery',
    repetitionEnCours: ', repetition {rep} of {n}',
    apresRepetition: ' after repetition {rep}',
    avancement: 'Progress of the current phase',
    restantes: 'Repetitions left after this one: {n}.',
    appuyer: 'Press Start to run the timer.',
    phases:
      '{n} phases in all. The timer works out progress from the clock, so it stays accurate even when the tab is in the background. No sound signal in this version.',
    bornes: 'Limits: effort from {min} s to 1 h; repetitions from {rmin} to {rmax}.',
  },
  allure: {
    metaTitre: 'Pace calculator and prediction',
    description: 'Pace from a time you ran, and time estimates for other distances (Riegel method).',
    titre: 'Pace calculator',
    lead: 'Pace from a time you ran, then estimates for other distances. These are estimates, not promises.',
    distance: 'Distance run',
    temps: 'Time achieved',
    exemple: 'E.g. 25:00 or 1:23:45',
    format: 'Format: minutes and seconds (25:00) or hours, minutes and seconds (1:23:45).',
    illisible: 'Time not recognized. Enter, for example, 25:00 or 1:23:45.',
    allureMoyenne: 'Average pace',
    vitesseMoyenne: 'Average speed',
    tempsSaisi: 'Time entered',
    legende: 'Estimates for other distances (Riegel method)',
    colonnes: { distance: 'Distance', temps: 'Estimated time', allure: 'Estimated pace' },
    marathon:
      'For the marathon, this calculation is too fast for most people. The <lien>Performance Lab</lien> gives a range, and says where it comes from.',
    note: 'These values are estimates. They assume comparable fitness, terrain and conditions. A prediction is never a promise of performance.',
  },
};

export const textesOutils = textesParLangue<TextesOutils>({ fr, en });
