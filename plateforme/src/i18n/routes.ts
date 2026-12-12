import type { Langue } from '@/domain/format';

/**
 * Table des routes localisées. Chaque page a un identifiant stable et un chemin par langue.
 * `traduit` indique si la version existe vraiment : une version non traduite n'est ni indexée,
 * ni annoncée dans hreflang, ni proposée par le sélecteur comme équivalent.
 */
export const routes = {
  accueil: { fr: '/fr', en: '/en' },
  methode: { fr: '/fr/methode', en: '/en/method' },
  programmes: { fr: '/fr/programmes', en: '/en/programs' },
  programmePiste: { fr: '/fr/programmes/piste', en: '/en/programs/track' },
  programmeRoute: { fr: '/fr/programmes/route', en: '/en/programs/road' },
  programmeTrail: { fr: '/fr/programmes/trail', en: '/en/programs/trail' },
  plan: { fr: '/fr/plan', en: '/en/plan' },
  planCalendrier: { fr: '/fr/plan/calendrier', en: '/en/plan/calendar' },
  progression: { fr: '/fr/progression', en: '/en/progress' },
  mesDonnees: { fr: '/fr/mes-donnees', en: '/en/my-data' },
  outils: { fr: '/fr/outils', en: '/en/tools' },
  outilMinuteur: { fr: '/fr/outils/minuteur', en: '/en/tools/interval-timer' },
  outilAllures: { fr: '/fr/outils/allures', en: '/en/tools/pace-calculator' },
  outilChronometre: { fr: '/fr/outils/chronometre', en: '/en/tools/stopwatch' },
  outilImport: { fr: '/fr/outils/import', en: '/en/tools/import' },
  cours: { fr: '/fr/cours', en: '/en/courses' },
  abonnement: { fr: '/fr/abonnement', en: '/en/membership' },
  courseGratuite: { fr: '/fr/course-gratuite', en: '/en/free-run' },
  athleteCoach: { fr: '/fr/athlete-et-coach', en: '/en/athlete-and-coach' },
  faq: { fr: '/fr/faq', en: '/en/faq' },
  connexion: { fr: '/fr/compte/connexion', en: '/en/account/sign-in' },
  confidentialite: { fr: '/fr/legal/confidentialite', en: '/en/legal/privacy' },
  conditions: { fr: '/fr/legal/conditions', en: '/en/legal/terms' },
  avertissementSante: { fr: '/fr/legal/avertissement-sante', en: '/en/legal/health-notice' },
  licences: { fr: '/fr/legal/licences', en: '/en/legal/licences' },
  temoins: { fr: '/fr/temoins', en: '/en/cookies' },
  design: { fr: '/design', en: '/design' },
} as const satisfies Record<string, Record<Langue, string>>;

export type RouteId = keyof typeof routes;

/** Pages réellement disponibles par langue. L'anglais n'existe qu'en structure. */
export const disponibles: Record<Langue, readonly RouteId[]> = {
  fr: [
    'accueil',
    'methode',
    'programmes',
    'programmePiste',
    'programmeRoute',
    'programmeTrail',
    'plan',
    'planCalendrier',
    'progression',
    'mesDonnees',
    'outils',
    'outilMinuteur',
    'outilAllures',
    'outilChronometre',
    'outilImport',
    'cours',
    'abonnement',
    'courseGratuite',
    'athleteCoach',
    'faq',
    'confidentialite',
    'conditions',
    'avertissementSante',
    'licences',
    'temoins',
  ],
  en: ['accueil'],
};

/** Pages traduites et indexables (hreflang). */
export const traduites: Record<Langue, readonly RouteId[]> = {
  fr: disponibles.fr,
  en: [],
};

export function chemin(id: RouteId, langue: Langue): string {
  return routes[id][langue];
}

export function estDisponible(id: RouteId, langue: Langue): boolean {
  return disponibles[langue].includes(id);
}

/** Chemin dans la langue demandée, ou dans la langue de référence si la page n'y existe pas encore. */
export function cheminDisponible(id: RouteId, langue: Langue): string {
  return estDisponible(id, langue) ? routes[id][langue] : routes[id].fr;
}

/**
 * Équivalents d'une page française pour le sitemap (hreflang et x-default).
 * Vide tant que la page n'existe que dans une langue : rien n'est annoncé.
 */
export function equivalentsSitemap(
  cheminFr: string,
  site: string | URL,
): { lang: string; url: string }[] {
  const id = (Object.keys(routes) as RouteId[]).find((r) => routes[r].fr === cheminFr);
  if (!id) return [];
  const langues = (['fr', 'en'] as const).filter((l) => traduites[l].includes(id));
  if (langues.length < 2) return [];
  return [
    ...langues.map((l) => ({ lang: l, url: new URL(routes[id][l], site).href })),
    { lang: 'x-default', url: new URL(routes[id].fr, site).href },
  ];
}
