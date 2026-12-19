import Link from 'next/link';
import type { ReactNode } from 'react';
import { formaterKm } from '@/lib/domain/formats';
import { formaterDateLongue } from '@/lib/domain/validation';
import { formaterTemps } from '@/lib/domain/temps';
import { TraceSvg } from '@/components/espace/TraceSvg';
import type { TraceStockee } from '@/lib/domain/trace-stockee';

/** Carte d'une sortie : titre cliquable, chiffres principaux, et une ligne de détails optionnelle. */
export function CarteSortie({
  href,
  titre,
  type,
  date,
  distanceM,
  dureeS,
  allure,
  rpe,
  deniveleM,
  trace,
  traceMasquee,
  pied,
}: {
  href: string;
  titre: string;
  type: string;
  date: string;
  distanceM: number;
  dureeS: number;
  allure: string;
  rpe?: number | null;
  deniveleM?: number | null;
  trace?: TraceStockee | null;
  traceMasquee?: boolean;
  pied?: ReactNode;
}) {
  return (
    <article className="carte-sortie">
      <p className="carte-sortie__meta">
        {type} · <time dateTime={date}>{formaterDateLongue(date)}</time>
      </p>
      <h3 className="carte-sortie__titre">
        <Link href={href}>{titre}</Link>
      </h3>
      {trace ? <TraceSvg trace={trace} titre={`Tracé de ${titre}, sans fond de carte`} /> : null}
      {traceMasquee ? <p className="small">Tracé masqué pour confidentialité</p> : null}
      <dl className="carte-sortie__chiffres">
        <div>
          <dt>Distance</dt>
          <dd>{formaterKm(distanceM)} km</dd>
        </div>
        <div>
          <dt>Durée</dt>
          <dd>{formaterTemps(dureeS)}</dd>
        </div>
        <div>
          <dt>Allure</dt>
          <dd>{allure}</dd>
        </div>
      </dl>
      {deniveleM !== undefined && deniveleM !== null ? <p className="small">D+ {deniveleM} m</p> : null}
      {rpe !== undefined ? (
        <p>
          {rpe === null ? (
            <span className="badge-rpe">RPE non noté</span>
          ) : (
            <span className={rpe >= 8 ? 'badge-rpe badge-rpe--haut' : 'badge-rpe badge-rpe--ok'}>RPE {rpe}</span>
          )}
        </p>
      ) : null}
      {pied ? <div className="carte-sortie__pied">{pied}</div> : null}
    </article>
  );
}
