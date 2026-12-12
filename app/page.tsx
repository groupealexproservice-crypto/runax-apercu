import type { Metadata } from 'next';
import Link from 'next/link';
import { DonneesStructurees } from '@/components/seo/DonneesStructurees';
import { Badge } from '@/components/ui/Badge';
import { config } from '@/lib/config';
import { siteEtOrganisationJsonLd } from '@/lib/donnees-structurees';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default function Accueil() {
  return (
    <>
      <DonneesStructurees donnees={siteEtOrganisationJsonLd(config.siteUrl)} />
      <section className="home-hero">
        <div className="wrap">
          <Badge variant="neutral">Piste · route · trail · Montréal, en français d&apos;abord</Badge>
          <h1>Apprendre à courir mieux.</h1>
          <p className="lead">
            Cours, vidéos, plans d&apos;exemple, outils de calcul et repères santé pour la course à pied. Ce qui est
            prêt est indiqué. Ce qui ne l&apos;est pas aussi.
          </p>
          <div className="btn-row">
            <Link className="btn btn--primary" href="/apprendre">
              Commencer par les cours
            </Link>
            <Link className="btn btn--ghost" href="/outils">
              Essayer un outil
            </Link>
          </div>
        </div>
      </section>

      <section className="sec" aria-labelledby="etat-titre">
        <div className="wrap">
          <p className="kicker">État du site</p>
          <h2 id="etat-titre" className="h1-page" style={{ marginTop: 16 }}>
            Ce qui est prêt, ce qui ne l&apos;est pas
          </h2>
          <div className="statut-liste" style={{ marginTop: 'var(--sp-6)' }}>
            <div>
              <h2>Disponible aujourd&apos;hui</h2>
              <ul>
                <li>Six fiches de cours écrites</li>
                <li>Une section santé d&apos;information générale</li>
                <li>Quatre outils : chronomètre, intervalles, allure, import de sortie</li>
                <li>Un générateur de plan d&apos;exemple, à valider par un entraîneur</li>
              </ul>
            </div>
            <div>
              <h2>En préparation</h2>
              <ul>
                <li>Vidéos RUNAX : à produire, aucune n&apos;est publiée</li>
                <li>Comptes membres et profils : en aperçu, pas encore ouverts au public</li>
                <li>Partage de sorties et communauté : en aperçu, pas encore ouverts au public</li>
                <li>Abonnement : paiement non activé</li>
                <li>Connexions directes aux montres : non ouvertes</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="rubriques-titre">
        <div className="wrap">
          <h2 id="rubriques-titre" className="h1-page">
            Rubriques
          </h2>
          <ul className="grid grid--4" style={{ listStyle: 'none', padding: 0, margin: '32px 0 0' }}>
            <li>
              <article className="card" style={{ height: '100%' }}>
                <h3>
                  <Link href="/apprendre">Apprendre</Link>
                </h3>
                <p>Cours, méthodes et vidéothèque, du plus simple au plus technique.</p>
              </article>
            </li>
            <li>
              <article className="card" style={{ height: '100%' }}>
                <h3>
                  <Link href="/entrainement">S&apos;entraîner</Link>
                </h3>
                <p>Un générateur de plan d&apos;exemple et des outils de calcul.</p>
              </article>
            </li>
            <li>
              <article className="card" style={{ height: '100%' }}>
                <h3>
                  <Link href="/sante">Santé du coureur</Link>
                </h3>
                <p>Prévention, récupération, mobilité et renforcement : des repères, pas un diagnostic.</p>
              </article>
            </li>
            <li>
              <article className="card" style={{ height: '100%' }}>
                <h3>
                  <Link href="/communaute">Communauté</Link>
                </h3>
                <p>Une sortie gratuite à Montréal, à confirmer. Le reste arrive progressivement.</p>
              </article>
            </li>
          </ul>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="coach-titre">
        <div className="wrap--narrow">
          <h2 id="coach-titre" className="h1-page">
            Athlète et coach
          </h2>
          <p className="lead" style={{ marginTop: 16 }}>
            Alexandre Ben Amor, athlète et coach, est derrière ces contenus. Son parcours et son palmarès sont présentés
            avec précaution sur sa page.
          </p>
          <p style={{ marginTop: 20 }}>
            <Link className="link-arrow" href="/athlete-et-coach">
              Lire la page de l&apos;athlète et coach
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
