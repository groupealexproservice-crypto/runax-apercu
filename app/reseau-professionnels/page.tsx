import type { Metadata } from 'next';
import { PagePerformance } from '@/components/contenu/PagePerformance';
import { pagePerformance } from '@/lib/contenu/performance-espaces';
import { langueDeLaRequete } from '@/lib/i18n/serveur';

export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const page = pagePerformance('/reseau-professionnels');
  return { title: page?.titre[langue] ?? 'Réseau', alternates: { canonical: '/reseau-professionnels' } };
}

export default async function Page() {
  const langue = await langueDeLaRequete();
  const contenu = pagePerformance('/reseau-professionnels');
  if (!contenu) return null;
  return <PagePerformance contenu={contenu} langue={langue} />;
}
