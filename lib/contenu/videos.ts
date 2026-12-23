import type { ItemVideo } from '@/lib/domain/videotheque';
import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { typographier } from '@/lib/i18n/typographie';
import { videosEn } from './videos-en';

/**
 * Catalogue de la vidéothèque. Aucune vidéo BENEX ATHLETIC n'est publiée : chaque entrée est « à produire »
 * et renvoie à la fiche écrite correspondante (`fiche`). Les durées sont des cibles de tournage, pas des durées réelles.
 */
export const videosCatalogue = typographier<ItemVideo[]>([
  {
    id: 'foulee-cadence',
    titre: 'Foulée et cadence : courir plus léger',
    resume: 'Cadence, posture et un essai simple à faire seul.',
    discipline: 'general',
    theme: 'technique',
    niveau: 'tous',
    dureeMin: 5,
    statut: 'video-a-produire',
    publieLe: '',
    tags: ['cadence', 'foulée', 'posture'],
    fiche: '/apprendre/cours/foulee-et-cadence',
  },
  {
    id: 'progresser-sans-se-blesser',
    titre: 'Progresser sans se blesser',
    resume: "La charge d'entraînement, les règles souvent citées et les signes d'alerte.",
    discipline: 'general',
    theme: 'prevention',
    niveau: 'tous',
    dureeMin: 6,
    statut: 'video-a-produire',
    publieLe: '',
    tags: ['charge', 'progression', 'blessure'],
    fiche: '/apprendre/cours/progresser-sans-se-blesser',
  },
  {
    id: 'fractionne-piste',
    titre: 'Fractionné sur piste',
    resume: 'Structurer des répétitions courtes, avec une récupération complète.',
    discipline: 'piste',
    theme: 'steeple-piste',
    niveau: 'intermediaire',
    dureeMin: 6,
    statut: 'video-a-produire',
    publieLe: '',
    tags: ['fractionné', 'piste', 'vitesse'],
    fiche: '/apprendre/cours/fractionne-sur-piste',
  },
  {
    id: 'sortie-longue',
    titre: 'La sortie longue',
    resume: 'Tenir la durée à allure facile et progresser par paliers.',
    discipline: 'route',
    theme: 'technique',
    niveau: 'debutant',
    dureeMin: 5,
    statut: 'video-a-produire',
    publieLe: '',
    tags: ['endurance', 'sortie longue'],
    fiche: '/apprendre/cours/sortie-longue',
  },
  {
    id: 'allures-et-efforts',
    titre: 'Allures et efforts : parler, respirer, mesurer',
    resume: "Trois repères pour régler l'intensité, avec ou sans montre.",
    discipline: 'general',
    theme: 'technique',
    niveau: 'tous',
    dureeMin: 4,
    statut: 'video-a-produire',
    publieLe: '',
    tags: ['allure', 'effort', 'fréquence cardiaque'],
    fiche: '/apprendre/cours/allures-et-efforts',
  },
  {
    id: 'echauffement-retour-calme',
    titre: 'Échauffement et retour au calme',
    resume: 'Une routine simple de 10 à 15 minutes avant et après la séance.',
    discipline: 'general',
    theme: 'mobilite',
    niveau: 'tous',
    dureeMin: 5,
    statut: 'video-a-produire',
    publieLe: '',
    tags: ['échauffement', 'mobilité'],
    fiche: '/apprendre/cours/echauffement-et-retour-au-calme',
  },
  {
    id: 'methodes-du-monde',
    titre: 'Méthodes du monde : ce qu’on peut retenir',
    resume: "Pourquoi « la méthode d'un pays » est un raccourci trompeur, et ce qui est documenté.",
    discipline: 'general',
    theme: 'methodes-du-monde',
    niveau: 'tous',
    dureeMin: 8,
    statut: 'video-a-produire',
    publieLe: '',
    tags: ['méthode', 'altitude', 'groupe'],
    fiche: '/apprendre/methodes-du-monde',
  },
  {
    id: 'renforcement-coureur',
    titre: 'Renforcement du coureur',
    resume: 'Gainage, fentes et mollets, avec une progression simple.',
    discipline: 'general',
    theme: 'musculation',
    niveau: 'tous',
    dureeMin: 7,
    statut: 'video-a-produire',
    publieLe: '',
    tags: ['renforcement', 'gainage', 'mollets'],
    fiche: '/sante/renforcement',
  },
  {
    id: 'recuperation-auto-massage',
    titre: 'Récupération et auto-massage',
    resume: 'Ce que disent les études sur les outils de détente, et des conseils prudents.',
    discipline: 'general',
    theme: 'recuperation',
    niveau: 'tous',
    dureeMin: 4,
    statut: 'video-a-produire',
    publieLe: '',
    tags: ['massage', 'récupération', 'sommeil'],
    fiche: '/sante/recuperation-et-auto-massage',
  },
]);

/**
 * Catalogue dans une langue : en français, le catalogue ; en anglais, le titre, le résumé et les mots-clés de chaque
 * entrée viennent de lib/contenu/videos-en.ts, le reste (thème, niveau, durée visée, état, fiche) du catalogue. Une
 * entrée sans traduction est une erreur, jamais un repli sur le français (les tests le vérifient avant la mise en ligne).
 */
export function videosDansLaLangue(langue: Locale): ItemVideo[] {
  if (langue === defaultLocale) return videosCatalogue;
  return videosCatalogue.map((item) => {
    const texte = videosEn[item.id];
    if (!texte) throw new Error(`Vidéothèque : entrée sans traduction anglaise (${item.id}).`);
    return { ...item, titre: texte.titre, resume: texte.resume, tags: [...texte.tags] };
  });
}
