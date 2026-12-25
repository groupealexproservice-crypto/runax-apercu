/**
 * Textes des notifications de Mon espace (/mon-espace/notifications), par langue. Un avis ne garde aucun texte
 * (lib/domain/avis.ts) : la page l'écrit avec ce dont il parle. Les balises vides reçoivent un nom ou un titre écrit par
 * une personne : « <club> » et « <sortie> ». Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { ReglagesAvis, TypeAvis } from '@/lib/domain/avis';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesAvis {
  metaTitre: string;
  lead: string;
  aucun: string;
  aucunLien: string;
  nouveau: string;
  marquer: string;
  /** Marque « {depart} » pour une sortie ; balises « <club> » et « <sortie> ». */
  phrases: Record<TypeAvis, string>;
  reglages: {
    titre: string;
    lead: string;
    choix: Record<keyof ReglagesAvis, string>;
    toujours: string;
    bouton: string;
  };
}

export const textesAvis = textesParLangue<TextesAvis>({
  fr: {
    metaTitre: 'Notifications',
    lead: 'Ce qui se passe dans vos clubs. Chaque notification s’efface d’elle-même après 90 jours.',
    aucun:
      'Aucune notification pour l’instant. Les sorties de vos clubs, leurs changements et leurs rappels se liront ici.',
    aucunLien: 'Voir les clubs',
    nouveau: 'Nouveau',
    marquer: 'Tout marquer comme lu',
    phrases: {
      'sortie-nouvelle': '<club></club> propose <sortie></sortie>, {depart}.',
      'sortie-modifiee': 'Le lieu, le jour ou l’heure a changé pour <sortie></sortie>, {depart}. Club : <club></club>.',
      'sortie-annulee': '<sortie></sortie>, {depart}, est annulée. Club : <club></club>.',
      'sortie-rappel': 'C’est bientôt : <sortie></sortie>, {depart}. Club : <club></club>.',
      publication: 'Du nouveau dans <club></club>.',
      'club-role': 'Votre rôle a changé dans <club></club>.',
      'club-retrait': 'Un responsable vous a retiré du club <club></club>.',
    },
    reglages: {
      titre: 'Ce que je reçois',
      lead: 'Ces choix valent pour tous vos clubs. Chaque club peut aussi être coupé depuis sa page.',
      choix: {
        nouvellesSorties: 'Les nouvelles sorties de mes clubs',
        changements: 'Un changement ou une annulation, si j’ai répondu oui ou peut-être',
        rappels: 'Un rappel la veille, si j’ai répondu oui ou peut-être',
        publications: 'Les nouvelles publiées dans mes clubs',
        courriel: 'Un courriel en plus pour un changement, une annulation ou un rappel, sans aucun détail',
      },
      toujours: 'Un changement de rôle ou un retrait d’un club vous est toujours dit.',
      bouton: 'Enregistrer mes choix',
    },
  },
  en: {
    metaTitre: 'Notifications',
    lead: 'What is happening in your clubs. Each notification deletes itself after 90 days.',
    aucun: 'No notification yet. Your clubs’ runs, their changes and their reminders will appear here.',
    aucunLien: 'See the clubs',
    nouveau: 'New',
    marquer: 'Mark everything as read',
    phrases: {
      'sortie-nouvelle': '<club></club> is proposing <sortie></sortie>, {depart}.',
      'sortie-modifiee': 'The place, day or time has changed for <sortie></sortie>, {depart}. Club: <club></club>.',
      'sortie-annulee': '<sortie></sortie>, {depart}, is cancelled. Club: <club></club>.',
      'sortie-rappel': 'Coming up: <sortie></sortie>, {depart}. Club: <club></club>.',
      publication: 'News from <club></club>.',
      'club-role': 'Your role has changed in <club></club>.',
      'club-retrait': 'Someone running the club <club></club> removed you from it.',
    },
    reglages: {
      titre: 'What I receive',
      lead: 'These choices apply to all your clubs. Each club can also be muted from its page.',
      choix: {
        nouvellesSorties: 'New runs in my clubs',
        changements: 'A change or cancellation, if I answered yes or maybe',
        rappels: 'A reminder the day before, if I answered yes or maybe',
        publications: 'News posted in my clubs',
        courriel: 'An extra email for a change, a cancellation or a reminder, without any detail',
      },
      toujours: 'You are always told about a change of role or a removal from a club.',
      bouton: 'Save my choices',
    },
  },
});
