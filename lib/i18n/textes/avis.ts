/**
 * Textes des notifications de Mon espace (/mon-espace/notifications), par langue. Un avis ne garde aucun texte
 * (lib/domain/avis.ts) : la page l'écrit avec ce dont il parle. Les balises vides reçoivent un nom ou un titre, rendu à
 * part : « <club> », « <sortie> » et « <challenge> ». Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { ReglagesAvis, TypeAvis } from '@/lib/domain/avis';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesAvis {
  metaTitre: string;
  lead: string;
  aucun: string;
  aucunClubs: string;
  aucunChallenges: string;
  nouveau: string;
  marquer: string;
  /** Mon espace. Marque « {n} ». */
  nonLues: Formes;
  lire: string;
  /**
   * Marque « {depart} » pour une sortie, « {semaine} » pour une semaine de challenge (« Du 7 au 13 décembre 2026 »).
   * « <reglement> » entoure le lien vers le règlement.
   */
  phrases: Record<TypeAvis, string>;
  reglages: {
    titre: string;
    lead: string;
    clubs: string;
    challenges: string;
    challengesIndice: string;
    parCourriel: string;
    choix: Record<keyof ReglagesAvis, string>;
    toujours: string;
    bouton: string;
  };
}

export const textesAvis = textesParLangue<TextesAvis>({
  fr: {
    metaTitre: 'Notifications',
    lead: 'Ce qui se passe dans vos clubs et vos challenges. Chaque notification s’efface d’elle-même après 90 jours.',
    aucun:
      'Aucune notification pour l’instant. Les sorties de vos clubs et les nouvelles de vos challenges se liront ici.',
    aucunClubs: 'Voir les clubs',
    aucunChallenges: 'Voir les challenges',
    nouveau: 'Nouveau',
    marquer: 'Tout marquer comme lu',
    nonLues: { un: '{n} notification non lue', plusieurs: '{n} notifications non lues' },
    lire: 'Lire mes notifications',
    phrases: {
      'sortie-nouvelle': '<club></club> propose <sortie></sortie>, {depart}.',
      'sortie-modifiee': 'Le lieu, le jour ou l’heure a changé pour <sortie></sortie>, {depart}. Club : <club></club>.',
      'sortie-annulee': '<sortie></sortie>, {depart}, est annulée. Club : <club></club>.',
      'sortie-rappel': 'C’est bientôt : <sortie></sortie>, {depart}. Club : <club></club>.',
      publication: 'Du nouveau dans <club></club>.',
      'club-role': 'Votre rôle a changé dans <club></club>.',
      'club-retrait': 'Un responsable vous a retiré du club <club></club>.',
      'challenge-depart': 'C’est parti : <challenge></challenge> a commencé.',
      'challenge-semaine': '{semaine} : semaine validée dans <challenge></challenge>.',
      'challenge-reglement':
        'Nouveau règlement pour <challenge></challenge> : <reglement>ce qui change, et quand</reglement>.',
      'challenge-rappel':
        '{semaine} : la semaine se termine bientôt dans <challenge></challenge>. C’est le rappel que vous avez demandé.',
    },
    reglages: {
      titre: 'Ce que je reçois',
      lead: 'Ces choix valent pour tous vos clubs et tous vos challenges. Un club peut aussi être coupé depuis sa page.',
      clubs: 'Mes clubs',
      challenges: 'Mes challenges',
      challengesIndice: 'Le rappel est à demander : un challenge ne passe ni avant le repos, ni avant votre plan.',
      parCourriel: 'Par courriel',
      choix: {
        nouvellesSorties: 'Les nouvelles sorties de mes clubs',
        changements: 'Un changement ou une annulation, si j’ai répondu oui ou peut-être',
        rappels: 'Un rappel la veille, si j’ai répondu oui ou peut-être',
        publications: 'Les nouvelles publiées dans mes clubs',
        challenges: 'Le départ de mes challenges et chaque semaine validée',
        rappelsChallenge: 'Un rappel avant la fin d’une semaine pas encore validée',
        courriel:
          'Un courriel en plus pour un changement, une annulation, un rappel ou un nouveau règlement, sans aucun détail',
      },
      toujours: 'Un changement de rôle, un retrait d’un club et un nouveau règlement vous sont toujours dits.',
      bouton: 'Enregistrer mes choix',
    },
  },
  en: {
    metaTitre: 'Notifications',
    lead: 'What is happening in your clubs and your challenges. Each notification deletes itself after 90 days.',
    aucun: 'No notification yet. Your clubs’ runs and news from your challenges will appear here.',
    aucunClubs: 'See the clubs',
    aucunChallenges: 'See the challenges',
    nouveau: 'New',
    marquer: 'Mark everything as read',
    nonLues: { un: '{n} unread notification', plusieurs: '{n} unread notifications' },
    lire: 'Read my notifications',
    phrases: {
      'sortie-nouvelle': '<club></club> is proposing <sortie></sortie>, {depart}.',
      'sortie-modifiee': 'The place, day or time has changed for <sortie></sortie>, {depart}. Club: <club></club>.',
      'sortie-annulee': '<sortie></sortie>, {depart}, is cancelled. Club: <club></club>.',
      'sortie-rappel': 'Coming up: <sortie></sortie>, {depart}. Club: <club></club>.',
      publication: 'News from <club></club>.',
      'club-role': 'Your role has changed in <club></club>.',
      'club-retrait': 'Someone running the club <club></club> removed you from it.',
      'challenge-depart': 'It’s on: <challenge></challenge> has started.',
      'challenge-semaine': '{semaine}: week completed in <challenge></challenge>.',
      'challenge-reglement': 'New rules for <challenge></challenge>: <reglement>what changes, and when</reglement>.',
      'challenge-rappel':
        '{semaine}: the week ends soon in <challenge></challenge>. This is the reminder you asked for.',
    },
    reglages: {
      titre: 'What I receive',
      lead: 'These choices apply to all your clubs and all your challenges. A club can also be muted from its page.',
      clubs: 'My clubs',
      challenges: 'My challenges',
      challengesIndice: 'The reminder is yours to ask for: a challenge never comes before rest, or before your plan.',
      parCourriel: 'By email',
      choix: {
        nouvellesSorties: 'New runs in my clubs',
        changements: 'A change or cancellation, if I answered yes or maybe',
        rappels: 'A reminder the day before, if I answered yes or maybe',
        publications: 'News posted in my clubs',
        challenges: 'The start of my challenges and each completed week',
        rappelsChallenge: 'A reminder before the end of a week not yet completed',
        courriel: 'An extra email for a change, a cancellation, a reminder or new rules, without any detail',
      },
      toujours: 'You are always told about a change of role, a removal from a club and new rules.',
      bouton: 'Save my choices',
    },
  },
});
