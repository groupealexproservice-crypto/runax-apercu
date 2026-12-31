/**
 * Textes de la page « Récupération » (Mon espace), par langue : les bilans déclarés par la personne, jour après jour. La
 * page montre ses réponses et rien de plus ; ses notes sont montrées telles qu'écrites. Les questions et leurs réponses
 * ont leurs mots dans lib/domain/recuperation.ts, l'accord les siens dans lib/domain/consentements.ts.
 */
import type { Formes } from '../remplir';
import { textesParLangue } from '../typographie';

interface TextesRecuperation {
  metaTitre: string;
  titre: string;
  lead: string;
  periode: string;
  /** Marque « {n} » : 7 ou 28. */
  duree: string;
  /** Marques « {debut} » et « {fin} », comme pour les deux légendes de tableau. */
  bornes: string;
  vide: { jamais: string; periode: string };
  noter: string;
  moyennes: {
    titre: string;
    /** Marque « {n} » : réponses nécessaires. */
    regle: string;
    /** Aucune moyenne possible sur la période ; même marque. */
    impossible: string;
    legende: string;
    semaine: string;
    /** Marque « {valeur} » : une réponse va de 1 à 5. */
    surCinq: string;
    reponses: Formes;
    trop: Formes;
    aucune: string;
  };
  jours: {
    titre: string;
    /** Marque « {total} » en plus du nombre. */
    remplis: Formes;
    legende: string;
    echelles: string;
    traits: string;
    jour: string;
    aucun: string;
  };
  questions: Record<'fatigue' | 'sommeilMin' | 'qualiteSommeil', string>;
  /** Notes de la période, fermées tant que la personne ne les ouvre pas. */
  notes: Formes;
  bilan: string;
  accord: string;
  ancienTexte: string;
  savoir: { titre: string; points: readonly string[]; reglages: string };
}

export const textesRecuperation = textesParLangue<TextesRecuperation>({
  fr: {
    metaTitre: 'Récupération',
    titre: 'Votre récupération, jour par jour',
    lead: 'Fatigue, durée et qualité du sommeil : ce que vous avez déclaré, et rien d’autre. Cette page n’est lisible que par vous.',
    periode: 'Période',
    duree: '{n} jours',
    bornes: 'Du {debut} au {fin}',
    vide: {
      jamais: 'Aucun bilan pour l’instant. Notez celui d’aujourd’hui : il s’affichera ici.',
      periode: 'Aucun bilan sur ces {n} jours. Le plus récent date du {date}.',
    },
    noter: 'Noter le bilan du jour',
    moyennes: {
      titre: 'Moyennes sur 7 jours',
      regle:
        'Une moyenne demande au moins {n} réponses sur 7 jours. Elle ne compte que vos réponses : un jour vide n’y entre pas.',
      impossible: 'Trop peu de réponses pour une moyenne : il en faut au moins {n} sur 7 jours.',
      legende: 'Moyennes du {debut} au {fin}',
      semaine: 'Jours',
      surCinq: '{valeur} sur 5',
      reponses: { un: '{n} réponse', plusieurs: '{n} réponses' },
      trop: { un: 'Trop peu : {n} réponse', plusieurs: 'Trop peu : {n} réponses' },
      aucune: 'Aucune réponse',
    },
    jours: {
      titre: 'Jour par jour',
      remplis: {
        un: '{n} bilan sur {total} jours. Un jour sans bilan reste vide.',
        plusieurs: '{n} bilans sur {total} jours. Un jour sans bilan reste vide.',
      },
      legende: 'Bilans du {debut} au {fin}',
      echelles: 'Fatigue : de 1, aucune, à 5, très forte. Qualité du sommeil : de 1, très mauvaise, à 5, très bonne.',
      traits: 'Le trait plein vaut 5 sur 5 ; pour le sommeil, la nuit la plus longue de la période.',
      jour: 'Jour',
      aucun: 'Aucun bilan',
    },
    questions: { fatigue: 'Fatigue', sommeilMin: 'Sommeil', qualiteSommeil: 'Qualité' },
    notes: { un: 'Lire votre note', plusieurs: 'Lire vos {n} notes' },
    bilan: 'Bilan du jour',
    accord: 'Votre accord',
    ancienTexte:
      'Vos bilans gardés ne s’affichent plus ici tant que vous n’avez pas accepté le texte actuel. Ils restent dans l’export de vos données.',
    savoir: {
      titre: 'À savoir',
      points: [
        'Cette page montre vos réponses : aucun score, aucun diagnostic, aucun conseil médical. Aucune montre n’alimente ces bilans.',
        'Si un coach vous suit, il voit seulement la durée moyenne de votre sommeil et les alertes de santé, jamais vos réponses ni vos notes.',
        'Vous pouvez retirer votre accord à tout moment : vos bilans sont alors effacés.',
        'Vos bilans plus anciens restent dans l’export de vos données.',
      ],
      reglages: 'Accord et export de vos données',
    },
  },
  en: {
    metaTitre: 'Recovery',
    titre: 'Your recovery, day by day',
    lead: 'Fatigue, sleep duration and sleep quality: what you reported, and nothing else. Only you can read this page.',
    periode: 'Period',
    duree: '{n} days',
    bornes: 'From {debut} to {fin}',
    vide: {
      jamais: 'No check-in yet. Save the one for today: it will show here.',
      periode: 'No check-in over these {n} days. The most recent one is from {date}.',
    },
    noter: 'Fill in the check-in for today',
    moyennes: {
      titre: 'Averages over 7 days',
      regle:
        'An average needs at least {n} answers over 7 days. It only counts your answers: an empty day is left out.',
      impossible: 'Too few answers for an average: it takes at least {n} over 7 days.',
      legende: 'Averages from {debut} to {fin}',
      semaine: 'Days',
      surCinq: '{valeur} out of 5',
      reponses: { un: '{n} answer', plusieurs: '{n} answers' },
      trop: { un: 'Too few: {n} answer', plusieurs: 'Too few: {n} answers' },
      aucune: 'No answer',
    },
    jours: {
      titre: 'Day by day',
      remplis: {
        un: '{n} check-in over {total} days. A day without a check-in stays empty.',
        plusieurs: '{n} check-ins over {total} days. A day without a check-in stays empty.',
      },
      legende: 'Check-ins from {debut} to {fin}',
      echelles: 'Fatigue: from 1, none, to 5, very high. Sleep quality: from 1, very poor, to 5, very good.',
      traits: 'A full bar is 5 out of 5; for sleep, the longest night of the period.',
      jour: 'Day',
      aucun: 'No check-in',
    },
    questions: { fatigue: 'Fatigue', sommeilMin: 'Sleep', qualiteSommeil: 'Quality' },
    notes: { un: 'Read your note', plusieurs: 'Read your {n} notes' },
    bilan: 'Check-in for today',
    accord: 'Your consent',
    ancienTexte:
      'Your saved check-ins are no longer shown here until you accept the current text. They remain in your data export.',
    savoir: {
      titre: 'Good to know',
      points: [
        'This page shows your answers: no score, no diagnosis, no medical advice. No watch feeds these check-ins.',
        'If a coach follows you, they only see your average sleep duration and the health alerts, never your answers or your notes.',
        'You can withdraw your consent at any time: your check-ins are then erased.',
        'Your older check-ins remain in your data export.',
      ],
      reglages: 'Consent and data export',
    },
  },
});
