import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/ui/PageHero';
import { FOURNISSEURS, LIBELLES_ETAT } from '@/lib/connexions/fournisseurs';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Connexions',
  robots: { index: false, follow: false },
};

export default async function Page() {
  await exigerUsager('/mon-espace/connexions');
  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Connexions"
        lead="Aucune montre ni aucune application n’est connectée automatiquement pour le moment. L’import de fichiers fonctionne."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Connexions' },
        ]}
      />
      <section className="sec">
        <div className="wrap">
          <div className="grid grid--2">
            {FOURNISSEURS.map((f) => (
              <article className="card" key={f.id}>
                <h2 className="carte-titre">{f.nom}</h2>
                <p>
                  <span className={`badge ${f.etat === 'disponible' ? 'badge--solid' : 'badge--confirm'}`}>
                    {LIBELLES_ETAT[f.etat]}
                  </span>
                </p>
                <p>{f.description}</p>
                {f.etat === 'disponible' ? (
                  <p>
                    <Link href="/outils/import">Importer un fichier</Link>
                  </p>
                ) : null}
              </article>
            ))}
          </div>
          <p className="small">
            Un fournisseur n’est ajouté ici qu’après son approbation. Aucune clé ni identifiant d’application n’est
            demandé ni enregistré tant que la connexion n’est pas ouverte.
          </p>
        </div>
      </section>
    </>
  );
}
