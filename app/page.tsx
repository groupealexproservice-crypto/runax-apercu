import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Lien } from '@/components/i18n/Langue';
import { DonneesStructurees } from '@/components/seo/DonneesStructurees';
import { SemaineExemple } from '@/components/vitrine/SemaineExemple';
import { config } from '@/lib/config';
import { paiementPret } from '@/lib/domain/paiement';
import { siteEtOrganisationJsonLd } from '@/lib/donnees-structurees';
import { phrasesDeLaSignature, positionnementDe } from '@/lib/ecosysteme/marque';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesAccueil } from '@/lib/i18n/textes/accueil';

/** Page traduite (lib/i18n/pages.ts) : adresse canonique dans sa langue, et liens hreflang si l'anglais est publié. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  return { alternates: alternatesDe('/', langue, config.langues) };
}

const PARTIES = ['bloc--echauffement', 'bloc--corps', 'bloc--recup'] as const;

/** Un mot composé reste sur sa ligne : sans cela, le navigateur coupe « Entraîne-toi » après le trait d'union. */
function motsEntiers(phrase: string): ReactNode[] {
  return phrase.split(/(\S+-\S+)/).map((partie, rang) =>
    rang % 2 === 1 ? (
      <span key={rang} className="insecable">
        {partie}
      </span>
    ) : (
      partie
    ),
  );
}

export default async function Accueil() {
  const langue = await langueDeLaRequete();
  const t = textesAccueil[langue];
  const paiementOuvert = paiementPret(process.env);
  return (
    <>
      <DonneesStructurees donnees={siteEtOrganisationJsonLd(config.siteUrl, langue, paiementOuvert)} />
      <section className="home-hero">
        <div className="wrap home-hero__grille">
          <div>
            <p className="kicker">{positionnementDe(langue)}</p>
            <h1>
              {phrasesDeLaSignature(langue).map((phrase) => (
                <span key={phrase}>{motsEntiers(phrase)} </span>
              ))}
            </h1>
            <p className="lead">{t.lead}</p>
            <p className="home-hero__prix">
              <strong>{t.prix}</strong> {paiementOuvert ? null : t.paiementCoupe}
            </p>
            <div className="btn-row">
              <Lien className="btn btn--primary" href="/abonnement">
                {t.voirCoaching}
              </Lien>
              <Lien className="btn btn--ghost" href="/apprendre">
                {t.commencer}
              </Lien>
            </div>
          </div>
          <div className="telephone" role="group" aria-label={t.seance.description}>
            <div className="telephone__barre" aria-hidden="true" />
            <p className="kicker">{t.seance.exemple}</p>
            <p className="telephone__titre">{t.seance.titre}</p>
            <ol className="blocs-seance">
              {t.seance.parties.map((partie, rang) => (
                <li key={partie} className={`bloc ${PARTIES[rang]}`}>
                  {partie}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="semaine-titre">
        <div className="wrap pile">
          <p className="kicker">{t.semaine.kicker}</p>
          <h2 id="semaine-titre" className="h1-page">
            {t.semaine.titre}
          </h2>
          <p className="lead">{t.semaine.lead}</p>
          <SemaineExemple textes={t.semaine} />
        </div>
      </section>

      <section className="sec" aria-labelledby="etat-titre">
        <div className="wrap">
          <p className="kicker">{t.etat.kicker}</p>
          <h2 id="etat-titre" className="h1-page" style={{ marginTop: 16 }}>
            {t.etat.titre}
          </h2>
          <div className="statut-liste" style={{ marginTop: 'var(--sp-6)' }}>
            <div>
              <h2>{t.etat.disponible}</h2>
              <ul>
                {t.etat.disponibles.map((texte) => (
                  <li key={texte}>{texte}</li>
                ))}
              </ul>
            </div>
            <div>
              <h2>{t.etat.preparation}</h2>
              <ul>
                {t.etat.enPreparation.map((texte) => (
                  <li key={texte}>{texte}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="rubriques-titre">
        <div className="wrap">
          <h2 id="rubriques-titre" className="h1-page">
            {t.rubriques.titre}
          </h2>
          <ul className="grid grid--4" style={{ listStyle: 'none', padding: 0, margin: '32px 0 0' }}>
            {t.rubriques.cartes.map((carte) => (
              <li key={carte.href}>
                <article className="card" style={{ height: '100%' }}>
                  <h3>
                    <Lien href={carte.href}>{carte.titre}</Lien>
                  </h3>
                  <p>{carte.texte}</p>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="coach-titre">
        <div className="wrap--narrow">
          <h2 id="coach-titre" className="h1-page">
            {t.coach.titre}
          </h2>
          <p className="lead" style={{ marginTop: 16 }}>
            {t.coach.texte}
          </p>
          <p style={{ marginTop: 20 }}>
            <Lien className="link-arrow" href="/athlete-et-coach">
              {t.coach.lien}
            </Lien>
          </p>
        </div>
      </section>
    </>
  );
}
