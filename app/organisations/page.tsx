import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';

/** Page traduite (lib/i18n/pages.ts), hors indexation tant que l'espace n'est pas ouvert. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesOrganisations[langue].page;
  return {
    title: t.metaTitre,
    description: t.description,
    alternates: alternatesDe('/organisations', langue, config.langues),
    robots: { index: false, follow: true },
  };
}

/** L'espace n'est pas ouvert : la page le dit d'abord, puis mène à ce qui sert déjà. Ni formulaire, ni inscription. */
export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesOrganisations[langue].page;
  const liste = (points: readonly string[]) => (
    <ul className="liste-regles">
      {points.map((point) => (
        <li key={point}>{point}</li>
      ))}
    </ul>
  );
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.metaTitre}
        lead={t.lead}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: t.metaTitre }]}
      />
      <section className="sec sec--tight">
        <div className="wrap wrap--narrow pile">
          <h2>{t.jamais.titre}</h2>
          <p>{t.jamais.texte}</p>
          <p>{t.jamais.connait}</p>
          <h2>{t.prevu.titre}</h2>
          {liste(t.prevu.points)}
          <h2>{t.avant.titre}</h2>
          {liste(t.avant.points)}
          <h2>{t.maintenant.titre}</h2>
          <ul className="liste-regles">
            {t.maintenant.liens.map(({ href, libelle, texte }) => (
              <li key={href}>
                <Lien href={href}>{libelle}</Lien>. {texte}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
