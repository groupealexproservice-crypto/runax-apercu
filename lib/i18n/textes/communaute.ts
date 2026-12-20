/**
 * Textes de la page Communauté (/communaute), par langue : en-tête, invitation, fil, pagination, règles et sortie de
 * groupe à Montréal. Même type dans les deux langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts
 * vérifie qu'aucun n'est vide, que les marques « {nom} » sont les mêmes et que les listes ont la même longueur. Les
 * sorties partagées (titre, pseudo) restent telles que les membres les ont écrites. Vocabulaire anglais des pages déjà
 * traduites : « runs » et « log » dans l'interface, « kudos » comme dans la politique de confidentialité. Traduction à
 * relire (docs/a-confirmer.md, point 7).
 */
import type { Locale } from '@/lib/i18n/locales';

const fr = {
  metaTitre: 'Communauté',
  description:
    'La communauté RUNAX : des sorties que les membres choisissent de partager, des bravos et des commentaires. Rien n’est partagé sans accord.',
  kicker: 'Communauté',
  titre: 'La communauté RUNAX',
  lead: 'Les sorties que les membres choisissent de partager, avec des bravos et des commentaires.',
  membre: { ajouter: 'Ajouter une sortie', journal: 'Mon journal' },
  invitation: {
    texte:
      'Le fil est réservé aux membres connectés. Créez un compte pour partager vos sorties, ou connectez-vous pour voir celles des autres membres.',
    creer: 'Créer un compte',
    connecter: 'Se connecter',
  },
  filVide:
    'Aucune sortie partagée pour l’instant. Les sorties apparaissent ici lorsqu’un membre choisit de les partager.',
  carte: {
    /** Précède le pseudo de l'auteur, lien vers son profil : « par alex ». */
    par: 'par',
    bravos: { un: '{n} bravo', plusieurs: '{n} bravos' },
    commentaires: { un: '{n} commentaire', plusieurs: '{n} commentaires' },
  },
  pagination: {
    nom: 'Pages du fil',
    precedente: 'Page précédente',
    suivante: 'Page suivante',
    position: 'Page {page} sur {pages}',
  },
  regles: {
    titre: 'Règles de la communauté',
    liste: [
      'Partage privé par défaut : une sortie n’apparaît dans le fil que si vous la partagez, et vous pouvez la retirer à tout moment.',
      'Aucune position GPS n’est partagée. Seuls le titre, les chiffres et les notes de la sortie sont visibles.',
      'Vous pouvez bloquer un membre et signaler un contenu. L’équipe RUNAX examine chaque signalement.',
      'Les données importées depuis Strava ne sont jamais affichées à d’autres membres.',
    ],
  },
  montreal: {
    titre: 'Sortie de groupe à Montréal',
    texte: 'Une sortie de groupe ouverte et gratuite. Le lieu, le jour et l’heure sont encore à confirmer.',
    lien: 'Voir les détails à confirmer',
  },
};

export type TextesCommunaute = typeof fr;

const en: TextesCommunaute = {
  metaTitre: 'Community',
  description:
    'The RUNAX community: runs that members choose to share, with kudos and comments. Nothing is shared without consent.',
  kicker: 'Community',
  titre: 'The RUNAX community',
  lead: 'The runs that members choose to share, with kudos and comments.',
  membre: { ajouter: 'Add a run', journal: 'My log' },
  invitation: {
    texte:
      'The feed is for signed-in members. Create an account to share your runs, or sign in to see the runs of other members.',
    creer: 'Create an account',
    connecter: 'Sign in',
  },
  filVide: 'No shared runs yet. Runs appear here when a member chooses to share them.',
  carte: {
    par: 'by',
    bravos: { un: '{n} kudos', plusieurs: '{n} kudos' },
    commentaires: { un: '{n} comment', plusieurs: '{n} comments' },
  },
  pagination: {
    nom: 'Feed pages',
    precedente: 'Previous page',
    suivante: 'Next page',
    position: 'Page {page} of {pages}',
  },
  regles: {
    titre: 'Community rules',
    liste: [
      'Private sharing by default: a run appears in the feed only if you share it, and you can remove it at any time.',
      'No GPS position is shared. Only the title, the figures and the notes of the run are visible.',
      'You can block a member and report content. The RUNAX team reviews every report.',
      'Data imported from Strava is never shown to other members.',
    ],
  },
  montreal: {
    titre: 'Group run in Montréal',
    texte: 'An open and free group run. The place, the day and the time are still to be confirmed.',
    lien: 'See the details to be confirmed',
  },
};

export const textesCommunaute: Readonly<Record<Locale, TextesCommunaute>> = { fr, en };
