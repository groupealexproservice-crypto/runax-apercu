import { describe, expect, it } from 'vitest';
import {
  checkoutShopify,
  HANDLE_COACHING_SHOPIFY,
  PRIX_COACHING_SHOPIFY_CENTS,
  reglagesCheckoutShopifyManquants,
} from '@/lib/domain/checkout-shopify';
import { PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';

const pret = {
  SHOPIFY_CHECKOUT_ENABLED: 'true',
  SHOPIFY_PRODUIT_PUBLIE: 'true',
  SHOPIFY_PLAN_MENSUEL_VERIFIE: 'true',
  SHOPIFY_STORE_DOMAIN: 'ukgst1-rr.myshopify.com',
  SHOPIFY_VARIANT_ID: '48496758489177',
};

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
    expect(reglagesCheckoutShopifyManquants({})).toEqual([]);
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

  it('refuse d’ouvrir le checkout tant que le plan mensuel n’est pas vérifié', () => {
    expect(
      checkoutShopify({
        SHOPIFY_CHECKOUT_ENABLED: 'true',
        SHOPIFY_PRODUIT_PUBLIE: 'true',
        SHOPIFY_PLAN_MENSUEL_VERIFIE: 'false',
        SHOPIFY_STORE_DOMAIN: 'ukgst1-rr.myshopify.com',
        SHOPIFY_VARIANT_ID: '48496758489177',
      }),
    ).toEqual({ ouvert: false, url: null, raison: 'plan-mensuel-manquant' });
  });

  it('reste fermé même avec tous les réglages préparatoires valides : une variante seule n’est pas un abonnement', () => {
    expect(checkoutShopify(pret)).toEqual({
      ouvert: false,
      url: null,
      raison: 'activation-interdite',
    });
    expect(reglagesCheckoutShopifyManquants(pret)).toEqual([]);
    expect(
      checkoutShopify({
        ...pret,
        SHOPIFY_STORE_DOMAIN: 'https://runax.ca/cart',
      }).raison,
    ).toBe('domaine-manquant');
  });

  it('ne fabrique aucune URL quel que soit le réglage des trois drapeaux', () => {
    for (const checkout of ['false', 'true', ' TRUE '])
      for (const publie of ['false', 'true', ' TRUE '])
        for (const plan of ['false', 'true', ' TRUE ']) {
          const resultat = checkoutShopify({
            ...pret,
            SHOPIFY_CHECKOUT_ENABLED: checkout,
            SHOPIFY_PRODUIT_PUBLIE: publie,
            SHOPIFY_PLAN_MENSUEL_VERIFIE: plan,
          });
          expect(resultat.ouvert).toBe(false);
          expect(resultat.url).toBeNull();
        }
  });
});
