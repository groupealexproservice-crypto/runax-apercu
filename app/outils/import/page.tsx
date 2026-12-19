import type { Metadata } from 'next';
import { ImportSortie } from '@/components/outils/ImportSortie';
import { PageOutil } from '@/components/outils/PageOutil';
import { accordEnCours } from '@/lib/domain/consentements';
import { defaultLocale } from '@/lib/i18n/locales';
import { consentementsDe } from '@/lib/serveur/consentements';
import { usagerCourant } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Importer une sortie',
  description:
    "Résumé d'une sortie GPX, TCX ou FIT, analysée dans votre navigateur. Rien n'est envoyé à BENEX ATHLETIC.",
  alternates: { canonical: '/outils/import' },
  robots: { index: false, follow: true },
};

export default async function Page() {
  const usager = await usagerCourant();
  const accordSante = usager ? (accordEnCours(await consentementsDe(usager.id), 'sante')?.accordeLe ?? null) : null;
  return (
    // Page non traduite (elle mène à Mon espace) : servie en français seulement.
    <PageOutil
      langue={defaultLocale}
      titre="Importer une sortie"
      lead="Résumé d'une sortie enregistrée sur votre montre ou votre téléphone. Le fichier GPX, TCX ou FIT est lu dans votre navigateur. Si vous enregistrez la sortie après avoir choisi d’utiliser les positions, les points partent pour le rognage serveur, et seul un dessin sans coordonnées est gardé. Les connexions directes Garmin, COROS et Apple Santé ne sont pas ouvertes : l'export de fichier reste le chemin."
    >
      <ImportSortie connecte={usager !== null} accordSante={accordSante} />
    </PageOutil>
  );
}
