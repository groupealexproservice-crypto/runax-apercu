/**
 * Textes des séances à répétitions d'un plan enregistré, de l'écart d'allure proposé par un coach et de son historique, par langue. Même
 * type dans les deux langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide
 * et que les marques « {nom} » sont les mêmes. Les réponses des actions sont dans messages/*.json (« plan.sessions »).
 * Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { StatutAjustement } from '@/lib/domain/plans-enregistres';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesSeances {
  /** Côté athlète : séances du plan. */
  seances: {
    titre: string;
    /** Marque « {n} ». */
    version: string;
    aucune: string;
    prevue: string;
    realisee: string;
    /** Marques « {n} » et « {metres} ». */
    repetitions: Formes;
    /** Marque « {allure} ». */
    cible: string;
    temps: string;
    tempsIndice: string;
    comparer: string;
    ajouterTitre: string;
    date: string;
    nombre: string;
    metres: string;
    recuperation: string;
    allure: string;
    allureIndice: string;
    ajouter: string;
  };
  /** Côté athlète : décision sur l'écart proposé. Marque « {n} » : secondes par kilomètre. */
  decision: {
    ralentir: string;
    accelerer: string;
    rappel: string;
    /** Marque « {pseudo} », suivie de la raison telle que le coach l'a écrite. */
    raisonDe: string;
    raisonDuCoach: string;
    /** Marques « {date} », « {avant} » et « {apres} ». */
    seance: string;
    accepter: string;
    refuser: string;
  };
  /** Un écart : marque « {n} », en secondes. */
  ecart: { ralentir: string; accelerer: string };
  /** Ce qu'une proposition est devenue : marque « {date} ». */
  statuts: Record<StatutAjustement, string>;
  /** Marque « {date} ». */
  retour: string;
  /** Côté athlète : écarts passés, et retour aux allures d'avant. */
  historique: {
    titre: string;
    /** Marque « {n} ». */
    version: string;
    /** Marques « {date} » et « {n} ». */
    retour: string;
    revenir: string;
    /** Marques « {statut} » et « {ecart} ». */
    revenirTexte: string;
    bouton: string;
  };
  /** Côté coach : proposer un écart. */
  proposition: {
    titre: string;
    texte: string;
    aucune: string;
    plan: string;
    /** À la suite du titre d'un plan. */
    enAttente: string;
    ecart: string;
    /** Marque « {max} ». */
    ecartIndice: string;
    raison: string;
    /** Marque « {max} ». */
    raisonIndice: string;
    remplace: string;
    bouton: string;
    /** Écarts déjà proposés pendant ce suivi. */
    ecarts: string;
    raisonEcrite: string;
  };
}

