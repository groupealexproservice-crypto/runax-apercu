import { Lien } from '@/components/i18n/Langue';
import { LienVersionFrancaise } from '@/components/i18n/LienVersionFrancaise';
import { config } from '@/lib/config';
import { intlLocale, langueDuChemin } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';

/** Page 404. `adresse` : celle qui a été demandée, si elle est connue. */
export async function PageIntrouvable({ adresse = '/' }: { adresse?: string }) {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const demandee = langueDuChemin(adresse).langue;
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
        {/* Une adresse « /en/… » sur un site servi en français seulement : dit dans les deux langues. */}
        {config.langues.includes(demandee) ? null : (
          <p style={{ marginTop: 12 }}>
            {t('notFound.englishClosed')}{' '}
            <span lang={intlLocale[demandee]}>{getT(demandee)('notFound.englishClosed')}</span>
          </p>
        )}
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
