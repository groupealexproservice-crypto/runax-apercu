import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSortie } from '@/components/journal/FormulaireSortie';
import { PageHero } from '@/components/ui/PageHero';
import { enregistrerSortie } from '@/lib/actions/journal';
import { formaterTemps } from '@/lib/domain/temps';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { sortieDeJournal } from '@/lib/serveur/journal';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts, chemin dynamique), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesEspace[await langueDeLaRequete()].modifier;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/sorties/${id}/modifier`);
  const sortie = await sortieDeJournal(usager.id, id);
  if (!sortie) notFound();
  const langue = await langueDeLaRequete();
  const textes = textesEspace[langue];
  const t = textes.modifier;

  return (
    <>
      <PageHero
        kicker={textes.fil.journal}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textes.fil.espace },
          { href: '/mon-espace/sorties', label: textes.fil.journal },
          { href: `/mon-espace/sorties/${sortie.id}`, label: sortie.titre },
          { label: t.fil },
        ]}
      />
      <section className="sec">
        <div className="wrap pile page-bureau page-bureau--lecture">
          <FormulaireSortie
            action={enregistrerSortie}
            valeurs={{
              sortieId: sortie.id,
              date: sortie.date,
              type: sortie.type,
              sport: sortie.sport,
              terrain: sortie.terrain ?? '',
              titre: sortie.titre,
              distance: String(sortie.distanceM / 1000),
              duree: formaterTemps(sortie.dureeS),
              denivele: sortie.deniveleM === null ? '' : String(sortie.deniveleM),
              ressenti: sortie.ressenti,
              rpe: sortie.rpe === null ? '' : String(sortie.rpe),
              notes: sortie.notes,
            }}
            libelleBouton={t.bouton}
            annulerHref={`/mon-espace/sorties/${sortie.id}`}
          />
        </div>
      </section>
    </>
  );
}
