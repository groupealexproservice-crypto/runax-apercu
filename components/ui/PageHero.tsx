import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

export interface Crumb {
  href?: string;
  label: string;
}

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
        {crumbs && crumbs.length > 0 ? (
          <nav aria-label="Fil d'Ariane">
            <ol className="crumbs">
              {crumbs.map((c, i) => (
                <li key={`${c.label}-${i}`}>
                  {c.href ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        {kicker ? <p className="kicker">{kicker}</p> : null}
        <h1>{title}</h1>
        {lead ? <div className="lead">{lead}</div> : null}
        {children}
      </div>
    </header>
  );
}
