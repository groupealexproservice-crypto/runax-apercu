import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { FormulaireChallenge } from '@/components/social/Formulaires';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { avisSocial } from '@/lib/domain/social';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesSocial } from '@/lib/i18n/textes/social';
import { challengesVisibles, clubsVisibles } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesSocial[await langueDeLaRequete()].challenges.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const usager = await exigerUsager('/communaute/challenges');
  const langue = await langueDeLaRequete();
  const avis = avisSocial((await searchParams).avis, langue);
  const textes = textesSocial[langue];
  const t = textes.challenges;
  const [challenges, clubs] = await Promise.all([challengesVisibles(usager.id), clubsVisibles(usager.id)]);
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
          <p>{texteRiche(t.collectifs, { lien: (contenu) => <Lien href="/challenges">{contenu}</Lien> })}</p>
          {challenges.length === 0 ? (
            <p className="callout">{t.aucun}</p>
          ) : (
            <ul>
              {challenges.map((challenge) => (
                <li key={challenge.id}>
                  <Lien href={`/communaute/challenges/${challenge.id}`}>{challenge.titre}</Lien> ·{' '}
                  {remplir(t.periode, {
                    debut: formaterDateLongue(challenge.debut, langue),
                    fin: formaterDateLongue(challenge.fin, langue),
                  })}
                </li>
              ))}
            </ul>
          )}
          <h2>{t.creer}</h2>
          <FormulaireChallenge clubs={clubs.map((club) => ({ id: club.id, nom: club.nom }))} />
        </div>
      </section>
    </>
  );
}
