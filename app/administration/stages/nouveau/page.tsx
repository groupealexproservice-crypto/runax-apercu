import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { FormulaireStage } from '@/components/stages/FormulairesEquipe';
import { PageHero } from '@/components/ui/PageHero';
import type { SaisieStage } from '@/lib/domain/stages';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { usagerCourant } from '@/lib/serveur/vue';

export const metadata: Metadata = { title: 'Nouveau stage', robots: { index: false, follow: false } };

const VIDE: SaisieStage = {
  slug: '',
  debut: '',
  fin: '',
  fuseau: 'America/Montreal',
  niveau: 'tous',
  places: '',
  demandesMax: '',
  contact: '',
  titreFr: '',
  titreEn: '',
  resumeFr: '',
  resumeEn: '',
  lieuFr: '',
  lieuEn: '',
  descriptionFr: '',
  descriptionEn: '',
  encadrementFr: '',
  encadrementEn: '',
  conditionsFr: '',
  conditionsEn: '',
};

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/stages/nouveau');
  if (!usager.estAdmin) notFound();
  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Nouveau stage"
        lead="Il commence en brouillon : un titre et des dates suffisent. Le reste s’écrit ensuite, avec le programme de chaque jour."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration/stages', label: 'Stages' },
          { label: 'Nouveau' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <FormulaireStage valeurs={VIDE} />
        </div>
      </section>
    </>
  );
}
