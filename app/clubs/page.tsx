import type { Metadata } from 'next';
import { CarteClub } from '@/components/clubs/CarteClub';
import { FormulaireClub } from '@/components/clubs/FormulairesClub';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { avisSocial } from '@/lib/domain/social';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import { apercuDePartage } from '@/lib/seo';
import { catalogueClubs, type CarteClub as Club } from '@/lib/serveur/clubs';
import { usagerCourant } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), ouverte à tous : un visiteur n'y lit que les clubs publics. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesClubs[langue].catalogue;
  const alternates = alternatesDe('/clubs', langue, config.langues);
  return {
    title: t.metaTitre,
    description: t.description,
    alternates,
    openGraph: {
      ...apercuDePartage(langue),
      title: t.metaTitre,
      description: t.description,
      url: alternates.canonical,
    },
  };
}

function Liste({ clubs, langue }: { clubs: readonly Club[]; langue: Locale }) {
  return (
    <ul className="grid grid--3 liste-clubs">
      {clubs.map((club) => (
        <li key={club.slug}>
          <CarteClub club={club} langue={langue} />
        </li>
      ))}
    </ul>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const langue = await langueDeLaRequete();
  const avis = avisSocial((await searchParams).avis, langue);
  const textes = textesClubs[langue];
  const t = textes.catalogue;
  const usager = await usagerCourant();
  const clubs = await catalogueClubs(usager?.id ?? null);
  const miens = clubs.filter((club) => club.role !== null);
  const autres = clubs.filter((club) => club.role === null);
  return (
    <>
      <PageHero
        kicker={textes.communaute}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/communaute', label: textes.communaute },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          {avis ? <MessageForm etat={{ reussi: true, message: avis }} id="avis-social" /> : null}
          {miens.length > 0 ? (
            <section aria-labelledby="mes-clubs">
              <h2 id="mes-clubs">{t.miens}</h2>
              <Liste clubs={miens} langue={langue} />
            </section>
          ) : null}
          <section aria-labelledby="autres-clubs">
            <h2 id="autres-clubs">{usager ? t.autres : t.ouverts}</h2>
            {autres.length > 0 ? <Liste clubs={autres} langue={langue} /> : <p>{usager ? t.aucun : t.aucunPublic}</p>}
            {usager ? null : (
              <p>
                {texteRiche(t.visiteur, {
                  lien: (contenu) => <Lien href="/compte/connexion?suite=%2Fclubs">{contenu}</Lien>,
                })}
              </p>
            )}
          </section>
          <section aria-labelledby="creer-club" className="creer-club">
            <h2 id="creer-club">{t.creer}</h2>
            {!usager ? (
              <>
                <p>{t.creerVisiteur}</p>
                <div className="btn-row">
                  <Lien className="btn btn--primary" href="/compte/inscription?suite=%2Fclubs">
                    {t.creerCompte}
                  </Lien>
                </div>
              </>
            ) : usager.adresseConfirmee ? (
              <FormulaireClub />
            ) : (
              <p className="callout callout--warn" role="note">
                {texteRiche(t.confirmer, { lien: (contenu) => <Lien href="/mon-espace/securite">{contenu}</Lien> })}
              </p>
            )}
          </section>
        </div>
      </section>
    </>
  );
}
