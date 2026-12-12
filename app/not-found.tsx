import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="sec">
      <div className="wrap--narrow">
        <p className="kicker">Erreur 404</p>
        <h1 className="h1-page" style={{ marginTop: 16 }}>
          Page introuvable
        </h1>
        <p className="lead" style={{ marginTop: 18 }}>
          Cette page n&apos;existe pas ou a changé d&apos;adresse.
        </p>
        <div className="btn-row" style={{ marginTop: 28 }}>
          <Link className="btn btn--primary" href="/">
            Retour à l&apos;accueil
          </Link>
          <Link className="btn btn--ghost" href="/plan-du-site">
            Plan du site
          </Link>
        </div>
      </div>
    </section>
  );
}
