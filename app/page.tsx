import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { PosterPiste } from '@/components/scene/PosterPiste';
import { ScenePiste } from '@/components/scene/ScenePiste';
import { DonneesStructurees } from '@/components/seo/DonneesStructurees';
import { config } from '@/lib/config';
import { siteEtOrganisationJsonLd } from '@/lib/donnees-structurees';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ESPACES } from '@/lib/ecosysteme/espaces';
import { textesAccueil } from '@/lib/i18n/textes/accueil';

/** Page traduite (lib/i18n/pages.ts) : adresse canonique dans sa langue, et liens hreflang si l'anglais est publié. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  return { alternates: alternatesDe('/', langue, config.langues) };
}

export default async function Accueil() {
  const langue = await langueDeLaRequete();
  const t = textesAccueil[langue];
  return (
    <>
      <DonneesStructurees donnees={siteEtOrganisationJsonLd(config.siteUrl, langue)} />
      <section className="home-hero">
        <PosterPiste />
        <ScenePiste lire={langue === 'en' ? 'Play' : 'Lire'} pause="Pause" />
        <div className="home-hero__voile" aria-hidden="true" />
        <div className="wrap">
          <p className="kicker">{t.kicker}</p>
          <h1>{t.titre}</h1>
          <p className="lead">{t.lead}</p>
          <div className="btn-row">
            <Lien className="btn btn--primary" href="/abonnement">
              {t.commencer}
            </Lien>
            <Lien className="btn btn--ghost" href="/athlete-et-coach">
              {t.essayer}
            </Lien>
            <Lien className="btn btn--ghost" href="/espaces">
              {t.espaces}
            </Lien>
          </div>
        </div>
      </section>

      <section className="sec" aria-labelledby="approche-titre">
        <div className="wrap">
          <h2 id="approche-titre" className="h1-page">
            {t.approche.titre}
          </h2>
          <p className="lead">{t.approche.texte}</p>
          <h2 className="h1-page" style={{ marginTop: 'var(--sp-7)', fontSize: 'var(--display-sm)' }}>
            {t.approche.offreTitre}
          </h2>
          <ul>
            {t.approche.offre.map((ligne) => (
              <li key={ligne}>{ligne}</li>
            ))}
          </ul>
          <p>
            <Lien className="btn btn--primary" href="/abonnement">
              {t.approche.rejoindre}
            </Lien>
          </p>
          <h2 className="h1-page" style={{ marginTop: 'var(--sp-7)', fontSize: 'var(--display-sm)' }}>
            {t.coach.titre}
          </h2>
          <p>{t.approche.athlete}</p>
          <ul className="liste-modules">
            {t.approche.piliers.map((pilier) => (
              <li key={pilier.titre} className="carte-verre">
                <h3>{pilier.titre}</h3>
                <p>{pilier.texte}</p>
              </li>
            ))}
          </ul>
          <h2 className="h1-page" style={{ marginTop: 'var(--sp-7)' }}>
            {t.approche.cloture}
          </h2>
          <p>{t.approche.prix}</p>
          <p>
            <Lien className="btn btn--primary" href="/abonnement">
              {t.approche.demarrer}
            </Lien>
          </p>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="espaces-titre">
        <div className="wrap">
          <p className="kicker">{langue === 'en' ? 'Eight spaces, one account' : 'Huit espaces, un seul compte'}</p>
          <h2 id="espaces-titre" className="h1-page" style={{ marginTop: 16 }}>
            {langue === 'en' ? 'The running ecosystem' : 'L’écosystème de la course'}
          </h2>
          <ul className="bande-espaces">
            {ESPACES.map((espace) => (
              <li key={espace.id}>
                <article className="card">
                  <p className="card__meta">{espace.phase.toUpperCase()}</p>
                  <h3>
                    <Lien href={espace.href}>{espace.titre[langue]}</Lien>
                  </h3>
                  <p>{espace.resume[langue]}</p>
                </article>
              </li>
            ))}
          </ul>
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
