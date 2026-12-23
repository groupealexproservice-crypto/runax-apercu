import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { PageHero } from '@/components/ui/PageHero';
import { BoutonAdhesion } from '@/components/social/BoutonAdhesion';
import { actionClub } from '@/lib/actions/social';
import { formaterKm } from '@/lib/domain/formats';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { classementClub, pageClub } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Club',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/communaute/clubs/${id}`);
  const vue = await pageClub(usager.id, id);
  if (!vue) notFound();
  const { club } = vue;
  const moi = vue.estMembre;
  const fin = dateDuJour(new Date());
  const debut = ajouterJoursIso(fin, -27);
  const rangs = await classementClub(id, debut, fin, usager.id);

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
            {vue.membres} membre{vue.membres > 1 ? 's' : ''}. Le classement des 28 derniers jours ne compte que les
            sorties partagées avec les membres.
          </p>
          <BoutonAdhesion
            action={actionClub}
            champ="clubId"
            id={club.id}
            inscrit={Boolean(moi)}
            libelleRejoindre="Rejoindre le club"
            libelleQuitter="Quitter le club"
          />
          <h2>Classement</h2>
          {rangs.length === 0 ? (
            <p>Aucune sortie partagée par les membres sur cette période.</p>
          ) : (
            <ol>
              {rangs.map((rang) => (
                <li key={rang.usagerId}>
                  {rang.pseudo} · {formaterKm(rang.distanceM)} km · {rang.sorties} sortie
                  {rang.sorties > 1 ? 's' : ''}
                </li>
              ))}
            </ol>
          )}
          {vue.estCreateur ? null : <FormulaireSignalement cibleType="club" cibleId={club.id} />}
        </div>
      </section>
    </>
  );
}
