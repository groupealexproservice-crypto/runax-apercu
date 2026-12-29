import type { Metadata } from 'next';
import { FormulaireNouvelleAdresse } from '@/components/compte/FormulaireNouvelleAdresse';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = getT(await langueDeLaRequete());
  return {
    title: t('account.newAddress.metaTitle'),
    description: t('account.newAddress.description'),
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const t = getT(await langueDeLaRequete());
  return (
    <>
      <PageHero
        kicker={t('account.kicker')}
        title={t('account.newAddress.title')}
        lead={t('account.newAddress.lead')}
        crumbs={[{ href: '/', label: t('nav.home') }, { label: t('account.newAddress.metaTitle') }]}
      />
      <section className="sec sec--compte">
        <div className="wrap pile">
          <noscript>
            <p className="form-status form-status--error">{t('account.needsJavascript')}</p>
          </noscript>
          <FormulaireNouvelleAdresse />
        </div>
      </section>
    </>
  );
}
