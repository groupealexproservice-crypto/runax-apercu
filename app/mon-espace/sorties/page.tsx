import type { Metadata } from 'next';
import Link from 'next/link';
import { CarteSortie } from '@/components/espace/CarteSortie';
import { PageHero } from '@/components/ui/PageHero';
import { journalDe } from '@/lib/serveur/journal';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Mon journal',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/sorties');
  const sorties = await journalDe(usager.id);

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Activités"
        lead={`${sorties.length} sortie${sorties.length > 1 ? 's' : ''}. Chaque sortie reste privée jusqu’à ce que vous la partagiez. Les positions GPS ne sont pas conservées : aucun tracé n’est dessiné ici.`}
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/mon-espace', label: 'Mon espace' }, { label: 'Activités' }]}
      />
      <section className="sec">
        <div className="wrap">
          <div className="btn-row">
            <Link className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
              Enregistrer une sortie
            </Link>
            <Link className="btn btn--ghost" href="/outils/import">
              Importer GPX / FIT
            </Link>
          </div>
          {sorties.length === 0 ? (
            <p className="callout">
              Aucune sortie pour l’instant. Ajoutez votre première sortie ou importez le résumé d’un fichier de montre.
            </p>
          ) : (
            <ul className="liste-sorties">
              {sorties.map((s) => (
                <li key={s.id}>
                  <CarteSortie
                    href={`/mon-espace/sorties/${s.id}`}
                    titre={s.titre}
                    type={s.typeLibelle}
                    date={s.date}
                    distanceM={s.distanceM}
                    dureeS={s.dureeS}
                    allure={s.allure}
                    rpe={s.rpe}
                    pied={<span>{s.partage === 'membres' ? 'Partagée avec les membres' : 'Privée'}</span>}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
