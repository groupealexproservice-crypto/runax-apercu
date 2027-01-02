import { paiementPret } from '@/lib/domain/paiement';
import { secretWebhookStripe } from '@/lib/domain/cles-stripe';
import { appliquerEvenementPaiement } from '@/lib/serveur/abonnement';
import { appliquerAvisCommerce } from '@/lib/serveur/commerce';
import { config } from '@/lib/config';
import { lireCorpsBorne } from '@/lib/serveur/corps-requete';
import { signatureValide } from '@/lib/serveur/signature';

export const runtime = 'nodejs';

/** Avis Stripe. Sans paiement ouvert, la route n'existe pas : aucun événement n'est accepté. */
export async function POST(requete: Request): Promise<Response> {
  if (!paiementPret(process.env)) return new Response('Paiement non ouvert', { status: 404 });
  const secret = secretWebhookStripe(process.env) ?? config.stripe.webhookSecret;
  const corps = await lireCorpsBorne(requete);
  if (corps === null) return new Response('Corps trop long', { status: 413 });
  const entete = requete.headers.get('stripe-signature') ?? '';
  if (secret === undefined || !signatureValide(secret, entete, corps, Date.now())) {
    return new Response('Signature refusée', { status: 400 });
  }
  let brut: unknown;
  try {
    brut = JSON.parse(corps) as unknown;
  } catch {
    return new Response('Corps illisible', { status: 400 });
  }
  const resultat = await appliquerEvenementPaiement(brut);
  if (resultat === 'illisible') return new Response('Événement illisible', { status: 400 });
  if (resultat === 'applique' || resultat === 'ignore') await appliquerAvisCommerce(brut);
  return new Response('ok');
}
