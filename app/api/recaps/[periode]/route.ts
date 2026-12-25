import { refuser, repondre } from '@/lib/serveur/api-challenges';
import { lireRecap } from '@/lib/serveur/recap';
import { usagerCourant } from '@/lib/serveur/vue';

/** Récap de la personne connectée, et d'elle seule, pour un mois (« 2026-12 ») ou une année (« 2026 »). */
export async function GET(_requete: Request, { params }: { params: Promise<{ periode: string }> }): Promise<Response> {
  const usager = await usagerCourant();
  if (!usager) return refuser('connexion', 401);
  const lu = await lireRecap(usager.id, (await params).periode);
  return lu ? repondre({ recap: lu.recap, challenges: lu.challenges }) : refuser('introuvable', 404);
}
