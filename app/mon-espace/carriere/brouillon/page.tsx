import { randomUUID } from 'node:crypto';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PassportDraftForm } from '@/components/career/PassportDraftForm';
import { PageHero } from '@/components/ui/PageHero';
import { careerText } from '@/lib/career/labels';
import { careerTrialAccount } from '@/lib/career/private-trial';
import { dateDuJour } from '@/lib/domain/validation';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { exigerUsager } from '@/lib/serveur/vue';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = careerText(await langueDeLaRequete());
  return { title: t.title, description: t.description, robots: { index: false, follow: false } };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/carriere/brouillon');
  if (!careerTrialAccount(process.env, usager.courriel)) notFound();
  const langue = await langueDeLaRequete();
  const t = careerText(langue);
  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.title}
        lead={t.description}
        crumbs={[{ href: '/mon-espace', label: textesEspace[langue].fil.espace }, { label: t.title }]}
      />
      <section className="sec">
        <div className="wrap pile page-bureau page-bureau--lecture">
          {/* Nouvelle instance sans identifiant de compte, y compris après une actualisation serveur. */}
          <PassportDraftForm key={randomUUID()} locale={langue} referenceDate={dateDuJour(new Date())} />
        </div>
      </section>
    </>
  );
}
