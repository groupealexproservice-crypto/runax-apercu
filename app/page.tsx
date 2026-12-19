import type { Metadata } from 'next';
import Image from 'next/image';
import { Lien } from '@/components/i18n/Langue';
import { ObjectifsSemaine } from '@/components/vitrine/ObjectifsSemaine';
import { DonneesStructurees } from '@/components/seo/DonneesStructurees';
import { config } from '@/lib/config';
import { siteEtOrganisationJsonLd } from '@/lib/donnees-structurees';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesAccueil } from '@/lib/i18n/textes/accueil';

export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  return { alternates: alternatesDe('/', langue, config.langues) };
}

export default async function Accueil() {
  const langue = await langueDeLaRequete();
  const t = textesAccueil[langue];
  const anglais = langue === 'en';

  return (
    <>
      <DonneesStructurees donnees={siteEtOrganisationJsonLd(config.siteUrl, langue)} />
      <section className="home-hero">
        <div className="wrap home-hero__grille">
          <div>
            <p className="kicker">{t.kicker}</p>
            <h1>
              Train smarter. <br />
              Run stronger. <br />
              Go further.
            </h1>
            <p className="lead">
              {anglais
                ? 'Personalized human running coaching. 35 CAD/month + taxes.'
                : 'Coaching course à pied personnalisé et humain. 35 $ CA/mois (+ taxes).'}
            </p>
            <div className="btn-row">
              <Lien className="btn btn--primary" href="/abonnement">
                {anglais ? 'Start · 35 CAD/month + taxes' : 'Commencer · 35 $ CA/mois + taxes'}
              </Lien>
              <Lien className="btn btn--ghost" href="/compte/connexion">
                {anglais ? 'Sign in' : 'Connexion'}
              </Lien>
            </div>
            <ObjectifsSemaine langue={anglais ? 'en' : 'fr'} />
          </div>
          <div className="hero-visuel">
            <Image
              src="/images/coureur-hero.jpg"
              alt={anglais ? 'Runner in daylight' : 'Coureuse en plein jour'}
              width={1280}
              height={960}
              priority
              sizes="(max-width: 860px) 100vw, 42vw"
            />
            <div className="telephone" aria-label={anglais ? 'Sample session' : 'Séance, exemple'}>
              <div className="telephone__barre" aria-hidden="true" />
              <p className="kicker">{anglais ? 'Sample' : 'Exemple'}</p>
              <h2>{anglais ? 'Workout' : 'Entraînement'}</h2>
              <ol className="blocs-seance">
                <li className="bloc bloc--echauffement">{anglais ? 'Warm-up' : 'Échauffement'}</li>
                <li className="bloc bloc--corps">{anglais ? 'Main set' : 'Corps'}</li>
                <li className="bloc bloc--recup">{anglais ? 'Cool-down' : 'Récupération'}</li>
              </ol>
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
          <p className="kicker">{anglais ? 'Athlete and coach' : 'Athlète et coach'}</p>
          <h2 id="coach-titre" className="h1-page">
            Alexandre Ben Amor
          </h2>
          <p className="lead">{t.coach.texte}</p>
          <p>
            <Lien className="link-arrow" href="/athlete-et-coach">
              {t.coach.lien}
            </Lien>
          </p>
          <p>
            <Lien className="btn btn--primary" href="/abonnement">
              {anglais ? 'Start · 35 CAD/month + taxes' : 'Commencer · 35 $ CA/mois + taxes'}
            </Lien>
          </p>
        </div>
      </section>
    </>
  );
}
