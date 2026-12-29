import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FormulairePolitique } from '@/components/compte/FormulairePolitique';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { seDeconnecter } from '@/lib/actions/compte';
import { changementsDepuis, POLITIQUE_VERSION, suiteSure } from '@/lib/domain/comptes';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { LIEN_EXPORT_LISIBLE, textesExportLisible } from '@/lib/i18n/textes/export-lisible';
import { politiqueAcceptee } from '@/lib/serveur/comptes';
import { usagerConnecte } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = getT(await langueDeLaRequete());
  return {
    title: t('account.policy.metaTitle'),
    description: t('account.policy.description'),
    robots: { index: false, follow: false },
  };
}

/**
 * Nouvel accord demandé à un compte qui avait accepté une version antérieure de la politique (docs/decisions.md,
 * « Nouvel accord à la politique »). Sans cet accord, les pages de Mon espace et les fonctions des membres restent
 * fermées ; l'export, le retrait d'un accord, la suppression du compte et la déconnexion restent possibles.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string | string[] }> }) {
  const { suite } = await searchParams;
  const destination = suiteSure(typeof suite === 'string' ? suite : '');
  const usager = await usagerConnecte();
  if (!usager) redirect(await adresseDansLaLangue(`/compte/connexion?suite=${encodeURIComponent(destination)}`));
  if (usager.politiqueAJour) redirect(await adresseDansLaLangue(destination));
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  // La version est la date de son texte (AAAA-MM-JJ), écrite dans la langue de la page.
  const dateVersion = formaterDateLongue(POLITIQUE_VERSION, langue);
  const changements = changementsDepuis(await politiqueAcceptee(usager.id), langue);
  return (
    <>
      <PageHero
        kicker={t('account.kicker')}
        title={t('account.policy.title')}
        lead={t('account.policy.lead', { date: dateVersion })}
        crumbs={[{ href: '/', label: t('nav.home') }, { label: t('account.policy.crumb') }]}
      />
      <section className="sec sec--compte">
        <div className="wrap pile">
          <section aria-labelledby="changements-titre">
            <h2 id="changements-titre">{t('account.policy.changes')}</h2>
            <ul className="liste-regles">
              {changements.map((changement) => (
                <li key={changement}>{changement}</li>
              ))}
            </ul>
            <p>
              <Lien href="/legal/confidentialite">{t('account.policy.readFull')}</Lien>
            </p>
          </section>

          <section aria-labelledby="accord-titre">
            <h2 id="accord-titre">{t('account.policy.agreement')}</h2>
            <FormulairePolitique version={POLITIQUE_VERSION} dateVersion={dateVersion} suite={destination} />
          </section>

          <section aria-labelledby="refus-titre">
            <h2 id="refus-titre">{t('account.policy.ifRefused')}</h2>
            <p>{t('account.policy.refusedText')}</p>
            <ul>
              <li>
                {texteRiche(t('account.policy.export'), {
                  export: (texte) => (
                    <a href="/mon-espace/export" download>
                      {texte}
                    </a>
                  ),
                })}{' '}
                <a href={`${LIEN_EXPORT_LISIBLE}?lang=${langue}`} download>
                  {textesExportLisible[langue].telecharger}
                </a>
              </li>
              <li>
                {texteRiche(t('account.policy.withdraw'), {
                  privacy: (texte) => <Lien href="/mon-espace/confidentialite">{texte}</Lien>,
                })}
              </li>
              <li>{t('account.policy.signOut')}</li>
            </ul>
            <form action={seDeconnecter}>
              <div className="btn-row">
                <button type="submit" className="btn btn--ghost">
                  {t('account.policy.signOutButton')}
                </button>
              </div>
            </form>
          </section>
        </div>
      </section>
    </>
  );
}
