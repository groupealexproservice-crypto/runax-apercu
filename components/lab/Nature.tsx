import type { NatureMesure } from '@/lib/domain/mesures';
import type { Locale } from '@/lib/i18n/locales';
import { textesLab } from '@/lib/i18n/textes/lab';

/**
 * D'où vient un nombre, d'un coup d'œil : un disque plein pour une mesure, un anneau pour ce que la personne déclare, un
 * anneau en pointillé pour une estimation. Le mot est toujours là : le dessin ne porte rien à lui seul.
 */
export function Nature({ nature, langue }: { nature: NatureMesure; langue: Locale }) {
  return (
    <span className="nature">
      <span className={`point-nature point-nature--${nature}`} aria-hidden="true" />
      {textesLab[langue].natures[nature].nom}
    </span>
  );
}

/** Un nombre et sa nature : la marque devant, le mot lu par un lecteur d'écran après. */
export function Nombre({ nature, langue, children }: { nature: NatureMesure; langue: Locale; children: string }) {
  return (
    <span className="nombre-lab">
      <span className={`point-nature point-nature--${nature}`} aria-hidden="true" />
      <span>
        {children}
        <span className="visually-hidden"> ({textesLab[langue].natures[nature].nom.toLowerCase()})</span>
      </span>
    </span>
  );
}
