import { refuser, repondre } from '@/lib/serveur/api-challenges';
import { campagneParAdresse } from '@/lib/serveur/campagnes';
import { usagerCourant } from '@/lib/serveur/vue';

/** La participation de la personne connectée, et d'elle seule ; null si elle n'est pas inscrite. */
export async function GET(_requete: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const usager = await usagerCourant();
  if (!usager) return refuser('connexion', 401);
  // Vue de membre, même pour l'équipe : un brouillon n'a pas de participation.
  const challenge = await campagneParAdresse((await params).slug, { usagerId: usager.id, estAdmin: false });
  return challenge ? repondre({ participation: challenge.moi }) : refuser('introuvable', 404);
}
