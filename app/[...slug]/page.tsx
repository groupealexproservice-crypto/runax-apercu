import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ContenuPage } from '@/components/contenu/ContenuPage';
import { DonneesStructurees } from '@/components/seo/DonneesStructurees';
import { contenus, trouverContenu } from '@/lib/contenu';
import { config } from '@/lib/config';
import { coursJsonLd } from '@/lib/donnees-structurees';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';

/** Seules les pages du registre existent : toute autre adresse renvoie la page 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return contenus.map((c) => ({ slug: c.href.split('/').filter(Boolean) }));
}

interface Props {
  params: Promise<{ slug: string[] }>;
}

/**
 * La langue vient de la requête (le proxy la pose pour une adresse « /en/… » d'une page traduite) : la page est
 * rendue dans cette langue, avec son adresse canonique et ses versions liées si elle existe dans plusieurs langues
 * servies.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const langue = await langueDeLaRequete();
  const page = trouverContenu(`/${slug.join('/')}`, langue);
  if (!page) return {};
  return {
    // Le gabarit du layout ajoute la marque. Si le titre de la page la contient déjà (contact),
    // on le pose tel quel pour ne pas la répéter dans l'onglet.
    title: page.titre.includes(MARQUE) ? { absolute: page.titre } : page.titre,
    description: page.lead,
    alternates: alternatesDe(page.href, langue, config.langues),
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const langue = await langueDeLaRequete();
  const page = trouverContenu(`/${slug.join('/')}`, langue);
  if (!page) notFound();
  return (
    <>
      {page.href.startsWith('/apprendre/cours/') ? (
        <DonneesStructurees donnees={coursJsonLd(page, config.siteUrl, langue)} />
      ) : null}
      <ContenuPage page={page} langue={langue} />
    </>
  );
}
