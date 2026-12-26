import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { actifsInitiaux, bilanValorisation, CIBLE_CENTIMES } from '@/lib/domain/valorisation';
import { usagerCourant } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Patrimoine technologique',
  robots: { index: false, follow: false },
};

const monnaie = new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' });

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/valorisation');
  if (!usager.estAdmin) notFound();

  const bilan = bilanValorisation(actifsInitiaux);
  return (
    <>
      <PageHero
        kicker="Équipe BENEX ATHLETIC"
        title="Patrimoine technologique"
        lead="Registre initial documentaire. Une cible stratégique ne constitue pas une valeur de marché acquise."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Valorisation' }]}
      />
      <section className="sec">
        <div className="wrap">
          <h2>Indicateurs</h2>
          <dl>
            <dt>Valeur cible</dt><dd>{monnaie.format(CIBLE_CENTIMES / 100)}</dd>
            <dt>Coût de remplacement documenté</dt><dd>{bilan.coutCentimes === null ? 'Non estimé' : monnaie.format(bilan.coutCentimes / 100)}</dd>
            <dt>Actifs déclarés construits (non audités)</dt><dd>{bilan.construits}</dd>
            <dt>Actifs avec preuve technique</dt><dd>{bilan.techniques}</dd>
            <dt>Actifs avec preuve juridique</dt><dd>{bilan.juridiques}</dd>
            <dt>Revenus vérifiés</dt><dd>Non disponibles</dd>
            <dt>Évaluation indépendante</dt><dd>Non disponible</dd>
          </dl>
          <h2>Registre des actifs</h2>
          <ul className="liste-sorties">
            {actifsInitiaux.map((actif) => (
              <li key={actif.id}>
                <article className="carte-sortie">
                  <h3>{actif.id} — {actif.nom}</h3>
                  <p>{actif.construit ? 'Aperçu déclaré' : 'Partiel ou PR ouverte'} · {actif.source}</p>
                  <p>Validation technique : {actif.preuveTechnique ? 'Preuve référencée' : 'À vérifier'}</p>
                  <p>Titularité : {actif.preuveJuridique ? 'Preuve référencée' : 'À vérifier'}</p>
                </article>
              </li>
            ))}
          </ul>
          <p className="small">Registre en lecture seule. Les pièces confidentielles restent hors du dépôt public.</p>
        </div>
      </section>
    </>
  );
}
