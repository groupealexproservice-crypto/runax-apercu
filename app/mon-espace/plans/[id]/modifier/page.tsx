import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GenerateurPlan } from '@/components/entrainement/GenerateurPlan';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesMesPlans } from '@/lib/i18n/textes/mes-plans';
import { planDe } from '@/lib/serveur/plans-enregistres';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesMesPlans[await langueDeLaRequete()].modifier;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/plans/${id}/modifier`);
  const langue = await langueDeLaRequete();
  const t = textesMesPlans[langue];
  // Un plan qui n'appartient pas à cette personne est traité comme inexistant.
  const enregistre = await planDe(usager.id, id);
  if (!enregistre) notFound();

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.modifier.titre}
        lead={t.modifier.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/plans', label: t.fil.plans },
          { href: `/mon-espace/plans/${enregistre.id}`, label: t.fil.plan },
          { label: t.fil.modifier },
        ]}
      />
      <section className="sec">
        <div className="wrap pile page-bureau page-bureau--lecture">
          <GenerateurPlan connecte modification={{ planId: enregistre.id, parametres: enregistre.plan.parametres }} />
        </div>
      </section>
    </>
  );
}
