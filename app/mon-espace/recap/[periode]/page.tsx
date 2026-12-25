import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Lien } from '@/components/i18n/Langue';
import { nomDePeriode, titreDePeriode } from '@/components/recap/libelles';
import { PageDuRecap, pagesDuRecap } from '@/components/recap/PagesDuRecap';
import { PageHero } from '@/components/ui/PageHero';
import { periodeDe } from '@/lib/domain/recap';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesRecap } from '@/lib/i18n/textes/recap';
import { lireRecap } from '@/lib/serveur/recap';
import { exigerUsager } from '@/lib/serveur/vue';

type Parametres = Promise<{ periode: string }>;

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata({ params }: { params: Parametres }): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const periode = periodeDe((await params).periode);
  const t = textesRecap[langue];
  return {
    title: periode ? `${t.kicker}, ${nomDePeriode(periode, langue)}` : t.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Parametres;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { periode: cle } = await params;
  const racine = `/mon-espace/recap/${encodeURIComponent(cle)}`;
  const usager = await exigerUsager(racine);
  const langue = await langueDeLaRequete();
  const lu = await lireRecap(usager.id, cle);
  if (!lu) notFound();
  const { recap } = lu;
  const t = textesRecap[langue];
  const vide = recap.totaux.sorties === 0;
  const pages = pagesDuRecap(lu);
  // Une adresse écrite à la main, ou une page des repères disparue avec une correction, ramène à la première.
  const demandee = Number((await searchParams).page ?? 1);
  const rang = Number.isInteger(demandee) && demandee >= 1 && demandee <= pages.length ? demandee : 1;
  const page = pages[rang - 1] ?? 'total';

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={titreDePeriode(recap.periode, langue)}
        lead={
          recap.enCours
            ? `${remplir(t.jusquAu, { date: formaterDateLongue(recap.jusquAu, langue) })} ${t.suitLeJournal}`
            : t.suitLeJournal
        }
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/recap', label: t.metaTitre },
          { label: titreDePeriode(recap.periode, langue) },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          {vide ? (
            <>
              <p>{remplir(t.vide, { periode: nomDePeriode(recap.periode, langue) })}</p>
              <div className="btn-row">
                <Lien className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                  {t.index.ajouter}
                </Lien>
                <Lien className="btn btn--ghost" href="/outils/import">
                  {t.index.importer}
                </Lien>
              </div>
            </>
          ) : (
            <div className="recap">
              <PageDuRecap page={page} lu={lu} pseudo={usager.pseudo} langue={langue} />
              <nav className="recap__nav" aria-label={t.navigation.nom}>
                {rang > 1 ? (
                  <Lien className="btn btn--ghost" href={rang === 2 ? racine : `${racine}?page=${rang - 1}`}>
                    {t.navigation.precedente}
                  </Lien>
                ) : null}
                <p>{remplir(t.navigation.rang, { n: rang, total: pages.length })}</p>
                {rang < pages.length ? (
                  <Lien className="btn btn--primary" href={`${racine}?page=${rang + 1}`}>
                    {t.navigation.suivante}
                  </Lien>
                ) : null}
              </nav>
            </div>
          )}
          <p>
            <Lien className="link-arrow" href="/mon-espace/recap">
              {t.tous}
            </Lien>
          </p>
        </div>
      </section>
    </>
  );
}
