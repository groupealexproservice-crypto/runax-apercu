import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireSuppression } from '@/components/compte/FormulaireSuppression';
import { PageHero } from '@/components/ui/PageHero';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Confidentialité et données',
  robots: { index: false, follow: false },
};

export default async function Page() {
  await exigerUsager('/mon-espace/confidentialite');
  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Confidentialité et données"
        lead="Vous pouvez consulter vos données, les emporter ou supprimer votre compte."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Confidentialité' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <section aria-labelledby="export-titre">
            <h2 id="export-titre">Exporter mes données</h2>
            <p>
              Un fichier JSON contient votre compte, vos sorties, vos commentaires, vos bravos et vos blocages. Le mot
              de passe et les jetons de session n’y figurent jamais.
            </p>
            <div className="btn-row">
              <a className="btn btn--primary" href="/mon-espace/export" download>
                Télécharger mes données (JSON)
              </a>
            </div>
          </section>

          <section aria-labelledby="visibilite-titre">
            <h2 id="visibilite-titre">Ce que voient les autres membres</h2>
            <ul className="liste-regles">
              <li>Vos sorties : seulement celles que vous partagez, avec leur titre, leurs chiffres et leurs notes.</li>
              <li>Votre profil : seulement s’il est public.</li>
              <li>Aucune position GPS : les traces ne sont jamais conservées, seulement le résumé de la sortie.</li>
            </ul>
          </section>

          <section aria-labelledby="suppression-titre">
            <h2 id="suppression-titre">Supprimer mon compte</h2>
            <p>
              La suppression efface votre compte, vos sorties, vos commentaires, vos bravos et vos blocages. Les
              signalements que vous avez envoyés sont retirés. Elle est définitive.
            </p>
            <FormulaireSuppression />
          </section>

          <p className="small">
            <Link href="/legal/confidentialite">Lire la politique de confidentialité</Link>
          </p>
        </div>
      </section>
    </>
  );
}
