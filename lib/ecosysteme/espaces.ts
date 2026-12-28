/**
 * Les huit espaces de la plateforme. Un seul compte, une seule base, un seul paiement.
 * Chaque espace a une page. Le travail déjà construit (journal, coach, administration, cours,
 * communauté) reste derrière `entree` : on ne le réécrit pas.
 */
import type { Locale } from '@/lib/i18n/locales';

export const ESPACE_IDS = ['athlete', 'pro', 'admin', 'ai', 'academy', 'communaute', 'camps', 'performance'] as const;
export type EspaceId = (typeof ESPACE_IDS)[number];

/** v1 se met en ligne en premier. v2 et v3 suivent, sur le même compte. */
export type PhaseEspace = 'v1' | 'v2' | 'v3';

/**
 * apercu : le parcours existe et sert, sans ouverture publique ni paiement.
 * moteur : la règle est écrite, mais rien n'est ouvert : la page le dit.
 */
export type EtatEspace = 'apercu' | 'moteur';

export interface Espace {
  id: EspaceId;
  href: string;
  entree: string;
  phase: PhaseEspace;
  etat: EtatEspace;
  titre: Record<Locale, string>;
  resume: Record<Locale, string>;
}

export const HUB_HREF = '/espaces';

export const TITRE_HUB: Record<Locale, string> = { fr: 'Espaces', en: 'Spaces' };

export const ESPACES: readonly Espace[] = [
  {
    id: 'athlete',
    href: '/espaces/athlete',
    entree: '/mon-espace',
    phase: 'v1',
    etat: 'apercu',
    titre: { fr: 'Athlète', en: 'Athlete' },
    resume: {
      fr: 'Compte, profil, objectifs, journal et suivi. Le coaching humain se trouve ici.',
      en: 'Account, profile, goals, training log and follow-up. Human coaching lives here.',
    },
  },
  {
    id: 'pro',
    href: '/espaces/pro',
    entree: '/mon-espace/coach',
    phase: 'v1',
    etat: 'apercu',
    titre: { fr: 'Entraîneurs', en: 'Coaches' },
    resume: {
      fr: 'Dossiers, programmes et retours. Un coach ne voit que ses athlètes.',
      en: 'Rosters, programs and feedback. A coach sees only their athletes.',
    },
  },
  {
    id: 'admin',
    href: '/espaces/admin',
    entree: '/administration',
    phase: 'v1',
    etat: 'apercu',
    titre: { fr: 'Pilotage', en: 'Control room' },
    resume: {
      fr: 'Comptes, coachs, modération, incidents et journal des décisions. Réservé à l’équipe.',
      en: 'Accounts, coaches, moderation, incidents and the decision log. Team only.',
    },
  },
  {
    id: 'ai',
    href: '/espaces/ai',
    entree: '/mon-espace/pilotage',
    phase: 'v3',
    etat: 'apercu',
    titre: { fr: 'Aide au plan', en: 'Planning aid' },
    resume: {
      fr: 'Synthèse des séances notées, alertes à valider par le coach, rappels. Aucun modèle payant n’est appelé.',
      en: 'Weekly load from logged sessions, alerts a coach must confirm, and reminders. No paid model is called.',
    },
  },
  {
    id: 'academy',
    href: '/espaces/academy',
    entree: '/mon-espace/academie',
    phase: 'v2',
    etat: 'apercu',
    titre: { fr: 'Académie', en: 'Academy' },
    resume: {
      fr: 'Cours, méthodes et vidéothèque. Les vidéos ne sont pas encore tournées.',
      en: 'Lessons, methods and the video library. The videos are not filmed yet.',
    },
  },
  {
    id: 'communaute',
    href: '/espaces/communaute',
    entree: '/communaute',
    phase: 'v3',
    etat: 'apercu',
    titre: { fr: 'Communauté', en: 'Community' },
    resume: {
      fr: 'Profils choisis, sorties partagées, bravos, commentaires, signalement et blocage.',
      en: 'Chosen profiles, shared runs, cheers, comments, reports and blocks.',
    },
  },
  {
    id: 'camps',
    href: '/espaces/camps',
    entree: '/espaces/camps',
    phase: 'v3',
    etat: 'apercu',
    titre: { fr: 'Stages', en: 'Training camps' },
    resume: {
      fr: 'Stages de course : lieu, dates, programme et encadrement. Vous signalez votre intérêt, sans engagement.',
      en: 'Running camps: place, dates, programme and coaching staff. You signal your interest, with no commitment.',
    },
  },
  {
    id: 'performance',
    href: '/espaces/performance',
    entree: '/mon-espace/performance',
    phase: 'v2',
    etat: 'apercu',
    titre: { fr: 'Charge', en: 'Training load' },
    resume: {
      fr: 'Distance, durée et comparaison des deux dernières semaines, à partir du journal.',
      en: 'Distance, time and a comparison of the last two weeks, from the training log.',
    },
  },
];

export function espaceParId(id: string): Espace | undefined {
  return ESPACES.find((espace) => espace.id === id);
}

export function espaceParHref(href: string): Espace | undefined {
  return ESPACES.find((espace) => espace.href === href);
}

/** Titre de page (hub ou espace) pour la carte du site et les métadonnées. */
export function titreDeEspace(href: string, langue: Locale): string | undefined {
  if (href === HUB_HREF) return TITRE_HUB[langue];
  return espaceParHref(href)?.titre[langue];
}
