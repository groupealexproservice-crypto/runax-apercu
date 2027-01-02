/**
 * Rubrique « S'entraîner » en anglais : la page de la rubrique et la page Outils (docs/decisions.md, « Outils en
 * anglais »). Même adresse, même structure et mêmes liens que les pages françaises de lib/contenu/rubriques.ts ; le
 * générateur de plan et l'import d'une sortie sont traduits (« Générateur de plan en anglais », « Import en
 * anglais »). Les durées du plan viennent du code. Traduction à relire avant de publier l'anglais
 * (docs/a-confirmer.md, point 7).
 */
import { LIMITES_PLAN } from '@/lib/domain/plan';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { ContenuPage } from './types';

export const entrainementIndexEn: ContenuPage = {
  href: '/entrainement',
  locale: 'en',
  kicker: 'Train',
  titre: 'Train with method',
  lead: 'Sample plans and calculation tools. Plans must be approved by a coach before use.',
  etiquette: { variante: 'example', texte: 'Plans: samples' },
  sections: [
    {
      titre: 'What is available today',
      paragraphes: [
        'A sample plan generator, and six tools: stopwatch, interval timer, pace calculator, nutrition label calculator, sports nutrition ranges and run import.',
        'With an account, My space keeps your runs and your sample plans, which you can place on a calendar. Syncing with a watch is not open: importing a file replaces it for now.',
      ],
    },
  ],
  cartes: [
    {
      href: '/entrainement/plans',
      titre: 'Create a plan (sample)',
      texte: `Three steps: goal, availability, then a plan of ${LIMITES_PLAN.semainesMin} to ${LIMITES_PLAN.semainesMax} weeks.`,
      etiquette: { variante: 'example', texte: 'Sample' },
    },
    {
      href: '/outils',
      titre: 'Tools',
      texte: 'Stopwatch, intervals, pace and run import.',
    },
  ],
};

export const outilsIndexEn: ContenuPage = {
  href: '/outils',
  locale: 'en',
  parent: { href: '/entrainement', titre: 'Train' },
  kicker: 'Tools',
  titre: 'Tools for runners',
  lead: 'Five tools that run in your browser. The calculations stay on your device.',
  sections: [
    {
      titre: 'What these tools do, and do not do',
      paragraphes: [
        'The stopwatch and the timer are training aids: they do not replace official timing.',
        'The pace calculator gives an estimate. A prediction is never a promise of performance.',
        `The import reads a GPX, TCX or FIT file already saved on your device. The file is not sent to ${MARQUE}.`,
      ],
    },
  ],
  cartes: [
    { href: '/outils/chronometre', titre: 'Stopwatch', texte: 'Start, pause, laps and the difference between laps.' },
    {
      href: '/outils/intervalles',
      titre: 'Interval timer',
      texte: 'Repeated efforts and recoveries, with the time left.',
    },
    {
      href: '/outils/allure',
      titre: 'Pace calculator',
      texte: 'Pace from a time, and Riegel estimates (estimate).',
    },
    {
      href: '/outils/nutrition',
      titre: 'Nutrition label calculator',
      texte: 'Add up the values printed on your labels. No advice, nothing saved.',
    },
    {
      href: '/outils/nutrition-sportive',
      titre: 'Sports nutrition ranges',
      texte: 'Published carbohydrate and hydration ranges. Neither medical nor dietetic advice.',
    },
    {
      href: '/outils/import',
      titre: 'Import a run',
      texte: 'Summary of a GPX, TCX or FIT run, analyzed in your browser.',
    },
  ],
};

export const entrainementEn: readonly ContenuPage[] = [entrainementIndexEn, outilsIndexEn];
