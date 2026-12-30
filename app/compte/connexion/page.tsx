import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FormulaireConnexion } from '@/components/compte/FormulaireConnexion';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { suiteSure, versAvecSuite } from '@/lib/domain/comptes';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesPannes } from '@/lib/i18n/textes/pannes';
import { usagerConnecte } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = getT(await langueDeLaRequete());
  return {
    title: t('account.signIn.title'),
    description: t('account.signIn.description'),
    robots: { index: false, follow: false },
  };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Partial<Record<'suite' | 'reinitialise' | 'retabli' | 'deconnexion', string | string[]>>>;
}) {
  const { suite, reinitialise, retabli, deconnexion } = await searchParams;
  const destination = await adresseDansLaLangue(suiteSure(typeof suite === 'string' ? suite : ''));
  if (await usagerConnecte()) redirect(destination);
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return (
    <>
      <PageHero
        kicker={t('account.kicker')}
        title={t('account.signIn.title')}
        lead={t('account.signIn.lead')}
        crumbs={[{ href: '/', label: t('nav.home') }, { label: t('account.signIn.title') }]}
      />
      <section className="sec sec--compte">
        <div className="wrap pile">
          {reinitialise === '1' ? (
            <p className="form-status form-status--ok" role="status">
              {t('account.signIn.passwordSaved')}
            </p>
          ) : null}
          {retabli === '1' ? (
            <p className="form-status form-status--ok" role="status">
              {t('account.signIn.addressRestored')}
            </p>
          ) : null}
          {deconnexion === 'incertaine' ? (
            <p className="callout callout--warn" role="status">
              {textesPannes[langue].deconnexion}
            </p>
          ) : null}
          <FormulaireConnexion suite={destination} />
          <p className="small">
            <Lien href="/compte/mot-de-passe-oublie">{t('account.signIn.forgot')}</Lien>
          </p>
          <p className="small">
            {texteRiche(t('account.signIn.noAccount'), {
              signUp: (texte) => <Lien href={versAvecSuite('/compte/inscription', destination)}>{texte}</Lien>,
            })}
          </p>
        </div>
      </section>
    </>
  );
}
