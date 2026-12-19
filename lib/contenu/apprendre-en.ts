/**
 * Rubrique « Apprendre » en anglais : la page de la rubrique, les six fiches de cours et Méthodes du monde
 * (docs/decisions.md, « Cours en anglais »). Même adresse, même structure et mêmes liens que les pages françaises de
 * lib/contenu/apprendre.ts et lib/contenu/rubriques.ts. Traduction à relire par BENEX ATHLETIC avant de publier l'anglais
 * (docs/a-confirmer.md, point 7) ; les contenus de santé restent de l'information, jamais un diagnostic.
 */
import type { ContenuPage } from './types';

const ECRITE = { variante: 'neutral', texte: 'Written guide · BENEX ATHLETIC video to be made' } as const;
const PARENT = { href: '/apprendre', titre: 'Learn' } as const;

export const apprendreIndexEn: ContenuPage = {
  href: '/apprendre',
  locale: 'en',
  kicker: 'Learn',
  titre: 'Learn to run',
  lead: 'Written guides to understand running, until the BENEX ATHLETIC videos are made.',
  etiquette: { variante: 'neutral', texte: 'Written guides · videos to be made' },
  sections: [
    {
      titre: 'Where to start',
      paragraphes: [
        'Start with the guide on training load: it is the basis of all progress. The next guides cover technique, speed and endurance.',
        'The matching videos are still to be made. No BENEX ATHLETIC video is published to date: the video library clearly shows the status of each item.',
      ],
    },
  ],
  cartes: [
    {
      href: '/apprendre/cours/progresser-sans-se-blesser',
      titre: 'Progress without injury',
      texte: 'Training load, the rules often quoted and the warning signs.',
    },
    {
      href: '/apprendre/cours/foulee-et-cadence',
      titre: 'Stride and cadence',
      texte: 'Running lighter: cadence, posture and a simple test to do on your own.',
    },
    {
      href: '/apprendre/cours/fractionne-sur-piste',
      titre: 'Track intervals',
      texte: 'Structuring short repetitions without burning out.',
    },
    {
      href: '/apprendre/cours/sortie-longue',
      titre: 'The long run',
      texte: 'Going the distance at an easy pace, and progressing in steps.',
    },
    {
      href: '/apprendre/cours/allures-et-efforts',
      titre: 'Paces and efforts',
      texte: 'Talk, breathe, measure: three guides to set your intensity.',
    },
    {
      href: '/apprendre/cours/echauffement-et-retour-au-calme',
      titre: 'Warm-up and cool-down',
      texte: 'A simple routine before and after each session.',
    },
    {
      href: '/apprendre/methodes-du-monde',
      titre: 'Methods from around the world',
      texte: 'What can really be taken from approaches elsewhere, without a national recipe.',
    },
    {
      href: '/videos',
      titre: 'Video library',
      texte: 'The planned videos, with their real status: to be made, sample or published.',
      etiquette: { variante: 'example', texte: 'No video published' },
    },
  ],
};

