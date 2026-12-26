import { describe, expect, it } from 'vitest';
import { checkoutShopify, HANDLE_COACHING_SHOPIFY, PRIX_COACHING_SHOPIFY_CENTS } from '@/lib/domain/checkout-shopify';
import { PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';

describe('checkout Shopify du coaching', () => {
  it('reste fermé par défaut, même si un domaine est connu', () => {
    expect(HANDLE_COACHING_SHOPIFY).toBe('benex-coaching-humain-personnalise');
    expect(PRIX_COACHING_SHOPIFY_CENTS).toBe(PRIX_ABONNEMENT_HT_CENTS);
    expect(checkoutShopify({})).toEqual({ ouvert: false, url: null, raison: 'coupe' });
    expect(
      checkoutShopify({
        SHOPIFY_STORE_DOMAIN: 'ukgst1-rr.myshopify.com',
        SHOPIFY_VARIANT_ID: '48496758489177',
      }),
    ).toMatchObject({ ouvert: false, raison: 'coupe' });
  });

  it('refuse d’ouvrir le checkout tant que le produit est déclaré brouillon', () => {
    expect(
      checkoutShopify({
        SHOPIFY_CHECKOUT_ENABLED: 'true',
        SHOPIFY_PRODUIT_PUBLIE: 'false',
        SHOPIFY_STORE_DOMAIN: 'ukgst1-rr.myshopify.com',
        SHOPIFY_VARIANT_ID: '48496758489177',
      }),
    ).toEqual({ ouvert: false, url: null, raison: 'produit-brouillon' });
  });

  it('n’ouvre le panier que si le drapeau, la publication, le domaine et la variante sont posés', () => {
    expect(
      checkoutShopify({
        SHOPIFY_CHECKOUT_ENABLED: 'true',
        SHOPIFY_PRODUIT_PUBLIE: 'true',
        SHOPIFY_STORE_DOMAIN: 'ukgst1-rr.myshopify.com',
        SHOPIFY_VARIANT_ID: '48496758489177',
      }),
    ).toEqual({
      ouvert: true,
      url: 'https://ukgst1-rr.myshopify.com/cart/48496758489177:1',
      raison: 'pret',
    });
    expect(
      checkoutShopify({
        SHOPIFY_CHECKOUT_ENABLED: 'true',
        SHOPIFY_PRODUIT_PUBLIE: 'true',
        SHOPIFY_STORE_DOMAIN: 'https://runax.ca/cart',
        SHOPIFY_VARIANT_ID: '48496758489177',
      }).raison,
    ).toBe('domaine-manquant');
  });
});
