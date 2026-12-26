import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hmacShopifyValide } from '@/lib/serveur/shopify-hmac';

describe('signature des avis Shopify', () => {
  it('accepte seulement le HMAC du corps brut', () => {
    const secret = 'secret_fictif_shopify';
    const corps = '{"id":1}';
    const bon = createHmac('sha256', secret).update(corps, 'utf8').digest('base64');
    expect(hmacShopifyValide(secret, corps, bon)).toBe(true);
    expect(hmacShopifyValide(secret, corps, 'aaaa')).toBe(false);
    expect(hmacShopifyValide('', corps, bon)).toBe(false);
  });
});
