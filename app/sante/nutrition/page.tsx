import type { Metadata } from 'next';
import { PagePerformance } from '@/components/contenu/PagePerformance';
import { pagePerformance } from '@/lib/contenu/performance-espaces';
import { langueDeLaRequete } from '@/lib/i18n/serveur';

export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const page = pagePerformance('/sante/nutrition');
  return { title: page?.titre[langue] ?? 'Nutrition', alternates: { canonical: '/sante/nutrition' } };
}

export default async function Page() {
  const langue = await langueDeLaRequete();
  const contenu = pagePerformance('/sante/nutrition');
  if (!contenu) return null;
  return <PagePerformance contenu={contenu} langue={langue} />;
}
