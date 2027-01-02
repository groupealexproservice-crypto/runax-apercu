/**
 * Questions des quiz de l'Académie, tirées des modules publiés (lib/domain/academie.ts). `source` désigne la phrase du
 * module dont vient la question : son résumé, ou le rang d'une étape. La correction la cite.
 *
 * Ce fichier porte les bonnes réponses : il reste sur le serveur, et aucun composant du navigateur ne l'importe
 * (tests/unit/academie-quiz.test.ts). Une question, un choix ou une réponse qui change demande une nouvelle `version` : les
 * réponses gardées d'un essai en cours ne sont alors pas reprises. Traduction anglaise à relire.
 */
import type { Bilingue, Question } from '@/lib/domain/academie-progression';

export interface QuestionPubliee extends Question {
  explication: Bilingue;
  source: 'resume' | number;
}

export interface QuizPublie {
  version: string;
  questions: readonly QuestionPubliee[];
}

type Ecrit = readonly [fr: string, en: string];

const bilingue = ([fr, en]: Ecrit): Bilingue => ({ fr, en });

function question(
  id: string,
  source: QuestionPubliee['source'],
  texte: Ecrit,
  choix: readonly (readonly [id: string, fr: string, en: string])[],
  correcte: string,
  explication: Ecrit,
): QuestionPubliee {
  return {
    id,
    source,
    texte: bilingue(texte),
    choix: choix.map(([nom, fr, en]) => ({ id: nom, texte: { fr, en } })),
    correcte,
    explication: bilingue(explication),
  };
}

