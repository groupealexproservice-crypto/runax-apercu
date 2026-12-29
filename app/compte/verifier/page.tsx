import type { Metadata } from 'next';
import { FormulaireVerification } from '@/components/compte/FormulaireVerification';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = getT(await langueDeLaRequete());
  return {
    title: t('account.verify.metaTitle'),
    description: t('account.verify.description'),
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const t = getT(await langueDeLaRequete());
  return (
    <>
      <PageHero
        kicker={t('account.kicker')}
        title={t('account.verify.title')}
        lead={t('account.verify.lead')}
        crumbs={[{ href: '/', label: t('nav.home') }, { label: t('account.verify.metaTitle') }]}
      />
      <section className="sec sec--compte">
        <div className="wrap pile">
          <noscript>
            <p className="form-status form-status--error">{t('account.needsJavascript')}</p>
          </noscript>
          <FormulaireVerification />
        </div>
      </section>
    </>
  );
}
