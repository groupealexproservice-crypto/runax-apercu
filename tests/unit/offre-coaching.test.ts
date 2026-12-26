import { describe, expect, it } from 'vitest';
import { offreCoaching } from '@/lib/domain/offre-coaching';
import { PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';

describe('offre commerciale du coaching', () => {
  it('fixe 35 $ CA HT par mois et n’encaisse rien par défaut', () => {
    const offre = offreCoaching({});
    expect(offre.prixHtCents).toBe(PRIX_ABONNEMENT_HT_CENTS);
    expect(offre.prixHtCents).toBe(3500);
    expect(offre.taxesQuebec.ttcCents).toBe(4024);
    expect(offre.cycle).toBe('mensuel');
    expect(offre.devise).toBe('CAD');
    expect(offre.stripeOuvert).toBe(false);
    expect(offre.shopify.ouvert).toBe(false);
    expect(offre.encaissementPossible).toBe(false);
  });

  it('ne rend pas l’offre encaissable par Shopify même lorsque tous les réglages sont complets', () => {
    const offre = offreCoaching({
      SHOPIFY_CHECKOUT_ENABLED: 'true',
      SHOPIFY_PRODUIT_PUBLIE: 'true',
      SHOPIFY_PLAN_MENSUEL_VERIFIE: 'true',
      SHOPIFY_STORE_DOMAIN: 'boutique.example.test',
      SHOPIFY_VARIANT_ID: '123456789',
    });
    expect(offre.prixHtCents).toBe(3500);
    expect(offre.taxesQuebec.ttcCents).toBe(4024);
    expect(offre.shopify).toEqual({ ouvert: false, url: null, raison: 'activation-interdite' });
    expect(offre.encaissementPossible).toBe(false);
  });
});
