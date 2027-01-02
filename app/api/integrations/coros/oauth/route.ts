import { commencerOauth } from '@/lib/integrations/oauth';
import { partenaireOuvert } from '@/lib/integrations/partenaires';
import { refuser } from '@/lib/serveur/api-challenges';
import { usagerCourant } from '@/lib/serveur/vue';

export const runtime = 'nodejs';

/** Départ OAuth COROS. Fermé tant que les URL Partner API ne sont pas fournies après l’accès partenaire. */
export async function GET(): Promise<Response> {
  if (!partenaireOuvert('coros', process.env)) return new Response('Introuvable', { status: 404 });
  const usager = await usagerCourant();
  if (!usager) return refuser('connexion', 401);
  const depart = commencerOauth(usager.id, 'coros', new Date(), process.env);
  if (!depart) return new Response('Introuvable', { status: 404 });
  return Response.redirect(depart.url, 302);
}
