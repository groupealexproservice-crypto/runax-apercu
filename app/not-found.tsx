import type { Metadata } from 'next';
import { PageIntrouvable } from '@/components/ui/PageIntrouvable';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';

export async function generateMetadata(): Promise<Metadata> {
  return { title: getT(await langueDeLaRequete())('notFound.title') };
}

export default function NotFound() {
  return <PageIntrouvable />;
}
