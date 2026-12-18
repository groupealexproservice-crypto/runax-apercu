/**
 * Données structurées (schema.org, JSON-LD) et images de partage.
 * Fonctions pures : elles reçoivent l'adresse du site et ne lisent rien d'autre, d'où les tests.
 * Règle : seulement des faits confirmés (brief, sections 2, 3 et 9.4). Aucun rôle de direction,
 * pas de réseaux sociaux non fournis, pas d'Event sans date confirmée, pas de VideoObject
 * pour une vidéo à produire ou de démonstration.
 */
import { routes, type RouteId } from '@/i18n/routes';
import type { Langue } from '@/domain/format';

export type JsonLd = Record<string, unknown>;

export interface Maillon {
  nom: string;
  chemin: string;
}

const SCHEMA = 'https://schema.org';

const absolu = (chemin: string, site: URL) => new URL(chemin, site).href;

export const idOrganisation = (site: URL) => `${absolu('/fr', site)}#organisation`;
export const idSite = (site: URL) => `${absolu('/fr', site)}#site`;

export function organisation(site: URL): JsonLd {
  return {
    '@context': SCHEMA,
    '@type': 'Organization',
    '@id': idOrganisation(site),
    name: 'BENEX ATHLETIC',
    slogan: 'Train smarter. Run stronger. Go further.',
    url: absolu('/fr', site),
    logo: absolu('/logo/runax-logo-512.png', site),
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Montréal',
      addressRegion: 'QC',
      addressCountry: 'CA',
    },
  };
}

export function siteWeb(site: URL): JsonLd {
  return {
    '@context': SCHEMA,
    '@type': 'WebSite',
    '@id': idSite(site),
    name: 'BENEX ATHLETIC',
    url: absolu('/fr', site),
    inLanguage: 'fr-CA',
    publisher: { '@id': idOrganisation(site) },
  };
}

export function filAriane(maillons: readonly Maillon[], site: URL): JsonLd {
  return {
    '@context': SCHEMA,
    '@type': 'BreadcrumbList',
    itemListElement: maillons.map((m, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: m.nom,
      item: absolu(m.chemin, site),
    })),
  };
}

/** Parent de chaque page de deuxième niveau : sert au fil d'Ariane structuré. */
const parents: Partial<Record<RouteId, RouteId>> = {
  programmePiste: 'programmes',
  programmeRoute: 'programmes',
  programmeTrail: 'programmes',
  planCalendrier: 'plan',
  outilMinuteur: 'outils',
  outilAllures: 'outils',
  outilChronometre: 'outils',
  outilImport: 'outils',
};

/**
 * Fil d'Ariane d'une page de la table des routes : Accueil, parent éventuel, page.
 * Rien pour l'accueil (un seul maillon n'apporte rien).
 */
export function arianeDe(id: RouteId, langue: Langue, libelle: (id: RouteId) => string): Maillon[] {
  if (id === 'accueil') return [];
  const chaine: RouteId[] = [id];
  let parent = parents[id];
  while (parent) {
    chaine.unshift(parent);
    parent = parents[parent];
  }
  return [
    { nom: libelle('accueil'), chemin: routes.accueil[langue] },
    ...chaine.map((r) => ({ nom: libelle(r), chemin: routes[r][langue] })),
  ];
}

/** Durée ISO 8601 (PT34M) à partir de minutes. */
export function dureeIso(minutes: number): string {
  const total = Math.max(0, Math.round(minutes * 60));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s || (!h && !m) ? `${s}S` : ''}`;
}

export interface CoursSeo {
  titre: string;
  resume: string;
  chemin: string;
  niveau: string;
  discipline: string;
  theme: string;
  dureeMin: number;
  publieLe: string;
}

export function cours(c: CoursSeo, site: URL): JsonLd {
  return {
    '@context': SCHEMA,
    '@type': 'Course',
    name: c.titre,
    description: c.resume,
    url: absolu(c.chemin, site),
    inLanguage: 'fr-CA',
    educationalLevel: c.niveau,
    about: [c.discipline, c.theme],
    timeRequired: dureeIso(c.dureeMin),
    datePublished: c.publieLe,
    provider: { '@type': 'Organization', '@id': idOrganisation(site), name: 'BENEX ATHLETIC' },
  };
}

/** Liste des cours du catalogue (carrousel de cours). */
export function listeCours(liste: readonly Pick<CoursSeo, 'chemin'>[], site: URL): JsonLd {
  return {
    '@context': SCHEMA,
    '@type': 'ItemList',
    itemListElement: liste.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absolu(c.chemin, site),
    })),
  };
}

export interface VideoSeo {
  titre: string;
  resume: string;
  chemin: string;
  dureeMin: number;
  publieLe: string;
  affiche: string;
  fichier: string;
  /** Seule une vidéo BENEX ATHLETIC tournée et publiée est décrite. */
  statut: 'a-produire' | 'demonstration' | 'disponible';
}

/** VideoObject d'une leçon, ou null tant que la vidéo n'est pas une vraie leçon BENEX ATHLETIC. */
export function video(v: VideoSeo, site: URL): JsonLd | null {
  if (v.statut !== 'disponible') return null;
  return {
    '@context': SCHEMA,
    '@type': 'VideoObject',
    name: v.titre,
    description: v.resume,
    thumbnailUrl: absolu(v.affiche, site),
    contentUrl: absolu(v.fichier, site),
    embedUrl: absolu(v.chemin, site),
    uploadDate: v.publieLe,
    duration: dureeIso(v.dureeMin),
    inLanguage: 'fr-CA',
    publisher: { '@id': idOrganisation(site) },
  };
}

/** Images de partage générées par scripts/generer-images-og.sh. */
const imagesPages: ReadonlySet<RouteId> = new Set<RouteId>([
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
]);

export const imagePage = (id: RouteId): string =>
  imagesPages.has(id) ? `/og/${id}.png` : '/og/accueil.png';

export const imageCours = (slug: string): string => `/og/cours-${slug}.png`;