/** Les six fiches de cours, dans l'ordre des fiches françaises. */
export const coursFichesEn: ContenuPage[] = [
  {
    href: '/apprendre/cours/foulee-et-cadence',
    locale: 'en',
    parent: PARENT,
    kicker: 'Lesson · Technique',
    titre: 'Stride and cadence: running lighter',
    lead: 'What can be measured and what can be observed: cadence, stride length, posture. A guide to understand before you correct.',
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'What cadence means',
        paragraphes: [
          'Cadence is the number of steps per minute. Many road runners fall between 160 and 180 steps per minute, but this value depends on height, speed and level. A universal target is not useful: compare yourself with your own values.',
        ],
      },
      {
        titre: 'Correcting without forcing',
        paragraphes: ['A correction is made in small steps, one at a time.'],
        liste: [
          'Raise your cadence by 5% at most at a time.',
          'Keep the same speed by slightly shortening your step.',
          'Check with a watch that shows cadence, or with a metronome.',
        ],
      },
      {
        titre: 'Running posture',
        paragraphes: [
          'Eyes on the horizon, shoulders low, pelvis neutral, arms bent at about 90 degrees. The head stays in line with the trunk, without leaning forward from the waist.',
        ],
      },
      {
        titre: 'What studies say',
        paragraphes: [
          'Some studies suggest that a slight increase in cadence can reduce the load on the knees, but the results are not consistent from one runner to another. This guide offers things to try; it does not promise to prevent injury.',
        ],
      },
      {
        titre: 'A simple test',
        paragraphes: [
          'During 10 minutes of easy jogging, count your steps for 30 seconds, then multiply by two. Write the number down, change a single element, and compare after a week.',
        ],
      },
    ],
  },
  {
    href: '/apprendre/cours/progresser-sans-se-blesser',
    locale: 'en',
    parent: PARENT,
    kicker: 'Lesson · Load',
    titre: 'Progress without injury: training load',
    lead: 'The body progresses when a sufficient load is followed by time to recover. How to increase without skipping steps.',
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'The principle',
        paragraphes: [
          'The body adapts to a load as long as it is sufficient, and as long as it then has time to recover. Progress is therefore a succession of increases and periods of absorption.',
        ],
      },
      {
        titre: 'The rules often quoted',
        paragraphes: ['These rules are practical guides, not scientific laws.'],
        liste: [
          'Increase weekly volume gradually. The “10% rule” is very widespread, but it has no definitive scientific proof.',
          'Plan a lighter week every three or four weeks.',
          'Do not increase volume, intensity and frequency at the same time.',
        ],
      },
      {
        titre: 'Warning signs',
        paragraphes: [
          'Pain that increases during the run or persists the next day, fatigue that does not go away after two days of rest, sleep or mood that get worse. If pain persists, see a health professional.',
        ],
      },
      {
        titre: 'The first guide: how it feels',
        paragraphes: [
          'Rate how you feel after each session on a scale from 0 to 10, and track the duration of your weeks. These are simple guides; they do not replace the advice of a coach or a health professional.',
        ],
      },
      {
        titre: 'Limit of this guide',
        paragraphes: [
          'The links between load and injuries are mostly seen in observational studies: they show trends, not certain causes.',
        ],
      },
    ],
  },
  {
    href: '/apprendre/cours/fractionne-sur-piste',
    locale: 'en',
    parent: PARENT,
    kicker: 'Lesson · Speed',
    titre: 'Track intervals: speed work',
    lead: 'Short, intense repetitions to work on speed and hold a high pace. How to structure them without burning out.',
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'What it is for',
        paragraphes: [
          'Short, intense repetitions improve speed and the ability to hold a high pace. They do not replace base volume: they are added to it.',
        ],
      },
      {
        titre: 'Typical structure',
        paragraphes: ['A sample structure, to adapt to your level.'],
        liste: [
          'Warm-up of 15 to 20 minutes, with progressive strides.',
          'Repetitions: for example 6 × 400 m or 8 × 300 m, at a controlled pace.',
          'Full recovery between repetitions: 60 to 90 seconds of walking or slow jogging.',
          'Cool-down of 10 minutes.',
        ],
      },
      {
        titre: 'Setting the pace',
        paragraphes: [
          'The pace of the repetitions is set from a recent performance or from how it feels, not from an imposed number. No BENEX ATHLETIC target pace is confirmed without approval from the coach.',
        ],
      },
      {
        titre: 'Common mistake',
        paragraphes: [
          'Starting the first repetition too fast and finishing exhausted. The last repetition should feel like the first.',
        ],
      },
      {
        titre: 'How often',
        paragraphes: ['For most runners starting out, one interval session a week is enough.'],
      },
    ],
  },
  {
    href: '/apprendre/cours/sortie-longue',
    locale: 'en',
    parent: PARENT,
    kicker: 'Lesson · Endurance',
    titre: 'The long run: going the distance',
    lead: 'A session at an easy pace that builds endurance and prepares the body for duration.',
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'Its role',
        paragraphes: [
          'The long run builds aerobic endurance, as well as the resilience of muscles and tendons, at an easy pace.',
        ],
      },
      {
        titre: 'Basic rules',
        paragraphes: [],
        liste: [
          'Keep a conversational pace.',
          'Increase the duration gradually, in steps of about 10 to 15% at a time.',
          'Only one long run a week.',
          'Avoid placing it the day before a hard session.',
        ],
      },
      {
        titre: 'Drinking and eating',
        paragraphes: [
          'For runs longer than 60 minutes, drink regularly and test your meals before training. Needs vary a lot from one person to another: this is not a prescription.',
        ],
      },
      {
        titre: 'Road and trail',
        paragraphes: [
          'On trails, elevation gain counts as much as distance: two hours of climbing are not the same as two hours on the flat.',
        ],
      },
    ],
  },
  {
    href: '/apprendre/cours/allures-et-efforts',
    locale: 'en',
    parent: PARENT,
    kicker: 'Lesson · Guides',
    titre: 'Paces and efforts: talk, breathe, measure',
    lead: 'Three simple guides to set your intensity without a watch, then with one.',
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'The talk test',
        paragraphes: [
          'On an easy run, you can say a full sentence without catching your breath. At a sustained effort, only a few words. In short repetitions, one word at most.',
        ],
      },
      {
        titre: 'Zones',
        paragraphes: [
          'Effort is often divided into five zones, from recovery to sprint. Models vary between sources: to start, remember three levels, easy, sustained and very hard.',
        ],
      },
      {
        titre: 'Heart rate',
        paragraphes: [
          'It is a useful but delayed indicator: it reacts slowly to changes in speed, and varies with heat, sleep and stress.',
        ],
      },
      {
        titre: 'Target paces',
        paragraphes: [
          'The paces suggested in BENEX ATHLETIC plans are samples. A target pace is only confirmed after approval by the coach.',
        ],
      },
      {
        titre: 'Estimating a pace',
        paragraphes: [
          'The Pace calculator tool turns a time you achieved into a pace, then estimates other distances with the Riegel method. It is an estimate, not a promise.',
        ],
      },
    ],
  },
  {
    href: '/apprendre/cours/echauffement-et-retour-au-calme',
    locale: 'en',
    parent: PARENT,
    kicker: 'Lesson · Preparation',
    titre: 'Warm-up and cool-down',
    lead: 'Prepare the body for the efforts ahead, then bring it gently back to rest.',
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'Why',
        paragraphes: [
          'A warm-up gradually raises heart rate, muscle temperature and joint mobility before an intense effort.',
        ],
      },
      {
        titre: 'A simple warm-up, 10 to 15 minutes',
        paragraphes: [],
        liste: [
          '5 minutes of walking or very easy jogging.',
          'Dynamic mobility: hips, ankles, knees, about one minute each.',
          'Short drills: butt kicks, high knees, side shuffles.',
          '2 or 3 progressive accelerations of 15 to 20 seconds before the session.',
        ],
      },
      {
        titre: 'The cool-down',
        paragraphes: [
          'Five to ten minutes of jogging or walking, then a few gentle stretches if they feel good. Stretching has not been shown to prevent injuries: it is mostly for comfort.',
        ],
      },
      {
        titre: 'When pain appears',
        paragraphes: [
          'Discomfort that persists or changes your stride calls for professional advice, not one more stretch.',
        ],
      },
    ],
  },
];

