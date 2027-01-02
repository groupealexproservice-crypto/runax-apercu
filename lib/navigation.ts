/**
 * Carte du site : source unique pour l'en-tête, le pied de page, le plan du site, le sitemap
 * et la recherche de l'assistant. Une page n'entre ici qu'une fois construite : aucun lien mort.
 */
// Chemin relatif : ce module est aussi chargé par les tests navigateur (tests/e2e), sans l'alias « @/ ».
import { defaultLocale, type Locale } from './i18n/locales';
import { MARQUE } from '@/lib/ecosysteme/marque';

export type SiteSection = 'accueil' | 'apprendre' | 'entrainement' | 'sante' | 'communaute' | 'runax' | 'legal';

export interface SitePage {
  href: string;
  title: string;
  /**
   * Titre anglais, affiché sur les pages anglaises (plan du site, recherche de l'assistant) même si la page n'est pas
   * traduite : son lien mène alors à la page française et le signale (components/i18n/Langue.tsx). Obligatoire, pour
   * qu'aucune page n'entre dans la carte sans lui. Traduction à relire (docs/a-confirmer.md, point 7).
   */
  titleEn: string;
  section: SiteSection;
  /** Mots utiles à la recherche de l'assistant (sans intelligence artificielle). */
  keywords?: string;
}

export const sectionTitles: Record<SiteSection, string> = {
  accueil: 'Accueil',
  apprendre: 'Apprendre',
  entrainement: "S'entraîner",
  sante: 'Santé du coureur',
  communaute: 'Communauté',
  runax: MARQUE,
  legal: 'Légal',
};

