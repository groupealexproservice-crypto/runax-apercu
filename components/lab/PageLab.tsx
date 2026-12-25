import type { ReactNode } from 'react';
import { NavigationLab } from './NavigationLab';
import { PageHero } from '@/components/ui/PageHero';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesLab } from '@/lib/i18n/textes/lab';

/** Cadre commun aux pages du Lab : titre, fil d'Ariane, pages du Lab, puis le contenu. */
export function PageLab({
  langue,
  titre,
  lead,
  fil = [],
  children,
}: {
  langue: Locale;
  titre: string;
  lead: string;
  /** Ce qui suit « Performance Lab » dans le fil d'Ariane. Vide sur la vue d'ensemble. */
  fil?: readonly { href?: string; label: string }[];
  children: ReactNode;
}) {
  const { nom } = textesLab[langue];
  return (
    <>
      <PageHero
        kicker={fil.length > 0 ? nom : undefined}
        title={titre}
        lead={lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          fil.length > 0 ? { href: '/mon-espace/lab', label: nom } : { label: nom },
          ...fil,
        ]}
      />
      <section className="sec">
        <div className="wrap pile lab">
          <NavigationLab />
          {children}
        </div>
      </section>
    </>
  );
}
