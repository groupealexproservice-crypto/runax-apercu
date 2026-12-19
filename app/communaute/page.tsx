import type { Metadata } from 'next';
import Link from 'next/link';
import { CarteSortie } from '@/components/espace/CarteSortie';
import { PageHero } from '@/components/ui/PageHero';
import { filCommunautaire } from '@/lib/serveur/communaute';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Communauté',
  description:
    'La communauté BENEX ATHLETIC : des sorties que les membres choisissent de partager, des bravos et des commentaires. Rien n’est partagé sans accord.',
  alternates: { canonical: '/communaute' },
};

const REGLES = [
  'Partage privé par défaut : une sortie n’apparaît dans le fil que si vous la partagez, et vous pouvez la retirer à tout moment.',
  'Aucune position GPS n’est partagée. Seuls le titre, les chiffres et les notes de la sortie sont visibles.',
  'Vous pouvez bloquer un membre et signaler un contenu. L’équipe BENEX ATHLETIC examine chaque signalement.',
  'Les données importées depuis Strava ne sont jamais affichées à d’autres membres.',
];

export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const { page } = await searchParams;
  const usager = await usagerCourant();
  const fil = usager ? await filCommunautaire(vueDe(usager), Number(typeof page === 'string' ? page : '1')) : null;

  return (
    <>
      <PageHero
        kicker="Communauté"
        title="La communauté BENEX ATHLETIC"
        lead="Les sorties que les membres choisissent de partager, avec des bravos et des commentaires."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Communauté' }]}
      />
      <section className="sec">
        <div className="wrap">
          {usager ? (
            <div className="btn-row">
              <Link className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                Ajouter une sortie
              </Link>
              <Link className="btn btn--ghost" href="/mon-espace/sorties">
                Mon journal
              </Link>
              <Link className="btn btn--ghost" href="/communaute/clubs">
                Clubs
              </Link>
              <Link className="btn btn--ghost" href="/communaute/challenges">
                Challenges
              </Link>
              <Link className="btn btn--ghost" href="/communaute/evenements">
                Événements
              </Link>
            </div>
          ) : (
            <div className="callout">
              <p>
                Le fil est réservé aux membres connectés. Créez un compte pour partager vos sorties, ou connectez-vous
                pour voir celles des autres membres.
              </p>
              <div className="btn-row">
                <Link className="btn btn--primary" href="/compte/inscription">
                  Créer un compte
                </Link>
                <Link className="btn btn--ghost" href="/compte/connexion?suite=/communaute">
                  Se connecter
                </Link>
              </div>
            </div>
          )}

          {fil ? (
            fil.elements.length === 0 ? (
              <p className="callout">
                Aucune sortie partagée pour l’instant. Les sorties apparaissent ici lorsqu’un membre choisit de les
                partager.
              </p>
            ) : (
              <ul className="liste-sorties">
                {fil.elements.map((c) => (
                  <li key={c.id}>
                    <CarteSortie
                      href={`/communaute/sorties/${c.id}`}
                      titre={c.titre}
                      type={c.typeLibelle}
                      date={c.date}
                      distanceM={c.distanceM}
                      dureeS={c.dureeS}
                      allure={c.allure}
                      pied={
                        <span>
                          par{' '}
                          <Link href={`/communaute/membres/${encodeURIComponent(c.auteur.pseudo)}`}>
                            {c.auteur.pseudo}
                          </Link>{' '}
                          · {c.nbBravos} bravo{c.nbBravos > 1 ? 's' : ''} · {c.nbCommentaires} commentaire
                          {c.nbCommentaires > 1 ? 's' : ''}
                        </span>
                      }
                    />
                  </li>
                ))}
              </ul>
            )
          ) : null}

          {fil && fil.pages > 1 ? (
            <nav aria-label="Pages du fil" className="pagination">
              {fil.page > 1 ? <Link href={`/communaute?page=${fil.page - 1}`}>Page précédente</Link> : null}
              <span>
                Page {fil.page} sur {fil.pages}
              </span>
              {fil.page < fil.pages ? <Link href={`/communaute?page=${fil.page + 1}`}>Page suivante</Link> : null}
            </nav>
          ) : null}
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="regles-titre">
        <div className="wrap">
          <h2 id="regles-titre">Règles de la communauté</h2>
          <ul className="liste-regles">
            {REGLES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sec sec--tight" aria-labelledby="montreal-titre">
        <div className="wrap">
          <h2 id="montreal-titre">Sortie de groupe à Montréal</h2>
          <p>
            Une sortie de groupe ouverte et gratuite. Le lieu, le jour et l’heure sont encore à confirmer.{' '}
            <span className="badge badge--confirm">À confirmer</span>
          </p>
          <p>
            <Link href="/communaute/sortie-montreal">Voir les détails à confirmer</Link>
          </p>
        </div>
      </section>
    </>
  );
}
