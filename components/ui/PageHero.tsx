import Image from 'next/image';
import type { ReactNode } from 'react';
import { FilAriane, type Crumb } from './FilAriane';

export type { Crumb };

export function PageHero({
  kicker,
  title,
  lead,
  crumbs,
  image,
  wide,
  children,
}: {
  kicker?: string;
  title: ReactNode;
  lead?: ReactNode;
  crumbs?: Crumb[];
  image?: { src: string; alt: string };
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className={`page-hero${wide ? ' page-hero--wide' : ''}`}>
      {image ? (
        <div className="page-hero__media" aria-hidden="true">
          <Image src={image.src} alt="" fill sizes="100vw" priority />
        </div>
      ) : null}
      <div className="wrap">
        {crumbs && crumbs.length > 0 ? <FilAriane crumbs={crumbs} /> : null}
        {kicker ? <p className="kicker">{kicker}</p> : null}
        <h1>{title}</h1>
        {lead ? <div className="lead">{lead}</div> : null}
        {children}
      </div>
    </header>
  );
}
