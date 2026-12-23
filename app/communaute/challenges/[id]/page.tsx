import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSignalement } from '@/components/social/FormulaireSignalement';
import { PageHero } from '@/components/ui/PageHero';
import { actionChallenge } from '@/lib/actions/social';
import { formaterKm } from '@/lib/domain/formats';
import { stockageDe } from '@/lib/serveur/depots';
import { classementChallenge } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Challenge',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/communaute/challenges/${id}`);
  const challenge = await stockageDe().lire((d) => d.social.challenge(id));
  if (!challenge || challenge.masque) notFound();
  if (challenge.clubId) {
    const club = await stockageDe().lire((d) => d.social.club(challenge.clubId ?? ''));
    if (!club || club.masque) notFound();
  }
  const participants = await stockageDe().lire((d) => d.social.participantsChallenge(id));
  const moi = participants.some((item) => item.usagerId === usager.id);
  const rangs = await classementChallenge(id, usager.id);
  const pseudos = await stockageDe().lire(async (d) => {
    const noms = new Map<string, string>();
    for (const rang of rangs) {
      const compte = await d.usagers.parId(rang.usagerId);
      if (compte) noms.set(rang.usagerId, compte.pseudo);
    }
    return noms;
  });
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
            {participants.length} participant{participants.length > 1 ? 's' : ''}.
          </p>
          <form action={actionChallenge}>
            <input type="hidden" name="challengeId" value={challenge.id} />
            <button className="btn btn--primary" type="submit" name="geste" value={moi ? 'quitter' : 'rejoindre'}>
              {moi ? 'Quitter le challenge' : 'Rejoindre le challenge'}
            </button>
          </form>
          <h2>Classement</h2>
          {rangs.length === 0 ? (
            <p>Aucune sortie partagée par les participants sur cette période.</p>
          ) : (
            <ol>
              {rangs.map((rang) => (
                <li key={rang.usagerId}>
                  {pseudos.get(rang.usagerId) ?? 'Membre'} · {formaterKm(rang.distanceM)} km
                </li>
              ))}
            </ol>
          )}
          <h2>Signaler ce challenge</h2>
          <FormulaireSignalement cibleType="challenge" cibleId={challenge.id} />
        </div>
      </section>
    </>
  );
}
