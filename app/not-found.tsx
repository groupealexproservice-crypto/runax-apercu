import { Lien } from '@/components/i18n/Langue';
import { LienVersionFrancaise } from '@/components/i18n/LienVersionFrancaise';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';

export default async function NotFound() {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return (
    <section className="sec">
      <div className="wrap--narrow">
        <p className="kicker">{t('notFound.kicker')}</p>
        <h1 className="h1-page" style={{ marginTop: 16 }}>
          {t('notFound.title')}
        </h1>
        <p className="lead" style={{ marginTop: 18 }}>
          {t('notFound.text')}
        </p>
        {langue === 'fr' ? null : <LienVersionFrancaise />}
        <div className="btn-row" style={{ marginTop: 28 }}>
          <Lien className="btn btn--primary" href="/">
            {t('notFound.home')}
          </Lien>
          <Lien className="btn btn--ghost" href="/plan-du-site">
            {t('notFound.sitemap')}
          </Lien>
        </div>
      </div>
    </section>
  );
}