export const textesSeances = textesParLangue<TextesSeances>({
  fr: {
    seances: {
      titre: 'Séances à répétitions',
      version: 'Version du plan : {n}. Un écart d’allure proposé par un coach ne s’applique que si vous l’acceptez.',
      aucune: 'Aucune séance à répétitions dans ce plan.',
      prevue: 'Prévue',
      realisee: 'Réalisée',
      repetitions: { un: '{n} répétition de {metres} m', plusieurs: '{n} répétitions de {metres} m' },
      cible: 'allure visée {allure}',
      temps: 'Temps de chaque répétition',
      tempsIndice: 'Séparés par des virgules, par exemple 4:50, 4:59. Rien n’est enregistré.',
      comparer: 'Comparer au prévu',
      ajouterTitre: 'Ajouter une séance à répétitions',
      date: 'Date de la séance',
      nombre: 'Nombre de répétitions',
      metres: 'Distance d’une répétition, en mètres',
      recuperation: 'Récupération entre deux répétitions, en secondes',
      allure: 'Allure visée, par kilomètre',
      allureIndice: 'En minutes et secondes, par exemple 5:00.',
      ajouter: 'Ajouter la séance',
    },
    decision: {
      ralentir: 'Votre coach propose de ralentir de {n} s par kilomètre les séances prévues après aujourd’hui.',
      accelerer: 'Votre coach propose d’accélérer de {n} s par kilomètre les séances prévues après aujourd’hui.',
      rappel: 'Rien ne change tant que vous n’avez pas accepté.',
      raisonDe: 'Raison donnée par {pseudo} :',
      raisonDuCoach: 'Raison donnée par votre coach :',
      seance: '{date} : de {avant} à {apres}',
      accepter: 'Accepter l’écart',
      refuser: 'Refuser l’écart',
    },
    ecart: { ralentir: '{n} s de plus par kilomètre', accelerer: '{n} s de moins par kilomètre' },
    statuts: {
      proposee: 'Proposé le {date}, en attente de réponse',
      acceptee: 'Accepté le {date}',
      refusee: 'Refusé le {date}',
      remplacee: 'Remplacé par une autre proposition le {date}',
      perimee: 'Sans réponse : le plan a changé le {date}',
    },
    retour: 'Retour aux allures d’avant le {date}.',
    historique: {
      titre: 'Historique des allures',
      version: 'Plan en version {n}.',
      retour: 'Retour aux allures d’avant le {date} : plan en version {n}.',
      revenir: 'Revenir aux allures d’avant',
      revenirTexte:
        '{statut} : {ecart}. Les séances prévues après aujourd’hui reprennent exactement leurs allures d’avant. Les séances passées ou faites ne changent pas.',
      bouton: 'Remettre les allures d’avant',
    },
    proposition: {
      titre: 'Proposer un écart d’allure',
      texte: 'L’écart n’est appliqué que si l’athlète l’accepte. Les séances déjà passées ne changent pas.',
      aucune: 'Aucune séance à répétitions dans les plans que vous pouvez lire ici.',
      plan: 'Plan',
      enAttente: ' · proposition en attente',
      ecart: 'Écart, en secondes par kilomètre',
      ecartIndice: 'Au plus {max}. Un nombre positif ralentit, un nombre négatif accélère.',
      raison: 'Raison de l’écart',
      raisonIndice: 'L’athlète la lit avant de décider. Au plus {max} caractères.',
      remplace: 'Une nouvelle proposition remplace celle qui attend sur le même plan.',
      bouton: 'Proposer l’écart',
      ecarts: 'Écarts proposés',
      raisonEcrite: 'Raison :',
    },
  },
  en: {
    seances: {
      titre: 'Interval sessions',
      version: 'Plan version: {n}. A pace change proposed by a coach applies only if you accept it.',
      aucune: 'No interval sessions in this plan.',
      prevue: 'Planned',
      realisee: 'Done',
      repetitions: { un: '{n} repetition of {metres} m', plusieurs: '{n} repetitions of {metres} m' },
      cible: 'target pace {allure}',
      temps: 'Time of each repetition',
      tempsIndice: 'Separated by commas, for example 4:50, 4:59. Nothing is saved.',
      comparer: 'Compare with the plan',
      ajouterTitre: 'Add an interval session',
      date: 'Session date',
      nombre: 'Number of repetitions',
      metres: 'Distance of one repetition, in metres',
      recuperation: 'Recovery between repetitions, in seconds',
      allure: 'Target pace, per kilometre',
      allureIndice: 'In minutes and seconds, for example 5:00.',
      ajouter: 'Add the session',
    },
    decision: {
      ralentir: 'Your coach suggests slowing down by {n} s per kilometre in the sessions planned after today.',
      accelerer: 'Your coach suggests speeding up by {n} s per kilometre in the sessions planned after today.',
      rappel: 'Nothing changes until you accept.',
      raisonDe: 'Reason given by {pseudo}:',
      raisonDuCoach: 'Reason given by your coach:',
      seance: '{date}: from {avant} to {apres}',
      accepter: 'Accept the change',
      refuser: 'Decline the change',
    },
    ecart: { ralentir: '{n} s more per kilometre', accelerer: '{n} s less per kilometre' },
    statuts: {
      proposee: 'Suggested on {date}, waiting for an answer',
      acceptee: 'Accepted on {date}',
      refusee: 'Declined on {date}',
      remplacee: 'Replaced by another suggestion on {date}',
      perimee: 'No answer: the plan changed on {date}',
    },
    retour: 'Back to the previous paces on {date}.',
    historique: {
      titre: 'Pace history',
      version: 'Plan at version {n}.',
      retour: 'Back to the previous paces on {date}: plan at version {n}.',
      revenir: 'Go back to the previous paces',
      revenirTexte:
        '{statut}: {ecart}. The sessions planned after today get back exactly their previous paces. Past or completed sessions do not change.',
      bouton: 'Restore the previous paces',
    },
    proposition: {
      titre: 'Suggest a pace change',
      texte: 'The change applies only if the athlete accepts it. Past sessions do not change.',
      aucune: 'No interval sessions in the plans you can read here.',
      plan: 'Plan',
      enAttente: ' · suggestion pending',
      ecart: 'Change, in seconds per kilometre',
      ecartIndice: 'At most {max}. A positive number slows down, a negative number speeds up.',
      raison: 'Reason for the change',
      raisonIndice: 'The athlete reads it before deciding. At most {max} characters.',
      remplace: 'A new suggestion replaces the one waiting on the same plan.',
      bouton: 'Suggest the change',
      ecarts: 'Suggested changes',
      raisonEcrite: 'Reason:',
    },
  },
});
