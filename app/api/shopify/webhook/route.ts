import { checkoutShopify } from '@/lib/domain/checkout-shopify';
import { hmacShopifyValide } from '@/lib/serveur/shopify-hmac';

export const runtime = 'nodejs';

/**
 * Avis Shopify. Tant que le checkout n’est pas ouvert, la route n’existe pas.
 * Même ouverte, elle n’active pas le coaching : aucun webhook n’est encore autorisé à le faire.
 */
export async function POST(requete: Request): Promise<Response> {
  if (!checkoutShopify(process.env).ouvert) return new Response('Checkout Shopify fermé', { status: 404 });
  const secret = (process.env.SHOPIFY_WEBHOOK_SECRET ?? '').trim();
  const corps = await requete.text();
  const entete = requete.headers.get('x-shopify-hmac-sha256') ?? '';
  if (secret === '' || !hmacShopifyValide(secret, corps, entete)) {
    return new Response('Signature refusée', { status: 400 });
  }
  return new Response('Avis reçu. Le coaching n’est pas ouvert par cet avis.', { status: 202 });
}
