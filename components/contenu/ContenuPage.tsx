import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { Badge } from '@/components/ui/Badge';
import { HealthNote } from '@/components/ui/HealthNote';
import { PageHero, type Crumb } from '@/components/ui/PageHero';
import type { ContenuPage as Page } from '@/lib/contenu/types';
import { defaultLocale, intlLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';

/**
 * Page de contenu écrit, dans la langue de la requête. Une page traduite le dit, avec un lien vers la version
 * française (chargée en entier : changement de langue).
 */
export function ContenuPage({ page, langue = defaultLocale }: { page: Page; langue?: Locale }) {
  const t = getT(langue);
  const fil: Crumb[] = [{ href: '/', label: t('nav.home') }];
  if (page.parent) fil.push({ href: page.parent.href, label: page.parent.titre });
  fil.push({ label: page.titre });
  const traduite = langue !== defaultLocale;

  return (
    <>
      <PageHero kicker={page.kicker} title={page.titre} lead={page.lead} crumbs={fil}>
        {page.etiquette ? (
          <p>
            <Badge variant={page.etiquette.variante}>{page.etiquette.texte}</Badge>
          </p>
        ) : null}
        {traduite ? (
          <p>
            {texteRiche(t('content.translation'), {
              french: (texte) => (
                <a href={page.href} hrefLang={intlLocale[defaultLocale]} lang={intlLocale[defaultLocale]}>
                  {texte}
                </a>
              ),
            })}
          </p>
        ) : null}
      </PageHero>

      {page.sections.length > 0 ? (
        <div className="sec">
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
                {s.liens && s.liens.length > 0 ? (
                  <ul>
                    {s.liens.map((lien) => (
                      <li key={lien.href}>
                        <a href={lien.href} hrefLang={lien.hrefLang}>
                          {lien.texte}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>
        </div>
      ) : null}

      {page.cartes && page.cartes.length > 0 ? (
        <section className="sec sec--tight" aria-label={t('content.related')}>
          <div className="wrap">
            <ul className="grid grid--3" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {page.cartes.map((c) => (
                <li key={c.href}>
                  <article className="card" style={{ height: '100%' }}>
                    {c.etiquette ? <Badge variant={c.etiquette.variante}>{c.etiquette.texte}</Badge> : null}
                    <h3>
                      <Lien href={c.href}>{c.titre}</Lien>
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
