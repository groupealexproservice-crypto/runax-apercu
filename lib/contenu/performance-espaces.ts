import type { Locale } from '@/lib/i18n/locales';

export interface PagePerformance {
  href: string;
  titre: Record<Locale, string>;
  lead: Record<Locale, string>;
  sections: { titre: Record<Locale, string>; texte: Record<Locale, string> }[];
  suite: Record<Locale, string>;
}

export const PAGES_PERFORMANCE: readonly PagePerformance[] = [
  {
    href: '/sante/nutrition',
    titre: { fr: 'Nutrition sportive', en: 'Sports nutrition' },
    lead: {
      fr: 'Repères sobres pour manger autour de la course. Ce n’est pas un avis médical ni un plan personnalisé.',
      en: 'Plain guidance for eating around a run. This is not medical advice or a personal plan.',
    },
    sections: [
      {
        titre: { fr: 'Avant', en: 'Before' },
        texte: {
          fr: 'Un repas habituel, digeste, pris assez tôt pour ne pas courir l’estomac lourd. L’eau suffit pour une sortie courte.',
          en: 'A familiar, easy meal, early enough that you do not start with a heavy stomach. Water is enough for a short run.',
        },
      },
      {
        titre: { fr: 'Pendant', en: 'During' },
        texte: {
          fr: 'Au-delà d’environ une heure, beaucoup de coureurs boivent et prennent un apport simple. Les besoins varient : aucun produit n’est recommandé ici.',
          en: 'Past about an hour, many runners drink and take a simple fuel. Needs vary: no product is recommended here.',
        },
      },
      {
        titre: { fr: 'Après', en: 'After' },
        texte: {
          fr: 'Boire, puis un repas normal avec des glucides et des protéines. Un trouble digestif qui dure mérite un avis professionnel.',
          en: 'Drink, then a normal meal with carbohydrates and protein. Lasting digestive trouble deserves professional advice.',
        },
      },
    ],
    suite: {
      fr: 'Le calculateur de besoins et le suivi alimentaire ouvriront en V2. Aucun prix ni aucun partenaire n’est publié.',
      en: 'A needs calculator and food tracking will open in V2. No price and no partner are published.',
    },
  },
  {
    href: '/reseau-professionnels',
    titre: { fr: 'Réseau de professionnels', en: 'Professional network' },
    lead: {
      fr: 'Aucun professionnel n’est référencé aujourd’hui. La liste restera vide tant qu’une personne réelle n’aura pas accepté d’y figurer.',
      en: 'No professional is listed today. The list stays empty until a real person agrees to appear.',
    },
    sections: [
      {
        titre: { fr: 'Ce qui est prévu', en: 'What is planned' },
        texte: {
          fr: 'En V3, un annuaire pourra présenter des coachs, des professionnels de santé et des services liés à la course, avec leur accord.',
          en: 'In V3, a directory may present coaches, health professionals and running services, with their agreement.',
        },
      },
    ],
    suite: {
      fr: 'Aucun faux partenaire, aucun témoignage et aucun tarif inventé.',
      en: 'No fake partner, no testimonial and no invented fee.',
    },
  },
];

export function pagePerformance(href: string): PagePerformance | undefined {
  return PAGES_PERFORMANCE.find((page) => page.href === href);
}
