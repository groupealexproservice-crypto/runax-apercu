import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ContenuPage } from '@/components/contenu/ContenuPage';
import { DonneesStructurees } from '@/components/seo/DonneesStructurees';
import { contenus, trouverContenu } from '@/lib/contenu';
import { config } from '@/lib/config';
import { coursJsonLd } from '@/lib/donnees-structurees';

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
  return (
    <>
      {page.href.startsWith('/apprendre/cours/') ? (
        <DonneesStructurees donnees={coursJsonLd(page, config.siteUrl)} />
      ) : null}
      <ContenuPage page={page} />
    </>
  );
}
