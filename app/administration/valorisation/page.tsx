import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { formaterEntier } from '@/lib/domain/formats';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { coutReconstruction } from '@/lib/valorisation/registre';
import { tableauValorisation } from '@/lib/valorisation/tableau';
import { usagerCourant } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Valorisation interne',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/valorisation');
  if (!usager.estAdmin) notFound();
  const tableau = tableauValorisation();
  const cad = (n: number) => `${formaterEntier(n, 'fr')} $ CA`;

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Valorisation interne"
        lead="Sept lectures distinctes. Aucune n’est une valeur de marché acquise."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration', label: 'Pilotage' },
          { label: 'Valorisation' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile valorisation-bureau">
          <p className="callout" role="note">
            {tableau.mention}
          </p>
          <div className="grid grid--3">
            <article className="card">
              <h2 className="carte-titre">1. Valeur cible</h2>
              <p className="num">{cad(tableau.valeurCibleCad)}</p>
              <p className="small">Objectif stratégique minimum. Ce n’est pas une valorisation acquise.</p>
            </article>
            <article className="card">
              <h2 className="carte-titre">2. Coût de remplacement estimé</h2>
              <p className="num">{cad(tableau.coutRemplacementCad)}</p>
              <p className="small">{tableau.methode}</p>
            </article>
            <article className="card">
              <h2 className="carte-titre">3. Actifs construits</h2>
              <p className="num">{tableau.actifsConstruits}</p>
              <p className="small">Actifs du registre dont le code existe dans ce dépôt.</p>
            </article>
            <article className="card">
              <h2 className="carte-titre">4. Actifs juridiquement sécurisés</h2>
              <p className="num">{tableau.actifsJuridiquementSecurises}</p>
              <p className="small">Aucun avis juridique indépendant n’a encore certifié la titularité.</p>
            </article>
            <article className="card">
              <h2 className="carte-titre">5. Actifs techniquement validés</h2>
              <p className="num">{tableau.actifsTechniquementValides}</p>
              <p className="small">Actifs couverts par des tests du dépôt. Cela ne vaut pas certification.</p>
            </article>
            <article className="card">
              <h2 className="carte-titre">6. Revenus commerciaux vérifiés</h2>
              <p className="num">{cad(tableau.revenusVerifiesCad)}</p>
              <p className="small">Aucun paiement réel n’a été encaissé.</p>
            </article>
            <article className="card">
              <h2 className="carte-titre">7. Évaluation indépendante</h2>
              <p className="num">Non réalisée</p>
              <p className="small">En attente d’un expert externe. Aucune évaluation n’est inventée.</p>
            </article>
          </div>

          <h2>Registre des actifs</h2>
          <p className="small">
            Chaque identifiant n’apparaît qu’une fois. Le détail des 14 champs est dans
            docs/valuation/asset-register.md.
          </p>
          <div className="pile valorisation-bureau__actifs">
            {tableau.actifs.map((actif) => (
              <article className="card" key={actif.id}>
                <h3>
                  {actif.id} — {actif.description}
                </h3>
                <p className="small">{actif.emplacement}</p>
                <p>
                  Reconstruction estimée : {cad(coutReconstruction(actif))} ({actif.heures} h). Maturité :{' '}
                  {actif.maturite}.
                </p>
              </article>
            ))}
          </div>
          <p>
            <Link href="/administration">Retour au pilotage</Link>
          </p>
        </div>
      </section>
    </>
  );
}
