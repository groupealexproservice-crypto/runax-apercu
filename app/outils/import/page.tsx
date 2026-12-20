import type { Metadata } from 'next';
import { ImportSortie } from '@/components/outils/ImportSortie';
import { PageOutil } from '@/components/outils/PageOutil';
import { config } from '@/lib/config';
import { accordEnCours } from '@/lib/domain/consentements';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesImport } from '@/lib/i18n/textes/import';
import { consentementsDe } from '@/lib/serveur/consentements';
import { usagerCourant } from '@/lib/serveur/vue';

/**
 * Page traduite (lib/i18n/pages.ts), hors indexation dans les deux langues (lib/seo.ts) : titre, description et adresse
 * canonique dans la langue de la requête.
 */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesImport[langue];
  return {
    title: t.metaTitre,
    description: t.description,
    alternates: alternatesDe('/outils/import', langue, config.langues),
    robots: { index: false, follow: true },
  };
}

export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesImport[langue];
  const usager = await usagerCourant();
  const accordSante = usager ? (accordEnCours(await consentementsDe(usager.id), 'sante')?.accordeLe ?? null) : null;
  return (
    <PageOutil langue={langue} titre={t.titre} lead={t.lead}>
      <ImportSortie connecte={usager !== null} accordSante={accordSante} />
    </PageOutil>
  );
}
