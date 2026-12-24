import type { Metadata } from 'next';
import { CarteChallenge } from '@/components/campagnes/CarteChallenge';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { PHASES_CAMPAGNE, type PhaseCampagne } from '@/lib/domain/campagnes';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import { catalogueCampagnes } from '@/lib/serveur/campagnes';
import { usagerCourant } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts). L'adresse canonique est celle du catalogue entier, quel que soit le filtre. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesCampagnes[langue].catalogue;
  return {
    title: t.metaTitre,
    description: t.description,
    alternates: alternatesDe('/challenges', langue, config.langues),
  };
}

const FILTRES = ['tous', ...PHASES_CAMPAGNE] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ etat?: string | string[] }> }) {
  const { etat } = await searchParams;
  const filtre: PhaseCampagne | 'tous' = PHASES_CAMPAGNE.find((phase) => phase === etat) ?? 'tous';
  const langue = await langueDeLaRequete();
  const t = textesCampagnes[langue].catalogue;
  const usager = await usagerCourant();
  const challenges = (await catalogueCampagnes()).filter((c) => filtre === 'tous' || c.phase === filtre);

  return (
    <>
      <PageHero
        title={t.titre}
        lead={t.lead}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: t.metaTitre }]}
      />
      <section className="sec">
        <div className="wrap pile">
          <nav className="chips" aria-label={t.filtresNom}>
            {FILTRES.map((choix) => (
              <Lien
                key={choix}
                className={choix === filtre ? 'chip is-on' : 'chip'}
                href={choix === 'tous' ? '/challenges' : `/challenges?etat=${choix}`}
                aria-current={choix === filtre ? 'true' : undefined}
              >
                {t.filtres[choix]}
              </Lien>
            ))}
          </nav>
          {challenges.length === 0 ? (
            <div className="callout">
              <p>
                <strong>{t.vide[filtre]}</strong> {t.videSuite}
              </p>
              <div className="btn-row">
                {usager ? (
                  <Lien className="btn btn--ghost" href="/mon-espace/sorties">
                    {t.videJournal}
                  </Lien>
                ) : (
                  <Lien className="btn btn--ghost" href="/compte/inscription">
                    {t.videCompte}
                  </Lien>
                )}
              </div>
            </div>
          ) : (
            <ul className="liste-challenges">
              {challenges.map((challenge) => (
                <li key={challenge.id}>
                  <CarteChallenge challenge={challenge} langue={langue} />
                </li>
              ))}
            </ul>
          )}
          <p>{texteRiche(t.membres, { lien: (contenu) => <Lien href="/communaute/challenges">{contenu}</Lien> })}</p>
        </div>
      </section>
    </>
  );
}
