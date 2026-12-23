import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireCreation } from '@/components/social/FormulaireCreation';
import { PageHero } from '@/components/ui/PageHero';
import { actionCreerEvenement } from '@/lib/actions/social';
import { evenementsVisibles } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Événements',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/communaute/evenements');
  const evenements = await evenementsVisibles(usager.id);
  return (
    <>
      <PageHero
        kicker="Communauté"
        title="Événements sportifs"
        lead="Un événement est créé par un membre. Aucun événement n’est inventé, et aucun droit d’entrée n’est encaissé."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/communaute', label: 'Communauté' },
          { label: 'Événements' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {evenements.length === 0 ? (
            <p className="callout">Aucun événement publié pour l’instant.</p>
          ) : (
            <ul>
              {evenements.map((evenement) => (
                <li key={evenement.id}>
                  <Link href={`/communaute/evenements/${evenement.id}`}>{evenement.titre}</Link> · {evenement.debutLe} ·{' '}
                  {evenement.lieu}
                </li>
              ))}
            </ul>
          )}
          <h2>Proposer un événement</h2>
          <FormulaireCreation action={actionCreerEvenement} libelle="Publier l’événement">
            <label>
              Titre
              <input name="titre" required minLength={3} maxLength={80} />
            </label>
            <label>
              Lieu
              <input name="lieu" required minLength={3} maxLength={80} />
            </label>
            <label>
              Date
              <input name="debutLe" type="date" required />
            </label>
            <label>
              Description
              <textarea name="description" maxLength={500} />
            </label>
          </FormulaireCreation>
        </div>
      </section>
    </>
  );
}
