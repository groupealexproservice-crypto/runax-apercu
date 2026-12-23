import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { PageHero } from '@/components/ui/PageHero';
import { BoutonAdhesion } from '@/components/social/BoutonAdhesion';
import { actionChallenge } from '@/lib/actions/social';
import { formaterKm } from '@/lib/domain/formats';
import { classementChallenge, pageChallenge } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Challenge',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/communaute/challenges/${id}`);
  const vue = await pageChallenge(usager.id, id);
  if (!vue) notFound();
  const { challenge } = vue;
  const moi = vue.participe;
  const rangs = await classementChallenge(id, usager.id);
  return (
    <>
      <PageHero
        kicker="Challenge"
        title={challenge.titre}
        lead={`${challenge.description || 'Aucune description.'} Du ${challenge.debut} au ${challenge.fin}.`}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/communaute/challenges', label: 'Challenges' },
          { label: challenge.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <p>
            {vue.participants} participant{vue.participants > 1 ? 's' : ''}.
          </p>
          <BoutonAdhesion
            action={actionChallenge}
            champ="challengeId"
            id={challenge.id}
            inscrit={Boolean(moi)}
            libelleRejoindre="Rejoindre le challenge"
            libelleQuitter="Quitter le challenge"
          />
          <h2>Classement</h2>
          {rangs.length === 0 ? (
            <p>Aucune sortie partagée par les participants sur cette période.</p>
          ) : (
            <ol>
              {rangs.map((rang) => (
                <li key={rang.usagerId}>
                  {rang.pseudo} · {formaterKm(rang.distanceM)} km
                </li>
              ))}
            </ol>
          )}
          {vue.estCreateur ? null : <FormulaireSignalement cibleType="challenge" cibleId={challenge.id} />}
        </div>
      </section>
    </>
  );
}
