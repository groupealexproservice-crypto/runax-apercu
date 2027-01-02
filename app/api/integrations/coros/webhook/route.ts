import { lireCorpsBorne } from '@/lib/serveur/corps-requete';
import { recevoirWebhookPartenaire } from '@/lib/integrations/webhook';
import { partenaireOuvert } from '@/lib/integrations/partenaires';

export const runtime = 'nodejs';

/** Push COROS. Fermé par défaut. Les en-têtes officiels attendent l’accès partenaire. */
export async function POST(requete: Request): Promise<Response> {
  if (!partenaireOuvert('coros', process.env)) return new Response('Introuvable', { status: 404 });
  const corps = await lireCorpsBorne(requete);
  if (corps === null) return new Response('Corps trop long', { status: 413 });
  const signature = requete.headers.get('x-connecteur-signature') ?? '';
  const resultat = recevoirWebhookPartenaire('coros', corps, signature, new Date(), [], process.env);
  return new Response(resultat.corps, { status: resultat.statut });
}
