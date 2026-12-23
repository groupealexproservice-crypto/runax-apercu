/**
 * Rubrique « Santé du coureur » en anglais : la page de la rubrique et ses six pages (docs/decisions.md, « Santé en
 * anglais »). Même adresse, même structure et mêmes liens que les pages françaises de lib/contenu/sante.ts.
 * Information générale, jamais un diagnostic ; les deux fiches marquées « à valider par un kinésithérapeute » gardent
 * cette mention en anglais. Traduction à relire par BENEX ATHLETIC avant de publier l'anglais (docs/a-confirmer.md, point 7).
 */
import type { ContenuPage } from './types';

const A_VALIDER = { variante: 'confirm', texte: 'To be validated by a physiotherapist' } as const;
const PARENT = { href: '/sante', titre: 'Runner health' } as const;

export const santeIndexEn: ContenuPage = {
  href: '/sante',
  locale: 'en',
  kicker: 'Runner health',
  titre: 'Runner health',
  lead: 'Prevent, recover, get stronger. General guidelines, not a medical assessment.',
  etiquette: { variante: 'neutral', texte: 'General information' },
  sante: 'general',
  sections: [
    {
      titre: 'Information, not medical advice',
      paragraphes: [
        'The content of this section is general information. It does not replace a medical assessment, a treatment or the advice of a health professional.',
        'If you have pain, an injury or any doubt, see a doctor or a physiotherapist.',
      ],
    },
  ],
  cartes: [
    {
      href: '/sante/nutrition',
      titre: 'Sports nutrition',
      texte: 'Plain guidance before, during and after a run. This is not medical advice.',
    },
    {
      href: '/sante/prevenir-les-blessures',
      titre: 'Preventing injuries',
      texte: 'What research knows, what it does not, and simple guidelines.',
    },
    {
      href: '/sante/recuperation-et-auto-massage',
      titre: 'Recovery and self-massage',
      texte: 'What has the strongest basis, and the limits of relaxation tools.',
      etiquette: A_VALIDER,
    },
    {
      href: '/sante/mobilite',
      titre: 'Mobility',
      texte: 'Active, regular and comfortable movements for the hips, ankles and back.',
    },
    {
      href: '/sante/renforcement',
      titre: 'Strength training for runners',
      texte: 'Core, lunges and calves: a simple progression, twice a week.',
      etiquette: A_VALIDER,
    },
  ],
};

