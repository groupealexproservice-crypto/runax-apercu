import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSignalement } from '@/components/social/FormulaireSignalement';
import { PageHero } from '@/components/ui/PageHero';
import { actionClub } from '@/lib/actions/social';
import { formaterKm } from '@/lib/domain/formats';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { stockageDe } from '@/lib/serveur/depots';
import { classementClub } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Club',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/communaute/clubs/${id}`);
  const club = await stockageDe().lire((d) => d.social.club(id));
  if (!club || club.masque) notFound();
  const membres = await stockageDe().lire((d) => d.social.membres(id));
  const moi = membres.some((membre) => membre.usagerId === usager.id);
  const fin = dateDuJour(new Date());
  const debut = ajouterJoursIso(fin, -27);
  const rangs = await classementClub(id, debut, fin, usager.id);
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
        kicker="Club"
        title={club.nom}
        lead={club.description || 'Aucune description.'}
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/communaute/clubs', label: 'Clubs' }, { label: club.nom }]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <p>
            {membres.length} membre{membres.length > 1 ? 's' : ''}. Le classement des 28 derniers jours ne compte que
            les sorties partagées avec les membres.
          </p>
          <form action={actionClub}>
            <input type="hidden" name="clubId" value={club.id} />
            <button className="btn btn--primary" type="submit" name="geste" value={moi ? 'quitter' : 'rejoindre'}>
              {moi ? 'Quitter le club' : 'Rejoindre le club'}
            </button>
          </form>
          <h2>Classement</h2>
          {rangs.length === 0 ? (
            <p>Aucune sortie partagée par les membres sur cette période.</p>
          ) : (
            <ol>
              {rangs.map((rang) => (
                <li key={rang.usagerId}>
                  {pseudos.get(rang.usagerId) ?? 'Membre'} · {formaterKm(rang.distanceM)} km · {rang.sorties} sortie
                  {rang.sorties > 1 ? 's' : ''}
                </li>
              ))}
            </ol>
          )}
          <h2>Signaler ce club</h2>
          <FormulaireSignalement cibleType="club" cibleId={club.id} />
        </div>
      </section>
    </>
  );
}
