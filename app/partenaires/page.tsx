import type { Metadata } from 'next';
import { CarteChallenge } from '@/components/campagnes/CarteChallenge';
import { Lien } from '@/components/i18n/Langue';
import { FormulaireDemande } from '@/components/partenaires/FormulaireDemande';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';
import { apercuDePartage } from '@/lib/seo';
import { catalogueCampagnes } from '@/lib/serveur/campagnes';
import { pagePartenaires } from '@/lib/serveur/partenaires';

/** Page traduite (lib/i18n/pages.ts), ouverte à tous. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesPartenaires[langue].page;
  const alternates = alternatesDe('/partenaires', langue, config.langues);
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

/**
 * Pour une marque qui voudrait soutenir un challenge : les conditions d'abord, puis ce qu'elle reçoit, les challenges
 * ouverts et la demande. Aucun nom de marque n'y vient d'ailleurs que d'un accord signé (docs/partenaires.md).
 */
export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesPartenaires[langue].page;
  const ouverts = (await catalogueCampagnes()).filter((challenge) => challenge.phase !== 'terminee');
  const { marques } = await pagePartenaires();
  return (
    <>
      <PageHero
        title={t.titre}
        lead={t.lead}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: t.metaTitre }]}
      >
        <div className="btn-row">
          <a className="btn btn--primary" href="#demande">
            {t.ecrire}
          </a>
        </div>
      </PageHero>

      <section className="sec sec--tight sec-challenge" aria-labelledby="engagements-titre">
        <div className="wrap pile">
          <h2 id="engagements-titre">{t.engagements.titre}</h2>
          <dl className="engagements">
            {t.engagements.liste.map(({ titre, texte }) => (
              <div key={titre}>
                <dt>{titre}</dt>
                <dd>{remplir(texte, { n: SEUIL_PUBLIC })}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="sec sec--tight sec-challenge" aria-labelledby="recoit-titre">
        <div className="wrap pile">
          <h2 id="recoit-titre">{t.recoit.titre}</h2>
          <ul className="liste-regles">
            {t.recoit.liste.map((texte) => (
              <li key={texte}>{texte}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sec sec--tight sec-challenge" aria-labelledby="ouverts-titre">
        <div className="wrap pile">
          <h2 id="ouverts-titre">{t.challenges.titre}</h2>
          {ouverts.length === 0 ? (
            <p>{t.challenges.vide}</p>
          ) : (
            <ul className="liste-challenges">
              {ouverts.map((challenge) => (
                <li key={challenge.id}>
                  <CarteChallenge challenge={challenge} langue={langue} niveau="h3" />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="sec sec--tight sec-challenge" aria-labelledby="actuels-titre">
        <div className="wrap pile">
          <h2 id="actuels-titre">{t.actuels.titre}</h2>
          {marques.length === 0 ? (
            <p>{t.actuels.vide}</p>
          ) : (
            <ul className="soutiens">
              {marques.map((marque) => {
                const presentation = langue === 'fr' ? marque.presentationFr : marque.presentationEn;
                return (
                  <li key={marque.id}>
                    <h3>{marque.nom}</h3>
                    {presentation === '' ? null : <p>{presentation}</p>}
                    <p>
                      {t.actuels.soutient}{' '}
                      {marque.challenges.map(({ slug, titreFr, titreEn }, rang) => (
                        <span key={slug}>
                          {rang > 0 ? ', ' : ''}
                          <Lien href={`/challenges/${slug}`}>{langue === 'fr' ? titreFr : titreEn}</Lien>
                        </span>
                      ))}
                    </p>
                    {marque.site ? (
                      <p>
                        <a className="link-arrow" href={marque.site} rel="sponsored noopener">
                          {remplir(t.actuels.site, { nom: marque.nom })}
                        </a>
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section className="sec sec--tight sec-challenge demande" id="demande" aria-labelledby="demande-titre">
        <div className="wrap pile">
          <h2 id="demande-titre">{t.demande.titre}</h2>
          <p>{t.demande.lead}</p>
          <FormulaireDemande />
        </div>
      </section>
    </>
  );
}
