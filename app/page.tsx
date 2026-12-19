import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { BandeauSemaine } from '@/components/espace/BandeauSemaine';
import { ObjectifsSemaine } from '@/components/vitrine/ObjectifsSemaine';
import { DonneesStructurees } from '@/components/seo/DonneesStructurees';
import { config } from '@/lib/config';
import { genererPlan, type SemainePlan } from '@/lib/domain/plan';
import { dateDuJour } from '@/lib/domain/validation';
import { siteEtOrganisationJsonLd } from '@/lib/donnees-structurees';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesAccueil } from '@/lib/i18n/textes/accueil';

export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  return { alternates: alternatesDe('/', langue, config.langues) };
}

const DUREE_EXEMPLE = { '5km': 150, '10km': 180, semi: 240, marathon: 300 } as const;

function semaineExemple(objectif: '5km' | '10km' | 'semi' | 'marathon'): SemainePlan {
  return genererPlan({
    discipline: 'route',
    objectif,
    niveau: 'intermediaire',
    semaines: 8,
    joursDisponibles: [1, 2, 3, 5, 6],
    sortieLongueJour: 6,
    dureeDepartMin: DUREE_EXEMPLE[objectif],
  }).semaines[0] as SemainePlan;
}

export default async function Accueil() {
  const langue = await langueDeLaRequete();
  const t = textesAccueil[langue];
  const anglais = langue === 'en';
  const semaines = {
    '5km': semaineExemple('5km'),
    '10km': semaineExemple('10km'),
    semi: semaineExemple('semi'),
    marathon: semaineExemple('marathon'),
  };
  const aujourdhui = dateDuJour(new Date());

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
            <p className="lead">{t.lead}</p>
            <div className="btn-row">
              <Lien className="btn btn--primary" href="/abonnement">
                {t.commencer}
              </Lien>
              <Lien className="btn btn--ghost" href="/compte/connexion">
                {anglais ? 'Sign in' : 'Connexion'}
              </Lien>
            </div>
          </div>
          <div className="telephone" aria-label={anglais ? 'Sample Today screen' : 'Écran Aujourd’hui, exemple'}>
            <div className="telephone__barre" aria-hidden="true" />
            <p className="kicker">{anglais ? 'Sample' : 'Exemple'}</p>
            <h2>{anglais ? 'Today' : 'Aujourd’hui'}</h2>
            <BandeauSemaine aujourdhui={aujourdhui} datesCourues={[]} />
            <article className="seance-jour" style={{ marginTop: 14 }}>
              <p className="card__meta">{anglais ? 'Sample session' : 'Séance d’exemple'}</p>
              <h3>{anglais ? 'Threshold' : 'Seuil'}</h3>
              <p className="small">
                {anglais
                  ? 'Warm-up, main set, cool-down. A coach replaces this sample.'
                  : 'Échauffement, corps, retour au calme. Le coach remplace cet exemple.'}
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="sec" aria-labelledby="objectif-titre">
        <div className="wrap">
          <p className="kicker">{anglais ? 'Sample week' : 'Semaine type'}</p>
          <h2 id="objectif-titre" className="h1-page">
            {anglais ? 'Pick a goal' : 'Choisissez un objectif'}
          </h2>
          <p className="lead">
            {anglais
              ? 'Sample week structure, before a human coach personalizes it. 35 CAD / month, taxes extra.'
              : 'Exemple de structure de semaine, avant personnalisation par le coach humain. 35 $ CA/mois + taxes.'}
          </p>
          <ObjectifsSemaine semaines={semaines} langue={anglais ? 'en' : 'fr'} />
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
              {t.approche.demarrer}
            </Lien>
          </p>
        </div>
      </section>
    </>
  );
}