export const sitePages: SitePage[] = [
  { href: '/', title: 'Accueil', titleEn: 'Home', section: 'accueil' },
  {
    href: '/espaces',
    title: 'Espaces',
    titleEn: 'Spaces',
    section: 'accueil',
    keywords: 'athlete coach admin academy community camps performance',
  },
  { href: '/espaces/athlete', title: 'Athlète', titleEn: 'Athlete', section: 'accueil' },
  { href: '/espaces/pro', title: 'Entraîneurs', titleEn: 'Coaches', section: 'accueil' },
  { href: '/espaces/admin', title: 'Pilotage', titleEn: 'Control room', section: 'accueil' },
  { href: '/espaces/ai', title: 'Aide au plan', titleEn: 'Planning aid', section: 'accueil' },
  { href: '/espaces/academy', title: 'Académie', titleEn: 'Academy', section: 'accueil' },
  { href: '/espaces/communaute', title: 'Communauté', titleEn: 'Community', section: 'accueil' },
  { href: '/espaces/camps', title: 'Stages', titleEn: 'Training camps', section: 'accueil' },
  { href: '/espaces/performance', title: 'Charge', titleEn: 'Training load', section: 'accueil' },
  {
    href: '/mon-espace/intelligence',
    title: 'Intelligence',
    titleEn: 'Training intelligence',
    section: 'entrainement',
    keywords: 'score récupération coach estimation moteurs',
  },

  {
    href: '/apprendre',
    title: 'Apprendre : cours et parcours',
    titleEn: 'Learn: lessons and paths',
    section: 'apprendre',
    keywords: 'cours académie leçons technique foulée apprendre',
  },
  {
    href: '/apprendre/cours/progresser-sans-se-blesser',
    title: 'Progresser sans se blesser',
    titleEn: 'Progress without injury',
    section: 'apprendre',
    keywords: 'charge progression volume blessure règle 10 pourcent',
  },
  {
    href: '/apprendre/cours/foulee-et-cadence',
    title: 'Foulée et cadence',
    titleEn: 'Stride and cadence',
    section: 'apprendre',
    keywords: 'cadence foulée posture technique pas',
  },
  {
    href: '/apprendre/cours/fractionne-sur-piste',
    title: 'Fractionné sur piste',
    titleEn: 'Track intervals',
    section: 'apprendre',
    keywords: 'fractionné piste répétitions vitesse 400 800',
  },
  {
    href: '/apprendre/cours/sortie-longue',
    title: 'La sortie longue',
    titleEn: 'The long run',
    section: 'apprendre',
    keywords: 'sortie longue endurance hydratation dénivelé',
  },
  {
    href: '/apprendre/cours/allures-et-efforts',
    title: 'Allures et efforts',
    titleEn: 'Paces and efforts',
    section: 'apprendre',
    keywords: 'allure effort zone parole fréquence cardiaque',
  },
  {
    href: '/apprendre/cours/echauffement-et-retour-au-calme',
    title: 'Échauffement et retour au calme',
    titleEn: 'Warm-up and cool-down',
    section: 'apprendre',
    keywords: 'échauffement retour au calme étirement',
  },
  {
    href: '/apprendre/methodes-du-monde',
    title: 'Méthodes du monde',
    titleEn: 'Methods from around the world',
    section: 'apprendre',
    keywords: 'méthode kenya éthiopie afrique de l est altitude groupe',
  },
  {
    href: '/videos',
    title: 'Vidéothèque',
    titleEn: 'Video library',
    section: 'apprendre',
    keywords: 'vidéo vidéos chapitres sous-titres',
  },

  {
    href: '/entrainement',
    title: "S'entraîner",
    titleEn: 'Train',
    section: 'entrainement',
    keywords: 'entraînement plan séance',
  },
  {
    href: '/entrainement/plans',
    title: 'Créer un plan (exemple)',
    titleEn: 'Create a plan (sample)',
    section: 'entrainement',
    keywords: 'plan personnalisé questionnaire 5 km 10 km semi marathon trail piste',
  },
  {
    href: '/outils',
    title: 'Outils',
    titleEn: 'Tools',
    section: 'entrainement',
    keywords: 'outil chronomètre minuteur calculateur',
  },
  {
    href: '/outils/chronometre',
    title: 'Chronomètre',
    titleEn: 'Stopwatch',
    section: 'entrainement',
    keywords: 'chrono tours temps',
  },
  {
    href: '/outils/intervalles',
    title: "Minuteur d'intervalles",
    titleEn: 'Interval timer',
    section: 'entrainement',
    keywords: 'intervalles fractionné minuteur bip récupération',
  },
  {
    href: '/outils/allure',
    title: "Calculateur d'allure et prédiction",
    titleEn: 'Pace calculator and prediction',
    section: 'entrainement',
    keywords: 'allure vitesse temps de passage riegel prédiction',
  },
  {
    href: '/outils/nutrition',
    title: 'Addition des étiquettes nutritionnelles',
    titleEn: 'Nutrition label calculator',
    section: 'entrainement',
    keywords: 'nutrition étiquette glucides sodium protéines gel boisson',
  },
  {
    href: '/outils/nutrition-sportive',
    title: 'Repères de nutrition sportive',
    titleEn: 'Sports nutrition ranges',
    section: 'entrainement',
    keywords: 'nutrition sportive glucides hydratation effort récupération',
  },
  {
    href: '/outils/import',
    title: 'Importer une sortie (GPX, TCX, FIT)',
    titleEn: 'Import a run (GPX, TCX, FIT)',
    section: 'entrainement',
    keywords: 'gpx tcx fit montre garmin coros polar suunto import',
  },

  {
    href: '/sante',
    title: 'Santé du coureur',
    titleEn: 'Runner health',
    section: 'sante',
    keywords: 'santé blessure prévention',
  },
  {
    href: '/sante/nutrition',
    title: 'Nutrition sportive',
    titleEn: 'Sports nutrition',
    section: 'sante',
    keywords: 'nutrition hydratation repas course',
  },
  {
    href: '/reseau-professionnels',
    title: 'Réseau de professionnels',
    titleEn: 'Professional network',
    section: 'sante',
    keywords: 'professionnel santé coach annuaire',
  },
  {
    href: '/sante/prevenir-les-blessures',
    title: 'Prévenir les blessures',
    titleEn: 'Preventing injuries',
    section: 'sante',
    keywords: 'blessure prévention charge douleur',
  },
  {
    href: '/sante/recuperation-et-auto-massage',
    title: 'Récupération et auto-massage',
    titleEn: 'Recovery and self-massage',
    section: 'sante',
    keywords: 'massage récupération rouleau sommeil mollets',
  },
  {
    href: '/sante/mobilite',
    title: 'Mobilité',
    titleEn: 'Mobility',
    section: 'sante',
    keywords: 'mobilité étirements hanches chevilles',
  },
  {
    href: '/sante/renforcement',
    title: 'Renforcement du coureur',
    titleEn: 'Strength training for runners',
    section: 'sante',
    keywords: 'musculation renforcement gainage fentes',
  },

  {
    href: '/communaute',
    title: 'Communauté',
    titleEn: 'Community',
    section: 'communaute',
    keywords: 'communauté profil partager sortie',
  },
  {
    href: '/challenges',
    title: 'Challenges collectifs',
    titleEn: 'Group challenges',
    section: 'communaute',
    keywords: 'challenge collectif défi groupe kilomètres semaine total',
  },
  {
    href: '/clubs',
    title: 'Clubs de course',
    titleEn: 'Running clubs',
    section: 'communaute',
    keywords: 'club crew groupe courir ensemble sortie rejoindre',
  },
  {
    href: '/communaute/sortie-montreal',
    title: 'Sortie gratuite à Montréal',
    titleEn: 'Free group run in Montréal',
    section: 'communaute',
    keywords: 'sortie groupe gratuite montréal course',
  },

  {
    href: '/abonnement',
    title: 'Coaching humain',
    titleEn: 'Human coaching',
    section: 'runax',
    keywords: 'prix abonnement subscription coaching 35 taxes tps tvq résilier',
  },
  {
    href: '/athlete-et-coach',
    title: 'Athlète et coach',
    titleEn: 'Athlete and coach',
    section: 'runax',
    keywords: 'alexandre ben amor steeple palmarès',
  },
  {
    href: '/faq',
    title: 'Questions fréquentes',
    titleEn: 'Frequently asked questions',
    section: 'runax',
    keywords: 'faq question aide',
  },
  {
    href: '/partenaires',
    title: 'Partenaires',
    titleEn: 'Partners',
    section: 'runax',
    keywords: 'partenaire marque commandite sponsor lot soutenir challenge',
  },
  { href: '/contact', title: 'Contact', titleEn: 'Contact', section: 'runax', keywords: 'contact écrire message' },
  { href: '/plan-du-site', title: 'Plan du site', titleEn: 'Site map', section: 'runax' },

  {
    href: '/legal/confidentialite',
    title: 'Politique de confidentialité',
    titleEn: 'Privacy policy',
    section: 'legal',
    keywords: 'confidentialité loi 25 données',
  },
  {
    href: '/legal/conditions',
    title: "Conditions d'utilisation",
    titleEn: 'Terms of use',
    section: 'legal',
    keywords: 'conditions utilisation abonnement résiliation',
  },
  {
    href: '/legal/avertissement-sante',
    title: 'Avertissement santé',
    titleEn: 'Health notice',
    section: 'legal',
    keywords: 'santé avertissement médecin douleur',
  },
  {
    href: '/legal/licences',
    title: 'Licences et crédits',
    titleEn: 'Licences and credits',
    section: 'legal',
    keywords: 'licences crédits polices médias',
  },
];

export function pagesBySection(section: SiteSection): SitePage[] {
  return sitePages.filter((p) => p.section === section);
}

/** Titre d'une page de la carte dans une langue : le français par défaut, l'anglais sur une page anglaise. */
export function titreDeLaPage(page: SitePage, langue: Locale): string {
  return langue === defaultLocale ? page.title : page.titleEn;
}
