import type { CatalogueEducatif } from '@/lib/domain/academie-progression';

/** Catalogue fictif, pour le moteur des quiz seulement (tests/unit/academie-progression.test.ts). */
export const CATALOGUE_EDUCATIF: CatalogueEducatif = {
  version: 'fixture-1',
  sections: [
    {
      id: 'donnee-manquante',
      titre: { fr: 'Lire une donnée manquante', en: 'Reading missing data' },
      contenu: {
        fr: 'Dans un tableau fictif, une case vide indique une valeur inconnue et non zéro.',
        en: 'In a fictional table, an empty cell indicates an unknown value, not zero.',
      },
      prerequis: [],
      quiz: [
        {
          id: 'vide',
          texte: { fr: 'Une case est vide. Que sait-on ?', en: 'A cell is empty. What do we know?' },
          choix: [
            { id: 'zero', texte: { fr: 'La valeur est zéro.', en: 'The value is zero.' } },
            { id: 'inconnue', texte: { fr: 'La valeur est inconnue.', en: 'The value is unknown.' } },
          ],
          correcte: 'inconnue',
        },
      ],
    },
    {
      id: 'lecture-score',
      titre: { fr: 'Distinguer lecture et résultat de quiz', en: 'Distinguishing reading and quiz result' },
      contenu: {
        fr: 'Une lecture déclarée n’est pas une compétence vérifiée. Un résultat de quiz décrit les réponses données à ce quiz uniquement.',
        en: 'Reported reading is not proven competence. A quiz result describes the answers to that quiz only.',
      },
      prerequis: ['donnee-manquante'],
      quiz: [
        {
          id: 'lecture',
          texte: {
            fr: 'Le résultat d’un quiz prouve-t-il une capacité sportive ?',
            en: 'Does a quiz result prove athletic capability?',
          },
          choix: [
            { id: 'non', texte: { fr: 'Non, il décrit les réponses au quiz.', en: 'No, it describes quiz answers.' } },
            { id: 'oui', texte: { fr: 'Oui, c’est un score sportif.', en: 'Yes, it is an athletic score.' } },
          ],
          correcte: 'non',
        },
        {
          id: 'declaration',
          texte: {
            fr: 'Une lecture déclarée constitue-t-elle une qualification professionnelle ?',
            en: 'Is reported reading a professional qualification?',
          },
          choix: [
            { id: 'oui', texte: { fr: 'Oui.', en: 'Yes.' } },
            { id: 'non', texte: { fr: 'Non.', en: 'No.' } },
          ],
          correcte: 'non',
        },
      ],
    },
  ],
};
