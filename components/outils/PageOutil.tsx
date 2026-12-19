import type { ReactNode } from 'react';
import { PageHero } from '@/components/ui/PageHero';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { textesOutils } from '@/lib/i18n/textes/outils';

/**
 * Mise en page commune des outils : fil d'Ariane, titre, description, puis l'outil. Les textes communs suivent la
 * langue de la page ; une page non traduite (l'import d'une sortie) passe le français.
 */
export function PageOutil({
  langue,
  titre,
  lead,
  children,
}: {
  langue: Locale;
  titre: string;
  lead: string;
  children: ReactNode;
}) {
  const t = textesOutils[langue].commun;
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={titre}
        lead={lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/outils', label: t.outils },
          { label: titre },
        ]}
      />
      <section className="sec" aria-label={t.zone}>
        <div className="wrap--narrow">{children}</div>
      </section>
    </>
  );
}
