import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Lien } from '@/components/i18n/Langue';
import { DonneesStructurees } from '@/components/seo/DonneesStructurees';
import { CinqEspaces, EcranAujourdhui } from '@/components/vitrine/CinqEspaces';
import { SemaineExemple } from '@/components/vitrine/SemaineExemple';
import { config } from '@/lib/config';
import { paiementPret } from '@/lib/domain/paiement';
import { dateDuJour } from '@/lib/domain/validation';
import { siteEtOrganisationJsonLd } from '@/lib/donnees-structurees';
import { phrasesDeLaSignature, positionnementDe } from '@/lib/ecosysteme/marque';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesAccueil } from '@/lib/i18n/textes/accueil';
import { apercuPublicRecette } from '@/lib/serveur/recette-publique';
import { usagerConnecte } from '@/lib/serveur/vue';
import { semaineDExemple } from '@/lib/vitrine/exemple';

/** Page traduite (lib/i18n/pages.ts) : adresse canonique dans sa langue, et liens hreflang si l'anglais est publié. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  return { description: textesAccueil[langue].description, alternates: alternatesDe('/', langue, config.langues) };
}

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

/**
 * L'accueil dit ce qu'est la plateforme, montre les cinq espaces d'un compte, puis ce qui est ouvert et ce qui ne l'est pas.
 * Une seule action principale : créer son compte, ou rouvrir son espace si on en a un.
 */
export default async function Accueil() {
  const langue = await langueDeLaRequete();
  const t = textesAccueil[langue];
  const paiementOuvert = paiementPret(process.env);
  const exemple = semaineDExemple(langue, dateDuJour(new Date()));
  const { paiement, anglais, ...fermes } = t.etat.fermes;
  const publicApercu = await apercuPublicRecette();
  const actionPrincipale = publicApercu ? (
    <Lien className="btn btn--primary" href="/espaces">
      {t.espaces.huitEspaces}
    </Lien>
  ) : (await usagerConnecte()) ? (
    <Lien className="btn btn--primary" href="/mon-espace">
      {t.ouvrirEspace}
    </Lien>
  ) : (
    <Lien className="btn btn--primary" href="/compte/inscription">
      {t.creerCompte}
    </Lien>
  );
  return (
    <div className="accueil-bureau">
      <DonneesStructurees donnees={siteEtOrganisationJsonLd(config.siteUrlPresentation, langue, paiementOuvert)} />
      <section className="home-hero">
        <div className="wrap home-hero__grille">
          <div className="home-hero__texte">
            <p className="kicker">{positionnementDe(langue)}</p>
            <h1>
              {phrasesDeLaSignature(langue).map((phrase) => (
                <span key={phrase}>{motsEntiers(phrase)} </span>
              ))}
            </h1>
            <p className="lead">{t.lead}</p>
            <div className="btn-row">
              {actionPrincipale}
              {publicApercu ? null : (
                <Lien className="btn btn--ghost" href="/apprendre">
                  {t.sansCompte}
                </Lien>
              )}
            </div>
            <p className="home-hero__prix">
              <strong>{t.prix}</strong> {paiementOuvert ? null : t.paiementCoupe}
            </p>
          </div>
          <EcranAujourdhui langue={langue} exemple={exemple} />
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="espaces-titre">
        <div className="wrap pile">
          <h2 id="espaces-titre" className="h1-page">
            {t.espaces.titre}
          </h2>
          <p className="lead">{t.espaces.lead}</p>
          <CinqEspaces langue={langue} exemple={exemple} />
          <div className="btn-row home-suite">
            {actionPrincipale}
            <Lien className="link-arrow" href="/espaces">
              {t.espaces.huitEspaces}
            </Lien>
          </div>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="etat-titre">
        <div className="wrap pile">
          <h2 id="etat-titre" className="h1-page">
            {t.etat.titre}
          </h2>
          <div className="statut-liste">
            <div>
              <h3>{t.etat.ouvert}</h3>
              <ul>
                {t.etat.ouverts.map((texte) => (
                  <li key={texte}>{texte}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>{t.etat.ferme}</h3>
              <ul>
                {paiementOuvert ? null : <li>{paiement}</li>}
                {Object.values(fermes).map((texte) => (
                  <li key={texte}>{texte}</li>
                ))}
                {config.langues.includes('en') ? null : <li>{anglais}</li>}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="rubriques-titre">
        <div className="wrap pile">
          <h2 id="rubriques-titre" className="h1-page">
            {t.rubriques.titre}
          </h2>
          <ul className="grid grid--4 home-rubriques">
            {t.rubriques.cartes.map((carte) => (
              <li key={carte.href}>
                <article className="card">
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

      <section className="sec sec--tight" aria-labelledby="semaine-titre">
        <div className="wrap pile">
          <h2 id="semaine-titre" className="h1-page">
            {t.semaine.titre}
          </h2>
          <p className="lead">{t.semaine.lead}</p>
          <SemaineExemple textes={t.semaine} />
        </div>
      </section>

      <div className="sec sec--tight">
        <div className="wrap grid grid--2">
          <section className="panel pile" aria-labelledby="coaching-titre">
            <h2 id="coaching-titre">{t.coaching.titre}</h2>
            <p>{t.coaching.texte}</p>
            <p>
              <strong>{t.prix}</strong> {paiementOuvert ? null : t.paiementCoupe}
            </p>
            <p>
              <Lien className="link-arrow" href="/abonnement">
                {t.coaching.lien}
              </Lien>
            </p>
          </section>
          <section className="panel pile" aria-labelledby="coach-titre">
            <h2 id="coach-titre">{t.coach.titre}</h2>
            <p>{t.coach.texte}</p>
            <p>
              <Lien className="link-arrow" href="/athlete-et-coach">
                {t.coach.lien}
              </Lien>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
