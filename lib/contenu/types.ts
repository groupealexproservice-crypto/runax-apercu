import type { Locale } from '@/lib/i18n/locales';

export type VarianteBadge = 'example' | 'confirm' | 'neutral' | 'solid';

export interface Etiquette {
  variante: VarianteBadge;
  texte: string;
}

export interface SectionContenu {
  titre: string;
  paragraphes: string[];
  liste?: string[];
  /** Liens vers des ressources ou avis écrits, non traduits automatiquement par le routeur. */
  liens?: { href: string; texte: string; hrefLang?: Locale }[];
}

export interface CarteContenu {
  href: string;
  titre: string;
  texte: string;
  etiquette?: Etiquette;
}

/** Une page de contenu écrit. Les pages à outils ou à formulaires ont leur propre route. */
export interface ContenuPage {
  href: string;
  /** Page parente pour le fil d'Ariane. */
  parent?: { href: string; titre: string };
  kicker: string;
  titre: string;
  lead: string;
  etiquette?: Etiquette;
  sections: SectionContenu[];
  cartes?: CarteContenu[];
  /** Mention santé obligatoire : « general » ou « physio » (à valider par un kinésithérapeute). */
  sante?: 'general' | 'physio';
  locale?: Locale;
}
