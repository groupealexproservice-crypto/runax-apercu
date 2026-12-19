import type { Metadata } from 'next';
import { Chronometre } from '@/components/outils/Chronometre';
import { PageOutil } from '@/components/outils/PageOutil';
import { config } from '@/lib/config';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesOutils } from '@/lib/i18n/textes/outils';

/** Page traduite (lib/i18n/pages.ts) : titre, description et adresse canonique dans la langue de la requête. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesOutils[langue].chronometre;
  return {
    title: t.metaTitre,
    description: t.description,
    alternates: alternatesDe('/outils/chronometre', langue, config.langues),
  };
}

export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesOutils[langue].chronometre;
  return (
    <PageOutil langue={langue} titre={t.titre} lead={t.lead}>
      <Chronometre />
    </PageOutil>
  );
}
