import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { FormulaireChallenge } from '@/components/campagnes/FormulairesEquipe';
import { PageHero } from '@/components/ui/PageHero';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { usagerCourant } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Nouveau challenge collectif',
  robots: { index: false, follow: false },
};

const VIDE = {
  slug: '',
  titreFr: '',
  titreEn: '',
  accrocheFr: '',
  accrocheEn: '',
  descriptionFr: '',
  descriptionEn: '',
  debut: '',
  fin: '',
  fuseau: 'America/Montreal',
  objectifKm: '',
};

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/challenges/nouveau');
  if (!usager.estAdmin) notFound();
  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Nouveau challenge collectif"
        lead="Il commence en brouillon, avec le règlement par défaut. Les textes anglais peuvent attendre, pas la publication."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration/challenges', label: 'Challenges' },
          { label: 'Nouveau' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile challenge-nouveau-bureau">
          <FormulaireChallenge valeurs={VIDE} />
        </div>
      </section>
    </>
  );
}