export const QUIZ: Readonly<Record<string, QuizPublie>> = {
  'lire-leffort': {
    version: '1',
    questions: [
      question(
        'calcul-charge',
        3,
        [
          'Vous courez 40 minutes et notez un effort de 5. Quelle est la charge de la séance ?',
          'You run for 40 minutes and log an effort of 5. What is the load of the session?',
        ],
        [
          ['45', '45', '45'],
          ['200', '200', '200'],
          ['8', '8', '8'],
        ],
        '200',
        ['5 × 40 = 200. L’effort et la durée comptent tous les deux.', '5 × 40 = 200. Effort and duration both count.'],
      ),
      question(
        'effort-facile',
        0,
        [
          'Vous parlez sans peine en courant. Où se situe votre effort ?',
          'You can talk easily while running. Where does your effort sit?',
        ],
        [
          ['de-1-a-4', 'De 1 à 4', 'From 1 to 4'],
          ['de-5-a-7', 'De 5 à 7', 'From 5 to 7'],
          ['de-8-a-10', 'De 8 à 10', 'From 8 to 10'],
        ],
        'de-1-a-4',
        ['Pouvoir parler est le signe d’un effort facile.', 'Being able to talk is the sign of an easy effort.'],
      ),
      question(
        'sans-effort',
        'resume',
        [
          'Vous notez une séance sans effort ressenti. Que devient-elle ?',
          'You log a session without a perceived effort. What happens to it?',
        ],
        [
          ['estimee', 'Le site estime l’effort à votre place.', 'The site estimates the effort for you.'],
          ['effacee', 'Elle est retirée du journal.', 'It is removed from the log.'],
          ['gardee', 'Elle reste au journal, sans charge.', 'It stays in the log, without a load.'],
        ],
        'gardee',
        [
          'Sans effort noté, la charge est inconnue. Le site ne l’invente pas.',
          'Without a logged effort, the load is unknown. The site does not make one up.',
        ],
      ),
    ],
  },
  'volume-declare': {
    version: '1',
    questions: [
      question(
        'origine-volume',
        0,
        ['D’où vient le volume de votre profil ?', 'Where does the volume on your profile come from?'],
        [
          [
            'semaines',
            'De vos dernières semaines, calculées par le site.',
            'From your last weeks, worked out by the site.',
          ],
          ['profil', 'De ce que vous avez écrit.', 'From what you wrote.'],
          ['age', 'D’un tableau selon l’âge.', 'From a table based on age.'],
        ],
        'profil',
        [
          'C’est votre chiffre. Vous pouvez le changer dans votre profil de coureur.',
          'It is your number. You can change it in your runner profile.',
        ],
      ),
      question(
        'ecart-negatif',
        2,
        [
          'Vous avez déclaré 180 minutes et noté 150 minutes sur 7 jours. Quel est l’écart ?',
          'You declared 180 minutes and logged 150 minutes over 7 days. What is the gap?',
        ],
        [
          ['moins-30', '−30 minutes', '−30 minutes'],
          ['plus-30', '+30 minutes', '+30 minutes'],
          ['somme', '330 minutes', '330 minutes'],
        ],
        'moins-30',
        [
          '150 − 180 = −30. La semaine est plus courte de 30 minutes que ce que vous avez déclaré.',
          '150 − 180 = −30. The week is 30 minutes shorter than what you declared.',
        ],
      ),
      question(
        'sens-volume',
        'resume',
        ['Que dit ce volume ?', 'What does this volume say?'],
        [
          ['chrono', 'Le chrono que vous visez en course.', 'The race time you are aiming for.'],
          ['distance', 'Les kilomètres que vous devez courir.', 'The kilometres you must run.'],
          [
            'minutes',
            'Les minutes de course que vous pouvez tenir dans une semaine.',
            'The running minutes you can sustain in a week.',
          ],
        ],
        'minutes',
        ['Il compte du temps de course, pas une performance.', 'It counts running time, not a performance.'],
      ),
    ],
  },
  'alerte-charge': {
    version: '1',
    questions: [
      question(
        'hausse-charge',
        1,
        [
          'Votre charge était de 500 sur 7 jours. Laquelle déclenche une alerte sur les 7 jours suivants ?',
          'Your load was 500 over 7 days. Which one triggers an alert over the next 7 days?',
        ],
        [
          ['510', '510', '510'],
          ['600', '600', '600'],
          ['700', '700', '700'],
        ],
        '700',
        [
          'L’alerte se déclenche au-delà de 650, soit 500 plus 30 %.',
          'The alert triggers above 650, which is 500 plus 30%.',
        ],
      ),
      question(
        'efforts-eleves',
        0,
        [
          'Vous notez un effort de 8 lundi, puis de 9 jeudi. Que fait le site ?',
          'You log an effort of 8 on Monday, then 9 on Thursday. What does the site do?',
        ],
        [
          ['alerte', 'Il affiche une alerte.', 'It shows an alert.'],
          ['rien', 'Rien : il en faut trois.', 'Nothing: it takes three.'],
          ['annule', 'Il annule votre prochaine séance.', 'It cancels your next session.'],
        ],
        'alerte',
        [
          'Deux séances à 8 ou plus en 7 jours suffisent. L’alerte signale, elle ne décide rien.',
          'Two sessions at 8 or more within 7 days are enough. The alert points this out; it decides nothing.',
        ],
      ),
      question(
        'sens-alerte',
        'resume',
        ['Que veut dire une alerte de charge ?', 'What does a load alert mean?'],
        [
          ['blessure', 'Une blessure est détectée.', 'An injury has been detected.'],
          ['concentration', 'Vos efforts se sont concentrés.', 'Your hard efforts are clustered.'],
          ['arret', 'Vous devez arrêter de courir.', 'You must stop running.'],
        ],
        'concentration',
        [
          'Ce n’est pas un diagnostic. Si vous avez mal, parlez-en à un professionnel de santé.',
          'It is not a diagnosis. If you are in pain, talk to a health professional.',
        ],
      ),
    ],
  },
  'trois-allures': {
    version: '1',
    questions: [
      question(
        'majorite-facile',
        'resume',
        [
          'Dans une semaine lisible, quelles séances sont les plus nombreuses ?',
          'In a clear week, which sessions are the most frequent?',
        ],
        [
          ['soutenues', 'Les séances soutenues', 'The moderate sessions'],
          ['longues', 'Les sorties longues', 'The long runs'],
          ['faciles', 'Les séances faciles', 'The easy sessions'],
        ],
        'faciles',
        [
          'Le travail soutenu et la sortie longue s’ajoutent à une base facile.',
          'Moderate work and the longer run are added to an easy base.',
        ],
      ),
      question(
        'sortie-longue',
        2,
        ['Dans une sortie longue, qu’est-ce qui augmente ?', 'In a long run, what grows?'],
        [
          ['duree', 'La durée', 'The duration'],
          ['effort', 'L’effort', 'The effort'],
          ['allure', 'L’allure', 'The pace'],
        ],
        'duree',
        ['L’effort reste facile : vous pouvez encore parler.', 'The effort stays easy: you can still talk.'],
      ),
      question(
        'effort-soutenu',
        1,
        [
          'Vous prévoyez un travail soutenu. Quel effort visez-vous ?',
          'You plan some moderate work. What effort do you aim for?',
        ],
        [
          ['3-ou-4', '3 ou 4', '3 or 4'],
          ['6-ou-7', '6 ou 7', '6 or 7'],
          ['9-ou-10', '9 ou 10', '9 or 10'],
        ],
        '6-ou-7',
        ['Un effort soutenu se tient sur une durée plus courte.', 'A moderate effort is held for a shorter duration.'],
      ),
    ],
  },
  'seance-piste': {
    version: '1',
    questions: [
      question(
        'distance-piste',
        0,
        [
          'Vous courez 2 km d’échauffement, puis 8 fois 400 m, sans bouger entre deux. Vous comptez l’échauffement. Quelle distance notez-vous ?',
          'You run a 2 km warm-up, then 8 times 400 m, standing still in between. You count the warm-up. What distance do you log?',
        ],
        [
          ['3-2-km', '3,2 km', '3.2 km'],
          ['5-2-km', '5,2 km', '5.2 km'],
          ['2-4-km', '2,4 km', '2.4 km'],
        ],
        '5-2-km',
        [
          '8 × 400 m = 3,2 km. Avec 2 km d’échauffement, cela fait 5,2 km.',
          '8 × 400 m = 3.2 km. With a 2 km warm-up, that makes 5.2 km.',
        ],
      ),
      question(
        'duree-piste',
        1,
        ['Après une séance de piste, quelle durée notez-vous ?', 'After a track session, what duration do you log?'],
        [
          ['seance', 'Celle de toute la séance.', 'That of the whole session.'],
          ['meilleur-tour', 'Celle du meilleur tour.', 'That of the best lap.'],
          ['moyenne', 'La moyenne de vos tours.', 'The average of your laps.'],
        ],
        'seance',
        ['Le site ne calcule aucun temps au tour à votre place.', 'The site does not work out lap times for you.'],
      ),
      question(
        'effort-piste',
        2,
        [
          'L’échauffement était facile, les répétitions très dures. Quel effort notez-vous ?',
          'The warm-up was easy, the repetitions very hard. What effort do you log?',
        ],
        [
          ['echauffement', 'Celui de l’échauffement.', 'That of the warm-up.'],
          ['moyenne', 'La moyenne des deux.', 'The average of the two.'],
          ['repetitions', 'Celui des répétitions.', 'That of the repetitions.'],
        ],
        'repetitions',
        [
          'L’effort ressenti décrit la partie la plus dure. Le reste se raconte dans le ressenti.',
          'The perceived effort describes the hardest part. The rest goes in how it felt.',
        ],
      ),
    ],
  },
  'seance-trail': {
    version: '1',
    questions: [
      question(
        'denivele-inconnu',
        0,
        [
          'Vous n’avez pas mesuré le dénivelé. Que notez-vous ?',
          'You did not measure the elevation gain. What do you enter?',
        ],
        [
          ['zero', 'Zéro.', 'Zero.'],
          ['vide', 'Rien : le champ reste vide.', 'Nothing: the field stays empty.'],
          ['hasard', 'Un chiffre au hasard.', 'A random number.'],
        ],
        'vide',
        [
          'Zéro voudrait dire que le parcours était plat. Vide veut dire que vous ne savez pas.',
          'Zero would mean the route was flat. Empty means you do not know.',
        ],
      ),
      question(
        'allure-montee',
        1,
        [
          'Vous tenez la même allure sur le plat, puis en montée. Que devient l’effort ?',
          'You hold the same pace on the flat, then uphill. What happens to the effort?',
        ],
        [
          ['augmente', 'Il augmente.', 'It goes up.'],
          ['identique', 'Il reste le même.', 'It stays the same.'],
          ['diminue', 'Il baisse.', 'It goes down.'],
        ],
        'augmente',
        [
          'Une même allure demande plus en montée. L’effort ressenti en tient compte.',
          'The same pace asks for more uphill. The perceived effort takes it into account.',
        ],
      ),
      question(
        'repere-trail',
        'resume',
        ['En trail, qu’est-ce qui décrit le mieux une sortie ?', 'On trails, what describes a run best?'],
        [
          ['allure-plat', 'L’allure sur le plat', 'The pace on the flat'],
          ['vitesse', 'Une vitesse de référence', 'A reference speed'],
          ['denivele-duree', 'Le dénivelé et la durée', 'The elevation gain and the duration'],
        ],
        'denivele-duree',
        [
          'L’allure seule ne dit pas ce que le terrain a demandé.',
          'Pace alone does not say what the terrain demanded.',
        ],
      ),
    ],
  },
  'technique-cadence': {
    version: '1',
    questions: [
      question(
        'cadence-definition',
        0,
        ['Qu’est-ce que la cadence ?', 'What is cadence?'],
        [
          ['pas-minute', 'Le nombre de pas par minute', 'The number of steps per minute'],
          ['km-heure', 'La vitesse en km/h', 'Speed in km/h'],
          ['foulee-m', 'La longueur de foulée en mètres', 'Stride length in metres'],
        ],
        'pas-minute',
        [
          'La cadence compte les pas, pas la vitesse ni la distance d’un pas.',
          'Cadence counts steps, neither speed nor the length of one step.',
        ],
      ),
      question(
        'correction-unique',
        1,
        ['Comment corriger un élément de foulée ?', 'How should a stride item be changed?'],
        [
          ['tout', 'Tout changer le même jour', 'Change everything on the same day'],
          ['un-seul', 'Un seul élément à la fois, par petites étapes', 'One item at a time, in small steps'],
          ['ignorer', 'Ignorer toute observation', 'Ignore every observation'],
        ],
        'un-seul',
        ['Une correction se fait par petites étapes.', 'A change is made in small steps.'],
      ),
      question(
        'douleur-technique',
        2,
        [
          'Une douleur augmente pendant la course. Que faire selon le module ?',
          'Pain grows during the run. What does the module say to do?',
        ],
        [
          ['forcer', 'Forcer pour corriger la technique', 'Push through to fix technique'],
          ['arreter', 'Arrêter et demander un avis de santé', 'Stop and ask for health advice'],
          ['cadence', 'Seulement augmenter la cadence', 'Only raise cadence'],
        ],
        'arreter',
        ['Une douleur n’est pas un détail de technique.', 'Pain is not a technique detail.'],
      ),
    ],
  },
  'echauffement-retour': {
    version: '1',
    questions: [
      question(
        'debut-echauffement',
        0,
        ['Comment commence l’échauffement ?', 'How does the warm-up start?'],
        [
          ['plus-lent', 'Plus lentement que le corps de séance', 'Slower than the main part of the session'],
          ['sprint', 'Par un sprint', 'With a sprint'],
          ['rien', 'Sans courir du tout', 'Without running at all'],
        ],
        'plus-lent',
        ['L’échauffement commence plus lentement.', 'The warm-up starts slower.'],
      ),
      question(
        'retour-calme',
        1,
        ['Comment se termine le retour au calme ?', 'How does the cool-down end?'],
        [
          ['sprint-final', 'Par un sprint final improvisé', 'With an improvised final sprint'],
          ['progressif', 'En diminuant progressivement l’effort', 'By lowering effort gradually'],
          ['arret-net', 'Par un arrêt net au milieu d’un intervalle', 'By stopping dead in the middle of an interval'],
        ],
        'progressif',
        ['Le retour au calme diminue progressivement l’effort.', 'The cool-down lowers effort gradually.'],
      ),
      question(
        'minutes-journal',
        2,
        ['Les minutes d’échauffement vraiment courues…', 'Warm-up minutes that were actually run…'],
        [
          ['ignorees', 'Ne se notent jamais', 'Are never logged'],
          ['comptent', 'Comptent dans la durée notée', 'Count in the logged duration'],
          ['double', 'Comptent deux fois', 'Count twice'],
        ],
        'comptent',
        ['Elles comptent si vous les avez vraiment courues.', 'They count if you actually ran them.'],
      ),
    ],
  },
  'recuperation-generale': {
    version: '1',
    questions: [
      question(
        'semaine-allegee',
        0,
        [
          'Une semaine allégée toutes les trois ou quatre semaines est…',
          'An easier week every three or four weeks is…',
        ],
        [
          ['loi', 'Une loi scientifique stricte', 'A strict scientific law'],
          ['repere', 'Un repère pratique, pas une loi', 'A practical cue, not a law'],
          ['interdit', 'Interdit par le module', 'Forbidden by the module'],
        ],
        'repere',
        ['C’est un repère pratique, pas une loi.', 'It is a practical cue, not a law.'],
      ),
      question(
        'fatigue-deux-jours',
        1,
        [
          'Une fatigue qui ne baisse pas après deux jours plus faciles…',
          'Fatigue that does not ease after two easier days…',
        ],
        [
          ['ignorer', 'S’ignore toujours', 'Is always ignored'],
          ['serieux', 'Mérite d’être prise au sérieux', 'Deserves attention'],
          ['course', 'Se règle par une course plus dure', 'Is solved by a harder run'],
        ],
        'serieux',
        ['Elle mérite d’être prise au sérieux.', 'It deserves attention.'],
      ),
      question(
        'pas-diagnostic',
        2,
        ['Cette leçon…', 'This lesson…'],
        [
          ['diagnostic', 'Pose un diagnostic', 'Makes a diagnosis'],
          [
            'avis',
            'Ne pose aucun diagnostic et ne remplace pas un avis de santé',
            'Makes no diagnosis and does not replace health advice',
          ],
          ['arret', 'Ordonne l’arrêt définitif de la course', 'Orders a permanent stop to running'],
        ],
        'avis',
        ['Aucun diagnostic n’est posé.', 'No diagnosis is made.'],
      ),
    ],
  },
  'nutrition-autour-effort': {
    version: '1',
    questions: [
      question(
        'avant-longue',
        0,
        ['Avant une séance longue, les guides décrivent souvent…', 'Before a long session, guides often describe…'],
        [
          ['glucides', 'Un apport de glucides dans les heures qui précèdent', 'Carbohydrate in the hours before'],
          ['jeune', 'Un jeûne obligatoire de 24 heures', 'A required 24-hour fast'],
          ['proteines', 'Uniquement des protéines sans glucides', 'Protein only, without carbohydrate'],
        ],
        'glucides',
        [
          'Un apport de glucides avant l’effort est souvent décrit.',
          'Carbohydrate before exercise is often described.',
        ],
      ),
      question(
        'pendant-heure',
        1,
        ['Au-delà d’environ une heure, beaucoup de guides décrivent…', 'Beyond about one hour, many guides describe…'],
        [
          ['rien', 'Aucun apport possible', 'No possible intake'],
          ['pendant', 'Un apport de glucides pendant l’effort', 'Carbohydrate during exercise'],
          ['alcool', 'Une boisson alcoolisée', 'An alcoholic drink'],
        ],
        'pendant',
        [
          'Un apport pendant l’effort est décrit au-delà d’environ une heure.',
          'Intake during exercise is described beyond about one hour.',
        ],
      ),
      question(
        'boire-perte',
        2,
        ['Boire pendant l’effort vise à…', 'Drinking during exercise aims to…'],
        [
          ['exces', 'Boire le plus possible, sans limite', 'Drink as much as possible, with no limit'],
          [
            'limiter',
            'Limiter une perte excessive, sans boire plus que ce que l’on perd',
            'Limit an excessive loss, without drinking more than you lose',
          ],
          ['zero', 'Ne jamais boire', 'Never drink'],
        ],
        'limiter',
        ['On ne boit pas plus que ce que l’on perd.', 'You do not drink more than you lose.'],
      ),
    ],
  },
  'preparation-physique': {
    version: '1',
    questions: [
      question(
        'deux-seances',
        0,
        ['Deux séances courtes de renforcement dans la semaine sont…', 'Two short strength sessions in a week are…'],
        [
          ['obligation', 'Une obligation médicale', 'A medical requirement'],
          ['repere', 'Un repère souvent cité, pas une obligation', 'A commonly cited cue, not a requirement'],
          ['interdit', 'Interdites pour un coureur', 'Forbidden for a runner'],
        ],
        'repere',
        ['C’est un repère, pas une obligation.', 'It is a cue, not a requirement.'],
      ),
      question(
        'exercice-douloureux',
        1,
        ['Un exercice douloureux…', 'A painful exercise…'],
        [
          ['forcer', 'Est à forcer', 'Should be pushed through'],
          ['pas-forcer', 'N’est pas à forcer', 'Is not something to push through'],
          ['ignorer', 'N’a aucun rapport avec la course', 'Has nothing to do with running'],
        ],
        'pas-forcer',
        ['Un exercice douloureux n’est pas à forcer.', 'A painful exercise is not something to push through.'],
      ),
      question(
        'charge-renfo',
        2,
        ['La charge de renforcement…', 'Strength load…'],
        [
          ['nulle', 'Ne compte jamais', 'Never counts'],
          ['semaine', 'S’ajoute à celle de la course dans la semaine', 'Adds to running load in the week'],
          ['remplace', 'Remplace tout le journal', 'Replaces the whole log'],
        ],
        'semaine',
        ['Elle compte dans la fatigue de la semaine.', 'It counts in the fatigue of the week.'],
      ),
    ],
  },
  'preparation-mentale': {
    version: '1',
    questions: [
      question(
        'decouper',
        0,
        ['Découper une séance en parties plus courtes…', 'Splitting a session into shorter parts…'],
        [
          ['illisible', 'Rend l’effort moins lisible', 'Makes the effort harder to read'],
          ['lisible', 'Peut rendre l’effort plus lisible', 'Can make the effort easier to read'],
          ['interdit', 'Est interdit', 'Is forbidden'],
        ],
        'lisible',
        ['Le découpage peut rendre l’effort plus lisible.', 'Splitting can make the effort easier to read.'],
      ),
      question(
        'ralentir',
        1,
        ['Ralentir ou s’arrêter…', 'Slowing down or stopping…'],
        [
          ['interdit', 'Est toujours interdit', 'Is always forbidden'],
          ['permis', 'Reste une décision permise', 'Remains allowed'],
          ['echec', 'Compte comme un échec public', 'Counts as a public failure'],
        ],
        'permis',
        ['Ralentir ou s’arrêter reste permis.', 'Slowing down or stopping remains allowed.'],
      ),
      question(
        'pas-therapie',
        2,
        ['Cette leçon…', 'This lesson…'],
        [
          ['therapie', 'Est une thérapie', 'Is therapy'],
          [
            'module',
            'N’est ni une thérapie ni un avis sur la santé mentale',
            'Is neither therapy nor advice about mental health',
          ],
          ['classement', 'Sert à classer les membres', 'Is used to rank members'],
        ],
        'module',
        ['Ce n’est pas un suivi psychologique.', 'This is not psychological care.'],
      ),
    ],
  },
};
