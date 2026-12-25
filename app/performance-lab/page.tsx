import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { ExempleDeTemps } from '@/components/lab/GrapheDesTemps';
import { Nature } from '@/components/lab/Nature';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { NATURES_MESURE } from '@/lib/domain/mesures';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesLab } from '@/lib/i18n/textes/lab';
import { apercuDePartage } from '@/lib/seo';
import { usagerCourant } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), ouverte à tous. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const {
    nom,
    public: { description },
  } = textesLab[langue];
  const alternates = alternatesDe('/performance-lab', langue, config.langues);
  return {
    title: nom,
    description,
    alternates,
    openGraph: { ...apercuDePartage(langue), title: nom, description, url: alternates.canonical },
  };
}

/** Ce que fait le Performance Lab, comment chaque nombre est calculé, d'après quelles études, et ce qu'il ne fait pas. */
export default async function Page() {
  const langue = await langueDeLaRequete();
  const { nom, natures, public: t } = textesLab[langue];
  const usager = await usagerCourant();
  return (
    <>
      <PageHero title={nom} lead={t.lead} crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: nom }]}>
        <div className="btn-row">
          <Lien className="btn btn--primary" href={usager ? '/mon-espace/lab' : '/compte/inscription'}>
            {usager ? t.ouvrir : t.compte}
          </Lien>
        </div>
      </PageHero>

      <section className="sec sec--tight" aria-labelledby="natures-titre">
        <div className="wrap pile lab">
          <h2 id="natures-titre">{t.naturesTitre}</h2>
          <dl className="legende-natures legende-natures--grande">
            {NATURES_MESURE.map((nature) => (
              <div key={nature}>
                <dt>
                  <Nature nature={nature} langue={langue} />
                </dt>
                <dd>{natures[nature].texte}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="exemple-titre">
        <div className="wrap pile lab">
          <h2 id="exemple-titre">{t.exempleTitre}</h2>
          <p>{t.exempleTexte}</p>
          <ExempleDeTemps langue={langue} />
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="outils-titre">
        <div className="wrap pile lab">
          <h2 id="outils-titre">{t.outilsTitre}</h2>
          <dl className="definitions-lab">
            {t.outils.map((outil) => (
              <div key={outil.nom}>
                <dt>{outil.nom}</dt>
                <dd>{outil.texte}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="methodes">
        <div className="wrap pile lab">
          <h2 id="methodes">{t.methodesTitre}</h2>
          <p>{t.methodesTexte}</p>
          <dl className="definitions-lab">
            {t.methodes.map((methode) => (
              <div key={methode.nom}>
                <dt>{methode.nom}</dt>
                <dd>
                  <p>{methode.texte}</p>
                  {methode.sources.length > 0 ? (
                    <p className="small">
                      {t.sources}{' '}
                      {methode.sources.map((source, rang) => (
                        <span key={source.adresse}>
                          {rang > 0 ? ', ' : ''}
                          <a href={source.adresse}>{source.nom}</a>
                        </span>
                      ))}
                    </p>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="limites-titre">
        <div className="wrap pile lab">
          <h2 id="limites-titre">{t.limitesTitre}</h2>
          <ul className="liste-verifier">
            {t.limites.map((limite) => (
              <li key={limite}>{limite}</li>
            ))}
          </ul>
          <h2>{t.vieTitre}</h2>
          <p>{t.vieTexte}</p>
        </div>
      </section>
    </>
  );
}
