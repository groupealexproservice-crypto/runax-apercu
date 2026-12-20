import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarteSortie } from '@/components/espace/CarteSortie';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { PageHero } from '@/components/ui/PageHero';
import { bloquerMembre } from '@/lib/actions/communaute';
import { libelleType } from '@/lib/domain/sorties';
import { formaterDateLongue } from '@/lib/domain/validation';
import { profilPublic } from '@/lib/serveur/communaute';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Profil de membre',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ pseudo: string }> }) {
  const { pseudo } = await params;
  const usager = await usagerCourant();
  const vue = vueDe(usager);
  const profil = await profilPublic(vue, decodeURIComponent(pseudo));
  // Un profil fermé et un profil inexistant reçoivent la même réponse : on ne révèle pas qui existe.
  if (!profil) notFound();
  const adresse = `/communaute/membres/${encodeURIComponent(profil.pseudo)}`;

  return (
    <>
      <PageHero
        kicker="Profil"
        title={profil.pseudo}
        lead={profil.biographie || 'Pas encore de présentation.'}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/communaute', label: 'Communauté' },
          { label: profil.pseudo },
        ]}
      />
      <section className="sec">
        <div className="wrap">
          <p className="small">Membre depuis le {formaterDateLongue(profil.creeLe.slice(0, 10))}.</p>
          {profil.estMoi ? (
            <p className="callout">
              C’est votre page publique. <Link href="/mon-espace/profil">Modifier mon profil</Link>
            </p>
          ) : null}

          <h2>Sorties partagées</h2>
          {profil.sorties.length === 0 ? (
            <p>Aucune sortie partagée pour l’instant.</p>
          ) : (
            <ul className="liste-sorties">
              {profil.sorties.map((s) => (
                <li key={s.id}>
                  <CarteSortie
                    href={`/communaute/sorties/${s.id}`}
                    titre={s.titre}
                    type={libelleType(s.type)}
                    date={s.date}
                    distanceM={s.distanceM}
                    dureeS={s.dureeS}
                    allure={s.allure}
                    pied={
                      <span>
                        {s.nbBravos} bravo(s) · {s.nbCommentaires} commentaire(s)
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          )}

          {usager && !profil.estMoi ? (
            <section aria-labelledby="actions-titre">
              <h2 id="actions-titre">Signaler ou bloquer</h2>
              <FormulaireSignalement cibleType="membre" cibleId={profil.id} libelle="ce profil" />
              <form action={bloquerMembre} className="ligne-formulaire">
                <input type="hidden" name="cibleId" value={profil.id} />
                <input type="hidden" name="retour" value={adresse} />
                <button type="submit" className="btn btn--ghost btn--sm">
                  Bloquer {profil.pseudo}
                </button>
              </form>
            </section>
          ) : null}
        </div>
      </section>
    </>
  );
}
