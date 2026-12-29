import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FormulaireInscription } from '@/components/compte/FormulaireInscription';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { suiteSure, versAvecSuite } from '@/lib/domain/comptes';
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

/** `suite` : page interne d'où vient la personne (un challenge à rejoindre), rouverte une fois le compte créé. */
export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string | string[] }> }) {
  const { suite } = await searchParams;
  const destination = suiteSure(typeof suite === 'string' ? suite : '');
  if (await usagerConnecte()) redirect(await adresseDansLaLangue(destination));
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return (
    <>
      <PageHero
        kicker={t('account.kicker')}
        title={t('account.signUp.title')}
        lead={t('account.signUp.lead')}
        crumbs={[{ href: '/', label: t('nav.home') }, { label: t('account.signUp.crumb') }]}
      />
      <section className="sec sec--compte">
        <div className="wrap pile">
          <FormulaireInscription pays={paysProposes(langue)} suite={destination} />
          <p className="small">
            {texteRiche(t('account.signUp.alreadyMember'), {
              signIn: (texte) => <Lien href={versAvecSuite('/compte/connexion', destination)}>{texte}</Lien>,
            })}
          </p>
          <p className="fine">
            {texteRiche(t('account.signUp.privacy'), {
              privacy: (texte) => <Lien href="/legal/confidentialite">{texte}</Lien>,
            })}
          </p>
          <aside className="panel" aria-labelledby="bon-a-savoir">
            <h2 id="bon-a-savoir">{t('account.signUp.know.title')}</h2>
            <ul>
              <li>{t('account.signUp.know.free')}</li>
              <li>{t('account.signUp.know.email')}</li>
              <li>{t('account.signUp.know.leave')}</li>
            </ul>
          </aside>
        </div>
      </section>
    </>
  );
}
