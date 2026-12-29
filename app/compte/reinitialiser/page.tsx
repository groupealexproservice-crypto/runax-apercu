import type { Metadata } from 'next';
import { FormulaireReinitialisation } from '@/components/compte/FormulaireReinitialisation';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = getT(await langueDeLaRequete());
  return {
    title: t('account.reset.metaTitle'),
    description: t('account.reset.description'),
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const t = getT(await langueDeLaRequete());
  return (
    <>
      <PageHero
        kicker={t('account.kicker')}
        title={t('account.reset.title')}
        lead={t('account.reset.lead')}
        crumbs={[{ href: '/', label: t('nav.home') }, { label: t('account.reset.metaTitle') }]}
      />
      <section className="sec sec--compte">
        <div className="wrap pile">
          <noscript>
            <p className="form-status form-status--error">{t('account.needsJavascript')}</p>
          </noscript>
          <FormulaireReinitialisation />
        </div>
      </section>
    </>
  );
}
