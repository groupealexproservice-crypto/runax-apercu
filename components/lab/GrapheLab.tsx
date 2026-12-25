'use client';

import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import {
  lignesDe,
  placeSur,
  pointLePlusProche,
  type Axe,
  type PointDeGraphe,
  type SerieDeGraphe,
} from '@/lib/domain/graphe';
import { textesLab } from '@/lib/i18n/textes/lab';

const TOUCHES: Record<string, (rang: number, dernier: number) => number> = {
  ArrowRight: (rang, dernier) => Math.min(dernier, rang + 1),
  ArrowUp: (rang, dernier) => Math.min(dernier, rang + 1),
  ArrowLeft: (rang) => Math.max(0, rang - 1),
  ArrowDown: (rang) => Math.max(0, rang - 1),
  Home: () => 0,
  End: (_, dernier) => dernier,
};

/** Au-delà, les points se touchent : ils rapetissent. */
const POINTS_SERRES = 14;

const pct = (part: number) => `${(part * 100).toFixed(2)}%`;

const abscisse = ({ gauche, decalage }: { gauche: number; decalage: number }) =>
  decalage === 0 ? pct(gauche) : `calc(${pct(gauche)} + ${decalage}px)`;

/** Deux points d'une même série au même endroit : l'un cacherait l'autre. Écart entre eux, en pixels. */
const PAS = 16;
function decalageDe(point: PointDeGraphe, points: readonly PointDeGraphe[]): number {
  const memes = points.filter(({ x }) => x === point.x);
  return (memes.indexOf(point) - (memes.length - 1) / 2) * PAS;
}

/**
 * Graphique du Lab. Le doigt, la souris ou les flèches choisissent un point, dont la phrase s'écrit sous le dessin ; un
 * lecteur d'écran l'entend comme la valeur d'un curseur. Les mêmes phrases sont dans la liste repliée. Les textes ne
 * suivent pas l'échelle du dessin : ils se lisent aussi bien sur un téléphone.
 */
