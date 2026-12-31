/**
 * Le webhook Stripe reste fermé tant que le paiement n’est pas ouvert.
 * Un corps, même long, ne doit pas être traité : la route répond 404 avant toute lecture métier.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { POST } = await import('@/app/api/stripe/webhook/route');

const ENV_AVANT = { ...process.env };

afterEach(() => {
  process.env.STRIPE_PAYMENTS_ENABLED = ENV_AVANT.STRIPE_PAYMENTS_ENABLED;
  process.env.STRIPE_SECRET_KEY = ENV_AVANT.STRIPE_SECRET_KEY;
  process.env.STRIPE_WEBHOOK_SECRET = ENV_AVANT.STRIPE_WEBHOOK_SECRET;
  process.env.STRIPE_PRICE_ID_MONTHLY = ENV_AVANT.STRIPE_PRICE_ID_MONTHLY;
});

function poster(corps: string): Promise<Response> {
  return POST(
    new Request('http://localhost/api/stripe/webhook', {
      method: 'POST',
      body: corps,
      headers: { 'stripe-signature': 't=1,v1=00' },
    }),
  );
}

describe('webhook Stripe fermé', () => {
  it('répond 404 tant que le paiement n’est pas ouvert, sans traiter le corps', async () => {
    delete process.env.STRIPE_PAYMENTS_ENABLED;
    const reponse = await poster('{"id":"evt_fictif"}');
    expect(reponse.status).toBe(404);
    expect(await reponse.text()).toBe('Paiement non ouvert');
  });

  it('reste fermé même si les clés sont présentes, tant que le drapeau n’est pas vrai', async () => {
    process.env.STRIPE_PAYMENTS_ENABLED = 'false';
    process.env.STRIPE_SECRET_KEY = 'sk_test_fictif';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_fictif';
    process.env.STRIPE_PRICE_ID_MONTHLY = 'price_fictif';
    const reponse = await poster('x'.repeat(70_000));
    expect(reponse.status).toBe(404);
    expect(await reponse.text()).toBe('Paiement non ouvert');
  });
});
