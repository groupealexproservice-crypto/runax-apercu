import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { FormulaireEvenement } from '@/components/social/Formulaires';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { avisSocial } from '@/lib/domain/social';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesSocial } from '@/lib/i18n/textes/social';
import { evenementsVisibles } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesSocial[await langueDeLaRequete()].evenements.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const usager = await exigerUsager('/communaute/evenements');
  const langue = await langueDeLaRequete();
  const avis = avisSocial((await searchParams).avis, langue);
  const textes = textesSocial[langue];
  const t = textes.evenements;
  const evenements = await evenementsVisibles(usager.id);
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
        <div className="wrap--narrow pile">
          {avis ? <MessageForm etat={{ reussi: true, message: avis }} id="avis-social" /> : null}
          {evenements.length === 0 ? (
            <p className="callout">{t.aucun}</p>
          ) : (
            <ul>
              {evenements.map((evenement) => (
                <li key={evenement.id}>
                  <Lien href={`/communaute/evenements/${evenement.id}`}>{evenement.titre}</Lien> ·{' '}
                  {remplir(t.ligne, { lieu: evenement.lieu, date: formaterDateLongue(evenement.debutLe, langue) })}
                </li>
              ))}
            </ul>
          )}
          <h2>{t.creer}</h2>
          <FormulaireEvenement />
        </div>
      </section>
    </>
  );
}
