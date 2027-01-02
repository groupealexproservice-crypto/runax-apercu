import { partenaireOuvert } from '@/lib/integrations/partenaires';

export const runtime = 'nodejs';

/**
 * Retour OAuth COROS. L’échange de jeton et l’identifiant de compte dépendent du portail partenaire.
 * En attente de l’accès partenaire : aucun point de terminaison n’est inventé ici.
 */
export async function GET(): Promise<Response> {
  if (!partenaireOuvert('coros', process.env)) return new Response('Introuvable', { status: 404 });
  return new Response('En attente de l’accès partenaire', { status: 503 });
}
