import type { Metadata } from 'next';
import { CalculNutritionSportive } from '@/components/outils/CalculNutritionSportive';
import { PageOutil } from '@/components/outils/PageOutil';
import { config } from '@/lib/config';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesOutils } from '@/lib/i18n/textes/outils';

/** Page traduite (lib/i18n/pages.ts) : titre, description et adresse canonique dans la langue de la requête. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesOutils[langue].nutritionSportive;
  return {
    title: t.metaTitre,
    description: t.description,
    alternates: alternatesDe('/outils/nutrition-sportive', langue, config.langues),
  };
}

export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesOutils[langue].nutritionSportive;
  return (
    <PageOutil langue={langue} titre={t.titre} lead={t.lead}>
      <CalculNutritionSportive />
    </PageOutil>
  );
}
