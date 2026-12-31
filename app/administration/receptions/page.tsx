import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { FileEchecs } from '@/components/connexions/FileEchecs';
import { PageHero } from '@/components/ui/PageHero';
import { CONSERVATION } from '@/lib/domain/conservation';
import { formaterEntier } from '@/lib/domain/formats';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { receptionsPourEquipe } from '@/lib/serveur/receptions';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Messages des connecteurs',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/receptions');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();
  const { nombres, echecs } = await receptionsPourEquipe(vueDe(usager));
  const faits = [
    ['En attente', nombres.attente],
    ['Appliqués', nombres.appliquee],
    ['Laissés de côté', nombres.ignoree],
  ] as const;
  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Messages des connecteurs"
        lead="Ce qu’un service connecté envoie : reçu une fois, appliqué aussitôt, repris seul en cas de panne."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration', label: 'Pilotage' },
          { label: 'Connecteurs' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile receptions-bureau">
          <div className="receptions-bureau__grille pile">
            <div className="pile">
              <dl className="facts">
                {faits.map(([nom, nombre]) => (
                  <div key={nom}>
                    <dt>{nom}</dt>
                    <dd className="num">{formaterEntier(nombre, 'fr')}</dd>
                  </div>
                ))}
              </dl>
              <p className="small">
                {`Messages des ${CONSERVATION.receptions.jours} derniers jours. Aucun ne dit ici de qui il vient, ni ce qu’il décrit.`}
              </p>
            </div>
            <section aria-labelledby="echecs-titre">
              <h2 id="echecs-titre">{`En échec (${formaterEntier(nombres.echec, 'fr')})`}</h2>
              <FileEchecs echecs={echecs} />
            </section>
          </div>
        </div>
      </section>
    </>
  );
}
