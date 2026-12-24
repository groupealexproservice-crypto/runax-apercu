import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { FormulaireClub } from '@/components/social/Formulaires';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { avisSocial } from '@/lib/domain/social';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesSocial } from '@/lib/i18n/textes/social';
import { clubsVisibles } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesSocial[await langueDeLaRequete()].clubs.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const usager = await exigerUsager('/communaute/clubs');
  const langue = await langueDeLaRequete();
  const avis = avisSocial((await searchParams).avis, langue);
  const textes = textesSocial[langue];
  const t = textes.clubs;
  const clubs = await clubsVisibles(usager.id);
  return (
    <>
      <PageHero
        kicker={textes.communaute}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/communaute', label: textes.communaute },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {avis ? <MessageForm etat={{ reussi: true, message: avis }} id="avis-social" /> : null}
          {clubs.length === 0 ? (
            <p className="callout">{t.aucun}</p>
          ) : (
            <ul className="liste-sorties">
              {clubs.map((club) => (
                <li key={club.id}>
                  <Lien href={`/communaute/clubs/${club.id}`}>{club.nom}</Lien>
                </li>
              ))}
            </ul>
          )}
          <h2>{t.creer}</h2>
          <FormulaireClub />
        </div>
      </section>
    </>
  );
}
