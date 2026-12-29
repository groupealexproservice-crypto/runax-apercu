/**
 * Textes des séances à répétitions d'un plan enregistré et de l'écart d'allure proposé par un coach, par langue. Même
 * type dans les deux langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide
 * et que les marques « {nom} » sont les mêmes. Les réponses des actions sont dans messages/*.json (« plan.sessions »).
 * Traduction à relire (docs/a-confirmer.md, point 7).
 */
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
  decision: { ralentir: string; accelerer: string; rappel: string; accepter: string; refuser: string };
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
    bouton: string;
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
      accepter: 'Accepter l’écart',
      refuser: 'Refuser l’écart',
    },
    proposition: {
      titre: 'Proposer un écart d’allure',
      texte: 'L’écart n’est appliqué que si l’athlète l’accepte. Les séances déjà passées ne changent pas.',
      aucune: 'Aucune séance à répétitions dans les plans que vous pouvez lire ici.',
      plan: 'Plan',
      enAttente: ' · proposition en attente',
      ecart: 'Écart, en secondes par kilomètre',
      ecartIndice: 'Au plus {max}. Un nombre positif ralentit, un nombre négatif accélère.',
      bouton: 'Proposer l’écart',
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
      accepter: 'Accept the change',
      refuser: 'Decline the change',
    },
    proposition: {
      titre: 'Suggest a pace change',
      texte: 'The change applies only if the athlete accepts it. Past sessions do not change.',
      aucune: 'No interval sessions in the plans you can read here.',
      plan: 'Plan',
      enAttente: ' · suggestion pending',
      ecart: 'Change, in seconds per kilometre',
      ecartIndice: 'At most {max}. A positive number slows down, a negative number speeds up.',
      bouton: 'Suggest the change',
    },
  },
});
