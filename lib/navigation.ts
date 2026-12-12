/**
 * Carte du site : source unique pour l'en-tête, le pied de page, le plan du site, le sitemap
 * et la recherche d'Alex. Une page n'entre ici qu'une fois construite : aucun lien mort.
 */

export type SiteSection = 'accueil' | 'apprendre' | 'entrainement' | 'sante' | 'communaute' | 'runax' | 'legal';

export interface SitePage {
  href: string;
  title: string;
  section: SiteSection;
  /** Mots utiles à la recherche d'Alex (sans intelligence artificielle). */
  keywords?: string;
}

export const sectionTitles: Record<SiteSection, string> = {
  accueil: 'Accueil',
  apprendre: 'Apprendre',
  entrainement: "S'entraîner",
  sante: 'Santé du coureur',
  communaute: 'Communauté',
  runax: 'RUNAX',
  legal: 'Légal',
};

export const sitePages: SitePage[] = [
  { href: '/', title: 'Accueil', section: 'accueil' },

  {
    href: '/apprendre',
    title: 'Apprendre : cours et parcours',
    section: 'apprendre',
    keywords: 'cours académie leçons technique foulée apprendre',
  },
  {
    href: '/apprendre/cours/progresser-sans-se-blesser',
    title: 'Progresser sans se blesser',
    section: 'apprendre',
    keywords: 'charge progression volume blessure règle 10 pourcent',
  },
  {
    href: '/apprendre/cours/foulee-et-cadence',
    title: 'Foulée et cadence',
    section: 'apprendre',
    keywords: 'cadence foulée posture technique pas',
  },
  {
    href: '/apprendre/cours/fractionne-sur-piste',
    title: 'Fractionné sur piste',
    section: 'apprendre',
    keywords: 'fractionné piste répétitions vitesse 400 800',
  },
  {
    href: '/apprendre/cours/sortie-longue',
    title: 'La sortie longue',
    section: 'apprendre',
    keywords: 'sortie longue endurance hydratation dénivelé',
  },
  {
    href: '/apprendre/cours/allures-et-efforts',
    title: 'Allures et efforts',
    section: 'apprendre',
    keywords: 'allure effort zone parole fréquence cardiaque',
  },
  {
    href: '/apprendre/cours/echauffement-et-retour-au-calme',
    title: 'Échauffement et retour au calme',
    section: 'apprendre',
    keywords: 'échauffement retour au calme étirement',
  },
  {
    href: '/apprendre/methodes-du-monde',
    title: 'Méthodes du monde',
    section: 'apprendre',
    keywords: 'méthode kenya éthiopie afrique de l est altitude groupe',
  },
  { href: '/videos', title: 'Vidéothèque', section: 'apprendre', keywords: 'vidéo vidéos chapitres sous-titres' },

  { href: '/entrainement', title: "S'entraîner", section: 'entrainement', keywords: 'entraînement plan séance' },
  {
    href: '/entrainement/plans',
    title: 'Créer un plan (exemple)',
    section: 'entrainement',
    keywords: 'plan personnalisé questionnaire 5 km 10 km semi marathon trail piste',
  },
  { href: '/outils', title: 'Outils', section: 'entrainement', keywords: 'outil chronomètre minuteur calculateur' },
  { href: '/outils/chronometre', title: 'Chronomètre', section: 'entrainement', keywords: 'chrono tours temps' },
  {
    href: '/outils/intervalles',
    title: "Minuteur d'intervalles",
    section: 'entrainement',
    keywords: 'intervalles fractionné minuteur bip récupération',
  },
  {
    href: '/outils/allure',
    title: "Calculateur d'allure et prédiction",
    section: 'entrainement',
    keywords: 'allure vitesse temps de passage riegel prédiction',
  },
  {
    href: '/outils/import',
    title: 'Importer une sortie (GPX, TCX, FIT)',
    section: 'entrainement',
    keywords: 'gpx tcx fit montre garmin coros polar suunto import',
  },

  { href: '/sante', title: 'Santé du coureur', section: 'sante', keywords: 'santé blessure prévention' },
  {
    href: '/sante/prevenir-les-blessures',
    title: 'Prévenir les blessures',
    section: 'sante',
    keywords: 'blessure prévention charge douleur',
  },
  {
    href: '/sante/recuperation-et-auto-massage',
    title: 'Récupération et auto-massage',
    section: 'sante',
    keywords: 'massage récupération rouleau sommeil mollets',
  },
  { href: '/sante/mobilite', title: 'Mobilité', section: 'sante', keywords: 'mobilité étirements hanches chevilles' },
  {
    href: '/sante/renforcement',
    title: 'Renforcement du coureur',
    section: 'sante',
    keywords: 'musculation renforcement gainage fentes',
  },

  { href: '/communaute', title: 'Communauté', section: 'communaute', keywords: 'communauté profil partager sortie' },
  {
    href: '/communaute/sortie-montreal',
    title: 'Sortie gratuite à Montréal',
    section: 'communaute',
    keywords: 'sortie groupe gratuite montréal course',
  },

  { href: '/abonnement', title: 'Abonnement', section: 'runax', keywords: 'prix abonnement 35 taxes tps tvq résilier' },
  {
    href: '/athlete-et-coach',
    title: 'Athlète et coach',
    section: 'runax',
    keywords: 'alexandre ben amor steeple palmarès',
  },
  { href: '/faq', title: 'Questions fréquentes', section: 'runax', keywords: 'faq question aide' },
  { href: '/contact', title: 'Contact', section: 'runax', keywords: 'contact écrire message' },
  { href: '/plan-du-site', title: 'Plan du site', section: 'runax' },

  {
    href: '/legal/confidentialite',
    title: 'Politique de confidentialité',
    section: 'legal',
    keywords: 'confidentialité loi 25 données',
  },
  {
    href: '/legal/conditions',
    title: "Conditions d'utilisation",
    section: 'legal',
    keywords: 'conditions utilisation abonnement résiliation',
  },
  {
    href: '/legal/avertissement-sante',
    title: 'Avertissement santé',
    section: 'legal',
    keywords: 'santé avertissement médecin douleur',
  },
  {
    href: '/legal/licences',
    title: 'Licences et crédits',
    section: 'legal',
    keywords: 'licences crédits polices médias',
  },
];

export function pagesBySection(section: SiteSection): SitePage[] {
  return sitePages.filter((p) => p.section === section);
}