export function GrapheLab({
  titre,
  series,
  axeX,
  axeY,
  unite,
  inverse = false,
}: {
  titre: string;
  series: readonly SerieDeGraphe[];
  axeX: Axe;
  axeY: Axe;
  /** Unité de l'axe vertical, écrite une fois. */
  unite: string;
  /** Les petites valeurs en haut : une allure plus basse est plus rapide. */
  inverse?: boolean;
}) {
  const t = textesLab[useLangue()].graphe;
  const [choisi, choisir] = useState<number | null>(null);
  const hauteurDe = (valeur: number) => (inverse ? placeSur(axeY, valeur) : 1 - placeSur(axeY, valeur));
  const places = series
    .flatMap((serie, rangSerie) =>
      serie.points.map((point) => ({
        cle: `${rangSerie}-${point.x}-${point.nature}`,
        rangSerie,
        nature: point.nature,
        phrase: series.length > 1 ? `${serie.nom}. ${point.texte}` : point.texte,
        gauche: placeSur(axeX, point.x),
        decalage: decalageDe(point, serie.points),
        haut: hauteurDe(point.y),
        fourchette:
          point.bas === undefined || point.haut === undefined
            ? null
            : ([hauteurDe(point.bas), hauteurDe(point.haut)].sort((a, b) => a - b) as [number, number]),
      })),
    )
    .sort((a, b) => a.gauche - b.gauche || a.rangSerie - b.rangSerie || a.decalage - b.decalage);
  const dernier = places.length - 1;
  if (dernier < 0) return null;
  const montre = choisi === null ? undefined : places[Math.min(choisi, dernier)];

  const classes = [
    'graphe',
    ...(series.length > 1 ? ['graphe--deux'] : []),
    ...(places.length > POINTS_SERRES * series.length ? ['graphe--serre'] : []),
  ].join(' ');

  const viser = (evenement: PointerEvent<HTMLDivElement>) => {
    const cadre = evenement.currentTarget.getBoundingClientRect();
    const x = (evenement.clientX - cadre.left) / cadre.width;
    const y = (evenement.clientY - cadre.top) / cadre.height;
    const vues = places.map((place) => ({ ...place, gauche: place.gauche + place.decalage / cadre.width }));
    choisir(pointLePlusProche(vues, x, y, cadre.width / cadre.height));
  };
  const avancer = (evenement: KeyboardEvent) => {
    const aller = TOUCHES[evenement.key];
    if (!aller) return;
    evenement.preventDefault();
    choisir(aller(choisi ?? (evenement.key === 'Home' ? 0 : -1), dernier));
  };

  return (
    <figure className={classes}>
      <figcaption>{titre}</figcaption>
      {series.length > 1 ? (
        <ul className="graphe__legende">
          {series.map((serie, rang) => (
            <li key={serie.nom} data-serie={rang}>
              {serie.nom}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="graphe__dessin">
        <p className="graphe__unite">{unite}</p>
        <ul className="graphe__y" aria-hidden="true">
          {axeY.reperes.map((repere) => (
            <li key={repere.valeur} style={{ top: pct(hauteurDe(repere.valeur)) }}>
              {repere.texte}
            </li>
          ))}
        </ul>
        <div
          className="graphe__zone"
          role="slider"
          tabIndex={0}
          aria-label={titre}
          aria-valuemin={1}
          aria-valuemax={places.length}
          aria-valuenow={(choisi ?? 0) + 1}
          aria-valuetext={montre?.phrase ?? places[0]?.phrase}
          onPointerMove={viser}
          onPointerDown={viser}
          onPointerLeave={(evenement) => (evenement.pointerType === 'mouse' ? choisir(null) : undefined)}
          onKeyDown={avancer}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            {axeY.reperes.map((repere) => (
              <line
                key={repere.valeur}
                className="graphe__repere"
                x1="0"
                x2="100"
                y1={hauteurDe(repere.valeur) * 100}
                y2={hauteurDe(repere.valeur) * 100}
              />
            ))}
            {series.map((serie, rang) =>
              lignesDe(serie).map((ligne) => (
                <polyline
                  key={`${rang}-${ligne[0]?.groupe ?? ''}`}
                  data-serie={rang}
                  points={ligne
                    .map(({ x, y }) => `${(placeSur(axeX, x) * 100).toFixed(2)},${(hauteurDe(y) * 100).toFixed(2)}`)
                    .join(' ')}
                />
              )),
            )}
          </svg>
          {montre ? <span className="graphe__curseur" style={{ left: abscisse(montre) }} /> : null}
          {places.map((place, rang) => {
            const { cle, rangSerie, nature, haut, fourchette } = place;
            return (
              <span key={cle} data-serie={rangSerie} data-choisi={rang === choisi || undefined}>
                {fourchette ? (
                  <span
                    className="graphe__fourchette"
                    style={{
                      left: abscisse(place),
                      top: pct(fourchette[0]),
                      height: pct(fourchette[1] - fourchette[0]),
                    }}
                  />
                ) : null}
                <span
                  className={`point-nature point-nature--${nature}`}
                  style={{ left: abscisse(place), top: pct(haut) }}
                />
              </span>
            );
          })}
        </div>
        <ul className="graphe__x" aria-hidden="true">
          {axeX.reperes.map((repere) => (
            <li key={repere.valeur} style={{ left: pct(placeSur(axeX, repere.valeur)) }}>
              {repere.texte}
            </li>
          ))}
        </ul>
      </div>
      <p className="graphe__lu">{montre?.phrase ?? t.lire}</p>
      <details>
        <summary>{t.donnees}</summary>
        <ul>
          {places.map((point, rang) => (
            <li key={rang}>{point.phrase}</li>
          ))}
        </ul>
      </details>
    </figure>
  );
}
