import type { Metadata } from 'next';
import { ImportSortie } from '@/components/outils/ImportSortie';
import { PageOutil } from '@/components/outils/PageOutil';
import { usagerCourant } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Importer une sortie',
  description: "Résumé d'une sortie GPX, TCX ou FIT, analysée dans votre navigateur. Rien n'est envoyé à RUNAX.",
  alternates: { canonical: '/outils/import' },
  robots: { index: false, follow: true },
};

export default async function Page() {
  const usager = await usagerCourant();
  return (
    <PageOutil
      titre="Importer une sortie"
      lead="Résumé d'une sortie enregistrée sur votre montre ou votre téléphone. Le fichier est lu dans votre navigateur uniquement."
    >
      <ImportSortie connecte={usager !== null} />
    </PageOutil>
  );
}