export const santeFichesEn: readonly ContenuPage[] = [
  {
    href: '/sante/nutrition',
    locale: 'en',
    parent: PARENT,
    kicker: 'Health · Nutrition',
    titre: 'Sports nutrition',
    lead: 'Plain guidelines for eating and drinking around a run. This is not a personal plan.',
    sante: 'general',
    sections: [
      {
        titre: 'Before',
        paragraphes: [
          'A familiar, easily digested meal, early enough that you do not run on a heavy stomach. Water is enough for a short run.',
        ],
      },
      {
        titre: 'During',
        paragraphes: [
          'Past about an hour, many runners drink and take some simple fuel. Needs vary from one person to another: no product is recommended here.',
        ],
      },
      {
        titre: 'After',
        paragraphes: ['Drink, then eat a normal meal with carbohydrates and protein.'],
      },
      {
        titre: 'When to ask for advice',
        paragraphes: [
          'Digestive trouble that lasts, an illness, a treatment, a pregnancy or an allergy: ask a health professional before you change your habits.',
        ],
      },
      {
        titre: 'Not open yet',
        paragraphes: ['A calculator of needs and a food log are planned for later.'],
      },
    ],
  },
  {
    href: '/reseau-professionnels',
    locale: 'en',
    parent: PARENT,
    kicker: 'Health · Network',
    titre: 'Professional network',
    lead: 'No professional is listed today. The list stays empty until a real person has agreed to appear in it.',
    etiquette: { variante: 'neutral', texte: 'Not open yet' },
    sections: [
      {
        titre: 'What is planned',
        paragraphes: [
          'A directory may present coaches, health professionals and running services, each with their agreement.',
        ],
      },
      {
        titre: 'In the meantime',
        paragraphes: ['If you have pain, an injury or any doubt, see a doctor or a physiotherapist near you.'],
      },
    ],
  },
  {
    href: '/sante/prevenir-les-blessures',
    locale: 'en',
    parent: PARENT,
    kicker: 'Health · Prevention',
    titre: 'Preventing injuries',
    lead: 'Running injuries are common. What is established, what remains uncertain, and a few cautious guidelines.',
    sante: 'general',
    sections: [
      {
        titre: 'What we know, what we do not',
        paragraphes: [
          'Most running injuries are linked to a load that increased too quickly, or to insufficient recovery.',
          'The evidence on prevention is not all conclusive. An exercise program alone has not shown a clear reduction in injuries in controlled trials. Load management is supported mainly by evidence from observational studies.',
        ],
      },
      {
        titre: 'What seems reasonable',
        paragraphes: ['These are cautious suggestions and promise nothing.'],
        liste: [
          'Increase the load gradually, following the guide “Progress without injury”.',
          'Strengthen the whole body twice a week.',
          'Sleep enough, at regular times.',
          'Keep an eye on shoe wear. Go by wear and how the shoes feel, not by a fixed distance.',
        ],
      },
      {
        titre: 'Signs not to ignore',
        paragraphes: [
          'Pain that sets in, wakes you at night, makes you limp or change how you run, or lasts more than a few days despite rest: see a health professional.',
        ],
      },
    ],
  },
  {
    href: '/sante/recuperation-et-auto-massage',
    locale: 'en',
    parent: PARENT,
    kicker: 'Health · Recovery',
    titre: 'Recovery and self-massage',
    lead: 'Massage and self-massage tools often bring a feeling of relaxation. Their real effect is still debated.',
    etiquette: A_VALIDER,
    sante: 'physio',
    sections: [
      {
        titre: 'What studies say',
        paragraphes: [
          'Studies on massage and foam rollers mostly show a feeling of relaxation. Their effect on recovery or performance is mixed, and often small or short-lived.',
        ],
      },
      {
        titre: 'What has the strongest basis',
        paragraphes: ['These have a firmer basis than relaxation tools.'],
        liste: [
          'Enough sleep, at regular times.',
          'Eating enough to meet the needs of training.',
          'A measured progression, and days without running.',
        ],
      },
      {
        titre: 'Self-massage: practical tips',
        paragraphes: [],
        liste: [
          'Moderate pressure, without sharp pain.',
          'Not directly on a swollen, red or warm area, or on a joint.',
          'Stop if the pain persists or gets worse.',
        ],
      },
    ],
  },
  {
    href: '/sante/mobilite',
    locale: 'en',
    parent: PARENT,
    kicker: 'Health · Mobility',
    titre: 'Mobility',
    lead: 'Mobility is the ability of a joint to move with control. It is developed through active, regular and comfortable movements.',
    sante: 'general',
    sections: [
      {
        titre: 'Principles',
        paragraphes: [
          'Work within a comfortable range, without bouncing. A few minutes, three to four times a week, is enough to start.',
        ],
      },
      {
        titre: 'Sample movements',
        paragraphes: ['General examples, to adapt to how you feel.'],
        liste: [
          'Hip rotations, 10 per side.',
          'Lunges with a trunk rotation, 6 per side.',
          'Ankle flexion against a wall, knee forward, 10 per side.',
        ],
      },
    ],
  },
  {
    href: '/sante/renforcement',
    locale: 'en',
    parent: PARENT,
    kicker: 'Health · Strength',
    titre: 'Strength training for runners',
    lead: 'Strength work is a recognized part of training. Some studies suggest fewer injuries among runners who do it; results vary.',
    etiquette: A_VALIDER,
    sante: 'physio',
    sections: [
      {
        titre: 'A simple base',
        paragraphes: [
          'Two sessions of 20 to 30 minutes a week, away from hard sessions, are enough to start. Increase the load in small steps.',
        ],
        liste: [
          'Core: plank and side plank, 3 sets of 30 to 45 seconds.',
          'Lunges and squats, with a gradually increasing load.',
          'Calves: slow raises onto the toes, 3 sets of 10 to 15.',
        ],
      },
      {
        titre: 'When to see a professional',
        paragraphes: [
          'Pain that persists or increases with effort calls for professional advice before you continue the program.',
        ],
      },
    ],
  },
];

export const santeEn: readonly ContenuPage[] = [santeIndexEn, ...santeFichesEn];
