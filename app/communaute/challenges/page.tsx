import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireCreation } from '@/components/social/FormulaireCreation';
import { PageHero } from '@/components/ui/PageHero';
import { actionCreerChallenge } from '@/lib/actions/social';
import { challengesVisibles, clubsVisibles } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Challenges',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/communaute/challenges');
  const [challenges, clubs] = await Promise.all([challengesVisibles(usager.id), clubsVisibles(usager.id)]);
  return (
    <>
      <PageHero
        kicker="Communauté"
        title="Challenges"
        lead="Le classement d’un challenge ne compte que les sorties partagées, datées dans la période."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/communaute', label: 'Communauté' },
          { label: 'Challenges' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {challenges.length === 0 ? (
            <p className="callout">Aucun challenge pour l’instant.</p>
          ) : (
            <ul>
              {challenges.map((challenge) => (
                <li key={challenge.id}>
                  <Link href={`/communaute/challenges/${challenge.id}`}>{challenge.titre}</Link> · {challenge.debut} →{' '}
                  {challenge.fin}
                </li>
              ))}
            </ul>
          )}
          <h2>Créer un challenge</h2>
          <FormulaireCreation action={actionCreerChallenge} libelle="Créer le challenge">
            <label>
              Titre
              <input name="titre" required minLength={3} maxLength={80} />
            </label>
            <label>
              Description
              <textarea name="description" maxLength={500} />
            </label>
            <label>
              Début
              <input name="debut" type="date" required />
            </label>
            <label>
              Fin
              <input name="fin" type="date" required />
            </label>
            <label>
              Club
              <select name="clubId" defaultValue="">
                <option value="">Sans club</option>
                {clubs.map((club) => (
                  <option key={club.id} value={club.id}>
                    {club.nom}
                  </option>
                ))}
              </select>
            </label>
          </FormulaireCreation>
        </div>
      </section>
    </>
  );
}
