import { paiementPret } from '@/lib/domain/paiement';
import { appliquerEvenementPaiement } from '@/lib/serveur/abonnement';
import { config } from '@/lib/config';
import { signatureStripeValide } from '@/lib/serveur/signature-stripe';

export const runtime = 'nodejs';

/** Avis Stripe. Sans paiement ouvert, la route n'existe pas : aucun événement n'est accepté. */
export async function POST(requete: Request): Promise<Response> {
  if (!paiementPret(process.env)) return new Response('Paiement non ouvert', { status: 404 });
  const secret = config.stripe.webhookSecret;
  const corps = await requete.text();
  const entete = requete.headers.get('stripe-signature') ?? '';
  if (secret === undefined || !signatureStripeValide(secret, entete, corps, Date.now())) {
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
  return new Response('ok');
}
