import { commencerOauth } from '@/lib/integrations/oauth';
import { partenaireOuvert } from '@/lib/integrations/partenaires';
import { refuser } from '@/lib/serveur/api-challenges';
import { usagerCourant } from '@/lib/serveur/vue';

export const runtime = 'nodejs';

/** Départ OAuth Garmin. Fermé par défaut : l’adresse n’existe pas. */
export async function GET(): Promise<Response> {
  if (!partenaireOuvert('garmin', process.env)) return new Response('Introuvable', { status: 404 });
  const usager = await usagerCourant();
  if (!usager) return refuser('connexion', 401);
  const depart = commencerOauth(usager.id, 'garmin', new Date(), process.env);
  if (!depart) return new Response('Introuvable', { status: 404 });
  return Response.redirect(depart.url, 302);
}
