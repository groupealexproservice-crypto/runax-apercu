/**
 * Webhook Stripe : fermé sans paiement, signature exigée, corps trop long refusé sans tout lire.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signer } from '@/lib/serveur/signature';

const SECRET = 'whsec_test_0123456789_0123456789';
const etat = vi.hoisted(() => ({ recus: [] as unknown[] }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/config', () => ({
  config: { stripe: { webhookSecret: 'whsec_test_0123456789_0123456789' } },
}));
vi.mock('@/lib/serveur/abonnement', () => ({
  appliquerEvenementPaiement: async (brut: unknown) => {
    etat.recus.push(brut);
    return 'applique';
  },
}));
vi.mock('@/lib/serveur/commerce', () => ({
  appliquerAvisCommerce: async () => undefined,
}));

const { POST } = await import('@/app/api/stripe/webhook/route');

const CORPS = JSON.stringify({ id: 'evt_test', type: 'ping' });

function envoyer(corps: BodyInit, signature: string | null): Promise<Response> {
  return POST(
    new Request('http://localhost/api/stripe/webhook', {
      method: 'POST',
      body: corps,
      headers: signature === null ? {} : { 'stripe-signature': signature },
      duplex: 'half',
    } as RequestInit),
  );
}

beforeEach(() => {
  etat.recus = [];
  vi.stubEnv('STRIPE_PAYMENTS_ENABLED', 'true');
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_fictif');
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET);
  vi.stubEnv('STRIPE_PRICE_ID_MONTHLY', 'price_test');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('webhook Stripe', () => {
  it('sans paiement ouvert, la route n’existe pas', async () => {
    vi.stubEnv('STRIPE_PAYMENTS_ENABLED', 'false');
    expect((await envoyer(CORPS, signer(SECRET, CORPS, Date.now()))).status).toBe(404);
    expect(etat.recus).toEqual([]);
  });

  it('refuse une signature absente ou fausse', async () => {
    expect((await envoyer(CORPS, null)).status).toBe(400);
    expect((await envoyer(CORPS, signer('autre-secret-0123456789-0123456789', CORPS, Date.now()))).status).toBe(400);
    expect(etat.recus).toEqual([]);
  });

  it('refuse un corps trop long sans le lire en entier', async () => {
    let envoyes = 0;
    const sansFin = new ReadableStream<Uint8Array>({
      pull(flux) {
        envoyes += 1;
        if (envoyes > 1000) flux.close();
        else flux.enqueue(new Uint8Array(16 * 1024));
      },
    });
    expect((await envoyer(sansFin, signer(SECRET, CORPS, Date.now()))).status).toBe(413);
    expect(envoyes).toBeLessThan(10);
    expect(etat.recus).toEqual([]);
  });
});
