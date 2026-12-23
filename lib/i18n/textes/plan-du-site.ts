/**
 * Textes du plan du site, par langue. La version anglaise a le même type que la version française : un texte oublié,
 * ou une rubrique sans titre, ne compile pas ; tests/unit/langues.test.ts vérifie qu'aucun n'est vide. Les titres des
 * pages viennent de la carte du site (lib/navigation.ts, `titreDeLaPage`). Traduction à relire avant de
 * publier l'anglais (docs/a-confirmer.md).
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import { textesParLangue } from '@/lib/i18n/typographie';
import { sectionTitles, type SiteSection } from '@/lib/navigation';

const fr = {
  titre: 'Plan du site',
  description: `Toutes les pages publiées de ${MARQUE}, par rubrique.`,
  kicker: 'Navigation',
  /** « {n} » : nombre de pages de la carte du site. */
  lead: '{n} pages publiées, classées par rubrique.',
  rubriques: sectionTitles as Readonly<Record<SiteSection, string>>,
};

export type TextesPlanDuSite = typeof fr;

const en: TextesPlanDuSite = {
  titre: 'Site map',
  description: `All published ${MARQUE} pages, by section.`,
  kicker: 'Navigation',
  // Les pages non traduites gardent leur titre anglais ; leur lien porte la marque « FR » (components/i18n/Langue.tsx).
  lead: '{n} published pages, by section. Pages marked FR are in French.',
  rubriques: {
    accueil: 'Home',
    apprendre: 'Learn',
    entrainement: 'Train',
    sante: 'Runner health',
    communaute: 'Community',
    runax: MARQUE,
    legal: 'Legal',
  },
};

export const textesPlanDuSite = textesParLangue<TextesPlanDuSite>({ fr, en });
