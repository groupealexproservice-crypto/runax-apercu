import Link from 'next/link';
import type { ReactNode } from 'react';
import { formaterKm } from '@/lib/domain/formats';
import { formaterDateLongue } from '@/lib/domain/validation';
import { formaterTemps } from '@/lib/domain/temps';

/** Carte d'une sortie : titre cliquable, chiffres principaux, et une ligne de détails optionnelle. */
export function CarteSortie({
  href,
  titre,
  type,
  date,
  distanceM,
  dureeS,
  allure,
  pied,
}: {
  href: string;
  titre: string;
  type: string;
  date: string;
  distanceM: number;
  dureeS: number;
  allure: string;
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
      {pied ? <div className="carte-sortie__pied">{pied}</div> : null}
    </article>
  );
}
