import { formaterKm } from '@/lib/domain/formats';
import type { Locale } from '@/lib/i18n/locales';

/** Barres des kilomètres réellement courus, un jour par barre. Aucune valeur n’est estimée. */
export function HistogrammeSemaine({
  jours,
  langue,
  titre,
  vide,
}: {
  jours: readonly { date: string; metres: number; lettre: string }[];
  langue: Locale;
  titre: string;
  vide: string;
}) {
  const max = Math.max(0, ...jours.map((jour) => jour.metres));
  const largeur = 560;
  const hauteur = 168;
  const base = 132;
  const pas = largeur / jours.length;
  return (
    <figure className="histo-semaine">
      <figcaption>{titre}</figcaption>
      {max === 0 ? <p className="small">{vide}</p> : null}
      <svg viewBox={`0 0 ${largeur} ${hauteur}`} role="img" aria-label={titre}>
        {jours.map((jour, index) => {
          const h = max === 0 ? 0 : Math.round((jour.metres / max) * 96);
          const x = index * pas + pas * 0.22;
          const w = pas * 0.56;
          return (
            <g key={jour.date}>
              <rect x={x} y={base - h} width={w} height={h} rx="4" />
              <text x={x + w / 2} y={base + 18} textAnchor="middle">
                {jour.lettre}
              </text>
              <text x={x + w / 2} y={base - h - 6} textAnchor="middle">
                {jour.metres > 0 ? formaterKm(jour.metres, langue) : ''}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
