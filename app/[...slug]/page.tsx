import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ContenuPage } from '@/components/contenu/ContenuPage';
import { contenus, trouverContenu } from '@/lib/contenu';

/** Seules les pages du registre existent : toute autre adresse renvoie la page 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return contenus.map((c) => ({ slug: c.href.split('/').filter(Boolean) }));
}

interface Props {
  params: Promise<{ slug: string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = trouverContenu(`/${slug.join('/')}`);
  if (!page) return {};
  return {
    title: page.titre,
    description: page.lead,
    alternates: { canonical: page.href },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const page = trouverContenu(`/${slug.join('/')}`);
  if (!page) notFound();
  return <ContenuPage page={page} />;
}
