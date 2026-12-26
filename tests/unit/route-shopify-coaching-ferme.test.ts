import { createHmac, randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/shopify/webhook/route';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('webhook Shopify, canal non autorisé', () => {
  it.each([false, true])('répond 404 même avec une signature valide (activation demandée : %s)', async (activation) => {
    const secret = randomBytes(32).toString('hex');
    const valeurs = {
      SHOPIFY_CHECKOUT_ENABLED: String(activation),
      SHOPIFY_PRODUIT_PUBLIE: 'true',
      SHOPIFY_PLAN_MENSUEL_VERIFIE: 'true',
      SHOPIFY_STORE_DOMAIN: 'boutique.example.test',
      SHOPIFY_VARIANT_ID: '123456789',
      SHOPIFY_WEBHOOK_SECRET: secret,
    };
    for (const [cle, valeur] of Object.entries(valeurs)) vi.stubEnv(cle, valeur);
    const corps = JSON.stringify({ id: 'test', topic: 'orders/paid', customer: { id: 'test' } });
    const requete = new Request('http://localhost/api/shopify/webhook', {
      method: 'POST',
      headers: { 'x-shopify-hmac-sha256': createHmac('sha256', secret).update(corps).digest('base64') },
      body: corps,
    });
    const lire = vi.spyOn(requete, 'text');
    const reseau = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('réseau interdit dans ce test'));
    const reponse = await POST(requete);
    expect(reponse.status).toBe(404);
    expect(await reponse.text()).toBe('Checkout Shopify fermé');
    expect(lire).not.toHaveBeenCalled();
    expect(reseau).not.toHaveBeenCalled();
  });
});
