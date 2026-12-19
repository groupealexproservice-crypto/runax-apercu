import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSortie } from '@/components/journal/FormulaireSortie';
import { PageHero } from '@/components/ui/PageHero';
import { enregistrerSortie } from '@/lib/actions/journal';
import { formaterTemps } from '@/lib/domain/temps';
import { sortieDeJournal } from '@/lib/serveur/journal';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Modifier la sortie',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/sorties/${id}/modifier`);
  const sortie = await sortieDeJournal(usager.id, id);
  if (!sortie) notFound();

  return (
    <>
      <PageHero
        kicker="Mon journal"
        title="Modifier la sortie"
        lead="Corrigez les chiffres ou le titre. Le partage ne change pas."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { href: '/mon-espace/sorties', label: 'Mon journal' },
          { href: `/mon-espace/sorties/${sortie.id}`, label: sortie.titre },
          { label: 'Modifier' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <FormulaireSortie
            action={enregistrerSortie}
            valeurs={{
              sortieId: sortie.id,
              date: sortie.date,
              type: sortie.type,
              titre: sortie.titre,
              distance: String(sortie.distanceM / 1000),
              duree: formaterTemps(sortie.dureeS),
              denivele: sortie.deniveleM === null ? '' : String(sortie.deniveleM),
              ressenti: sortie.ressenti,
              rpe: sortie.rpe === null ? '' : String(sortie.rpe),
              notes: sortie.notes,
            }}
            libelleBouton="Enregistrer les modifications"
            annulerHref={`/mon-espace/sorties/${sortie.id}`}
          />
        </div>
      </section>
    </>
  );
}
