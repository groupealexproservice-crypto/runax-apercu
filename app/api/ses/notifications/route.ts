import { lireCorpsBorne } from '@/lib/serveur/corps-requete';
import { traiterNotificationSes } from '@/lib/serveur/notifications-ses';

export const runtime = 'nodejs';

/**
 * Avis SNS d’Amazon SES (rebonds et plaintes). Tant que RUNAX_SES_ACTIF n’est pas true, la route n’existe pas.
 * La signature SNS est vérifiée avant tout traitement.
 */
export async function POST(requete: Request): Promise<Response> {
  const corps = await lireCorpsBorne(requete);
  if (corps === null) return new Response('Corps trop long', { status: 413 });
  let brut: unknown;
  try {
    brut = JSON.parse(corps) as unknown;
  } catch {
    return new Response('Corps illisible', { status: 400 });
  }
  const issue = await traiterNotificationSes(brut);
  if (issue === 'ferme') return new Response('Notifications SES fermées', { status: 404 });
  if (issue === 'illisible') return new Response('Message illisible', { status: 400 });
  if (issue === 'refuse') return new Response('Signature refusée', { status: 400 });
  return new Response('ok');
}
