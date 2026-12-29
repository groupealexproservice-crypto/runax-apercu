import { ImageDuSite } from '@/components/partage/ImageDuSite';
import { config } from '@/lib/config';
import { TAILLE_APERCU } from '@/lib/ecosysteme/couleurs-image';
import { imagePng } from '@/lib/serveur/image-partage';

/** Image montrée quand une page du site est partagée (`openGraph.images`, lib/seo.ts), dans la langue de la page. */
export async function GET(requete: Request) {
  const demandee = new URL(requete.url).searchParams.get('langue');
  const langue = config.langues.find((l) => l === demandee) ?? 'fr';
  const png = await imagePng(JSON.stringify(['site', langue]), <ImageDuSite langue={langue} />, TAILLE_APERCU);
  return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' } });
}
