import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Lien } from '@/components/i18n/Langue';
import { FormulaireObjectif } from '@/components/objectifs/FormulairesObjectif';
import { adresseObjectif } from '@/components/objectifs/Objectifs';
import { PageHero } from '@/components/ui/PageHero';
import { nomObjectif, saisieDepuis } from '@/lib/domain/objectifs';
import { formaterTemps } from '@/lib/domain/temps';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesObjectifs } from '@/lib/i18n/textes/objectifs';
import { objectifDe } from '@/lib/serveur/objectifs';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts, chemin dynamique), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesObjectifs[await langueDeLaRequete()].modifierTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`${adresseObjectif(id)}/modifier`);
  const langue = await langueDeLaRequete();
  const t = textesObjectifs[langue];
  const fiche = await objectifDe(usager.id, id);
  if (!fiche) notFound();
  const { objectif, coachLaVoit } = fiche;
  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.modifierTitre}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/objectifs', label: t.metaTitre },
          { href: adresseObjectif(objectif.id), label: nomObjectif(objectif, langue) },
          { label: t.modifier },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {coachLaVoit ? (
            <p className="callout">
              {t.regards.coachVoitCelle} <Lien href="/mon-espace/coaching">{t.regards.lien}</Lien>
            </p>
          ) : null}
          <FormulaireObjectif
            objectif={{
              id: objectif.id,
              version: objectif.version,
              saisie: saisieDepuis(objectif, formaterTemps),
            }}
          />
        </div>
      </section>
    </>
  );
}
