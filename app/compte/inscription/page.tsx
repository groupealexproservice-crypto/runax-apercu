import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FormulaireInscription } from '@/components/compte/FormulaireInscription';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { paysProposes } from '@/lib/serveur/ages';
import { usagerConnecte } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = getT(await langueDeLaRequete());
  return {
    title: t('account.signUp.metaTitle'),
    description: t('account.signUp.description'),
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  if (await usagerConnecte()) redirect(await adresseDansLaLangue('/mon-espace'));
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return (
    <>
      <PageHero
        kicker={t('account.kicker')}
        title={t('account.signUp.title')}
        lead={t('account.signUp.lead')}
        crumbs={[
          { href: '/', label: t('nav.home') },
          { href: '/communaute', label: t('nav.community') },
          { label: t('account.signUp.crumb') },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <FormulaireInscription pays={paysProposes(langue)} />
          <p className="small">
            {texteRiche(t('account.signUp.alreadyMember'), {
              signIn: (texte) => <Lien href="/compte/connexion">{texte}</Lien>,
            })}
          </p>
          <p className="fine">
            {texteRiche(t('account.signUp.privacy'), {
              privacy: (texte) => <Lien href="/legal/confidentialite">{texte}</Lien>,
            })}
          </p>
        </div>
      </section>
    </>
  );
}
