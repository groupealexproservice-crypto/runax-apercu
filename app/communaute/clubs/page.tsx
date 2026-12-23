import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireCreation } from '@/components/social/FormulaireCreation';
import { PageHero } from '@/components/ui/PageHero';
import { actionCreerClub } from '@/lib/actions/social';
import { clubsVisibles } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Clubs',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/communaute/clubs');
  const clubs = await clubsVisibles(usager.id);
  return (
    <>
      <PageHero
        kicker="Communauté"
        title="Clubs"
        lead="Un club ne compte que les sorties que chaque membre a choisi de partager. Aucun classement n’est inventé."
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/communaute', label: 'Communauté' }, { label: 'Clubs' }]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {clubs.length === 0 ? (
            <p className="callout">Aucun club pour l’instant. Le premier club apparaîtra quand un membre le créera.</p>
          ) : (
            <ul className="liste-sorties">
              {clubs.map((club) => (
                <li key={club.id}>
                  <Link href={`/communaute/clubs/${club.id}`}>{club.nom}</Link>
                </li>
              ))}
            </ul>
          )}
          <h2>Créer un club</h2>
          <FormulaireCreation action={actionCreerClub} libelle="Créer le club">
            <label>
              Nom
              <input name="nom" required minLength={3} maxLength={80} />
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
