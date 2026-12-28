/** Page d'une sortie : d'où vient l'effort ressenti qu'elle montre. Les autres textes de la page sont dans espace.ts. */
import { textesParLangue } from '@/lib/i18n/typographie';

export interface TextesSortie {
  /** Balise « <lien> » : la sortie répétée, où la personne a noté son effort. */
  effortRepris: string;
  /** Ajouté pour la personne à qui est la sortie. */
  noterIci: string;
}

export const textesSortie = textesParLangue<TextesSortie>({
  fr: {
    effortRepris: 'Effort ressenti : noté sur <lien>l’autre enregistrement de cette sortie</lien>.',
    noterIci: 'Pour en noter un autre ici, modifiez cette sortie.',
  },
  en: {
    effortRepris: 'Perceived effort: rated on <lien>the other record of this run</lien>.',
    noterIci: 'To rate it differently here, edit this run.',
  },
});
