import type { Metadata } from 'next';
import { FormulaireMotDePasseOublie } from '@/components/compte/FormulaireMotDePasseOublie';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { VALIDITE_LIEN_MINUTES } from '@/lib/serveur/courriel/gabarits';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = getT(await langueDeLaRequete());
  return {
    title: t('account.forgot.title'),
    description: t('account.forgot.description'),
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const t = getT(await langueDeLaRequete());
  return (
    <>
      <PageHero
        kicker={t('account.kicker')}
        title={t('account.forgot.title')}
        lead={t('account.forgot.lead')}
        crumbs={[
          { href: '/', label: t('nav.home') },
          { href: '/compte/connexion', label: t('account.signIn.title') },
          { label: t('account.forgot.title') },
        ]}
      />
      <section className="sec sec--compte">
        <div className="wrap pile">
          <FormulaireMotDePasseOublie />
          <p className="small">
            {texteRiche(t('account.forgot.validity', { minutes: VALIDITE_LIEN_MINUTES.reinitialisation }), {
              signIn: (texte) => <Lien href="/compte/connexion">{texte}</Lien>,
            })}
          </p>
        </div>
      </section>
    </>
  );
}
