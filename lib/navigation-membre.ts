/**
 * Menu des membres : cinq espaces, puis les autres pages rangées par usage dans « Plus ». Source unique du menu de
 * l'ordinateur et de celui du téléphone (components/espace/MenuEspace.tsx). tests/unit/menu-membre.test.ts refuse un lien
 * mort, une page de Mon espace oubliée et une destination perdue.
 */
import type { textesEspace } from '@/lib/i18n/textes/espace';

type CleDeTexte = keyof (typeof textesEspace)['fr']['menu'];

/** Page ouverte à certaines personnes seulement : son lien n'apparaît qu'à elles, et la page garde sa vérification. */
type PageReservee = 'coach' | 'administration';
export type PagesReservees = Partial<Record<PageReservee, boolean>>;

/** `sections` : pages rangées dans l'espace, avec toutes celles qui en dépendent. */
export const ESPACES_MEMBRE = [
  { cle: 'aujourdhui', href: '/mon-espace', sections: [] },
  {
    cle: 'entrainement',
    href: '/mon-espace/plans',
    sections: [
      '/mon-espace/plans',
      '/mon-espace/objectifs',
      '/mon-espace/calendrier',
      '/mon-espace/coaching',
      '/mon-espace/coach',
      '/mon-espace/messages',
    ],
  },
  { cle: 'activites', href: '/mon-espace/sorties', sections: ['/mon-espace/sorties', '/mon-espace/equipement'] },
  {
    cle: 'analyse',
    href: '/mon-espace/performance',
    sections: [
      '/mon-espace/performance',
      '/mon-espace/intelligence',
      '/mon-espace/pilotage',
      '/mon-espace/recuperation',
      '/mon-espace/recap',
      '/mon-espace/zones',
    ],
  },
  { cle: 'communaute', href: '/communaute', sections: ['/communaute', '/clubs', '/challenges', '/espaces/camps'] },
] as const satisfies readonly { cle: CleDeTexte; href: string; sections: readonly string[] }[];

export type CleEspaceMembre = (typeof ESPACES_MEMBRE)[number]['cle'];

interface LienDePlus {
  href: string;
  cle: CleDeTexte;
  reservee?: PageReservee;
  /** Page annoncée, pas encore construite : son lien ne s'affiche pas. À retirer dans le commit qui ajoute la page. */
  aVenir?: true;
}

export const GROUPES_PLUS: readonly {
  cle: 'profil' | 'outils' | 'equipe' | 'reglages';
  liens: readonly LienDePlus[];
}[] = [
  {
    cle: 'profil',
    liens: [
      { href: '/mon-espace/profil', cle: 'profil' },
      { href: '/mon-espace/onboarding', cle: 'coureur' },
      { href: '/mon-espace/equipement', cle: 'equipement' },
      { href: '/mon-espace/carriere', cle: 'carriere' },
    ],
  },
  {
    cle: 'outils',
    liens: [
      { href: '/mon-espace/sorties/nouvelle', cle: 'nouvelle' },
      { href: '/mon-espace/sorties/direct', cle: 'direct' },
      { href: '/outils/import', cle: 'importer' },
      { href: '/mon-espace/objectifs', cle: 'objectifs' },
      { href: '/mon-espace/calendrier', cle: 'calendrier' },
      { href: '/mon-espace/pilotage', cle: 'pilotage' },
      { href: '/mon-espace/intelligence', cle: 'intelligence' },
      { href: '/mon-espace/recuperation', cle: 'recuperation' },
      { href: '/mon-espace/recap', cle: 'recap' },
      { href: '/mon-espace/zones', cle: 'zones' },
      { href: '/mon-espace/academie', cle: 'academie' },
      { href: '/outils', cle: 'outils' },
    ],
  },
  {
    cle: 'equipe',
    liens: [
      { href: '/mon-espace/coach', cle: 'espaceCoach', reservee: 'coach' },
      { href: '/administration', cle: 'administration', reservee: 'administration' },
      { href: '/mon-espace/coaching', cle: 'suiviCoach' },
      { href: '/mon-espace/abonnement', cle: 'abonnement' },
      { href: '/mon-espace/messages', cle: 'messages' },
      { href: '/clubs', cle: 'clubs' },
      { href: '/espaces/camps', cle: 'stages' },
      { href: '/mon-espace/partenaire', cle: 'partenaire' },
    ],
  },
  {
    cle: 'reglages',
    liens: [
      { href: '/mon-espace/notifications', cle: 'notifications' },
      { href: '/mon-espace/connexions', cle: 'connexions' },
      { href: '/mon-espace/confidentialite', cle: 'confidentialite' },
      { href: '/mon-espace/securite', cle: 'securite' },
      { href: '/mon-espace/moderation', cle: 'moderation' },
    ],
  },
];

/** Les groupes de « Plus » pour cette personne : ni page à venir, ni page réservée qui ne s'ouvre pas à elle. */
export function groupesDePlus(reservees: PagesReservees) {
  return GROUPES_PLUS.map(({ cle, liens }) => ({
    cle,
    liens: liens.filter(({ reservee, aVenir }) => !aVenir && (reservee === undefined || reservees[reservee])),
  }));
}

/** Espace où une page est rangée, d'après son chemin français, ou null : elle est alors dans « Plus ». */
export function espaceDeLaPage(page: string): CleEspaceMembre | null {
  const espace = ESPACES_MEMBRE.find(
    ({ href, sections }) =>
      page === href || sections.some((racine) => page === racine || page.startsWith(`${racine}/`)),
  );
  return espace?.cle ?? null;
}
