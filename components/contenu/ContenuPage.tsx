import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { HealthNote } from '@/components/ui/HealthNote';
import { PageHero, type Crumb } from '@/components/ui/PageHero';
import type { ContenuPage as Page } from '@/lib/contenu/types';

export function ContenuPage({ page }: { page: Page }) {
  const fil: Crumb[] = [{ href: '/', label: 'Accueil' }];
  if (page.parent) fil.push({ href: page.parent.href, label: page.parent.titre });
  fil.push({ label: page.titre });

  return (
    <>
      <PageHero kicker={page.kicker} title={page.titre} lead={page.lead} crumbs={fil}>
        {page.etiquette ? (
          <p>
            <Badge variant={page.etiquette.variante}>{page.etiquette.texte}</Badge>
          </p>
        ) : null}
      </PageHero>

      {page.sections.length > 0 ? (
        <section className="sec" aria-label="Contenu">
          <div className="wrap--narrow sections-contenu prose">
            {page.sections.map((s) => (
              <section key={s.titre} aria-labelledby={`s-${slug(s.titre)}`}>
                <h2 id={`s-${slug(s.titre)}`}>{s.titre}</h2>
                {s.paragraphes.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                {s.liste && s.liste.length > 0 ? (
                  <ul>
                    {s.liste.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>
        </section>
      ) : null}

      {page.cartes && page.cartes.length > 0 ? (
        <section className="sec sec--tight" aria-label="Pages liées">
          <div className="wrap">
            <ul className="grid grid--3" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {page.cartes.map((c) => (
                <li key={c.href}>
                  <article className="card" style={{ height: '100%' }}>
                    {c.etiquette ? <Badge variant={c.etiquette.variante}>{c.etiquette.texte}</Badge> : null}
                    <h3>
                      <Link href={c.href}>{c.titre}</Link>
                    </h3>
                    <p>{c.texte}</p>
                  </article>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {page.sante ? (
        <div className="wrap--narrow" style={{ paddingBottom: 'var(--sp-7)' }}>
          <HealthNote physio={page.sante === 'physio'} />
        </div>
      ) : null}
    </>
  );
}

/** Identifiant stable et lisible pour relier un titre de section à son élément. */
function slug(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
