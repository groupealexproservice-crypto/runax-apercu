import { MARQUE, signatureDe } from '@/lib/ecosysteme/marque';
import type { Locale } from '@/lib/i18n/locales';

/** Nom public en typographie. Le fichier logo historique reste servi aux icônes installables. */
export function Marque({ langue = 'fr', signature = true }: { langue?: Locale; signature?: boolean }) {
  return (
    <span className="marque">
      <span className="marque__nom">{MARQUE}</span>
      {signature ? <span className="marque__sig">{signatureDe(langue)}</span> : null}
    </span>
  );
}