export const methodesDuMondeEn: ContenuPage = {
  href: '/apprendre/methodes-du-monde',
  locale: 'en',
  parent: PARENT,
  kicker: 'Learn · Approaches',
  titre: 'Methods from around the world',
  lead: 'People often talk about “the Kenyan method” or “the Ethiopian method”. This shortcut is misleading. Here is what can really be taken from them.',
  etiquette: { variante: 'confirm', texte: 'BENEX ATHLETIC videos to be made' },
  sections: [
    {
      titre: 'A badly framed question',
      paragraphes: [
        "Athletes from many countries and many clubs get results with very different approaches. BENEX ATHLETIC therefore does not present a national recipe. An athlete's results do not come from a single method.",
      ],
    },
    {
      titre: 'What is fairly well documented',
      paragraphes: ['These elements come up in the literature, with varying levels of evidence.'],
      liste: [
        'The volume done at an easy pace is among the factors shared by high-level approaches.',
        'Training in a group, with shared paces, can help motivation and consistency.',
        'Altitude and lifestyle influence recovery and adaptation. Their effects are debated and depend on the context.',
        'Progress over several years matters more than a period of intensity.',
      ],
    },
    {
      titre: 'What BENEX ATHLETIC keeps',
      paragraphes: [
        'Principles are more useful than recipes: gradual progress, balance between effort and recovery, personal goals.',
      ],
    },
  ],
};

export const apprendreEn: readonly ContenuPage[] = [apprendreIndexEn, ...coursFichesEn, methodesDuMondeEn];
