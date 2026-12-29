import { ImageDuChallenge } from '@/components/campagnes/ImageDuChallenge';
import { periodeEnClair } from '@/components/campagnes/libelles';
import { config } from '@/lib/config';
import { textesDuChallenge } from '@/lib/domain/campagnes';
import { TAILLE_APERCU } from '@/lib/ecosysteme/couleurs-image';
import { campagneParAdresse } from '@/lib/serveur/campagnes';
import { imagePng } from '@/lib/serveur/image-partage';

/**
 * Image montrée quand la page est partagée (`openGraph.images`), dans la langue de la page : `?langue=en`. Lue comme par un
 * visiteur, même si l'équipe la demande : un brouillon n'a pas d'image.
 */
export async function GET(requete: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const demandee = new URL(requete.url).searchParams.get('langue');
  const langue = config.langues.find((l) => l === demandee) ?? 'fr';
  const challenge = await campagneParAdresse(slug, { usagerId: null, estAdmin: false });
  if (!challenge) return new Response(null, { status: 404 });
  const { titre, accroche } = textesDuChallenge(challenge, langue);
  const contenu = { titre, accroche, periode: periodeEnClair(challenge, langue) };
  const png = await imagePng(
    JSON.stringify(['challenge', langue, contenu]),
    <ImageDuChallenge {...contenu} />,
    TAILLE_APERCU,
  );
  return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' } });
}
