import { describe, expect, it } from 'vitest';
import { catalogueOffres, PRIX_OFFRES_HT_CENTS } from '@/lib/domain/catalogue-offres';
import { calculerProrata, totauxRevenus } from '@/lib/domain/facturation-abonnement';
import { decisionDroit, forfaitAccorde } from '@/lib/domain/permissions-forfait';
import { PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';
import { checkoutShopify } from '@/lib/domain/checkout-shopify';
import { clesPaiementManquantes, paiementPret } from '@/lib/domain/paiement';
import { cleStripeLivePresente } from '@/lib/domain/cles-stripe';
import { verifierDemarrage } from '@/lib/serveur/demarrage';
import { vi } from 'vitest';

describe('catalogue des quatre offres', () => {
  it('fixe les prix confirmés, taxes du Québec à part, 35 $ conservé', () => {
    expect(PRIX_OFFRES_HT_CENTS).toEqual({ free: 0, plus: 1499, performance: 2999, 'human-coach': 3500 });
    expect(PRIX_ABONNEMENT_HT_CENTS).toBe(3500);
    const offres = catalogueOffres();
    expect(offres.map((o) => o.prixHtCents)).toEqual([0, 1499, 2999, 3500]);
    expect(offres[1]?.taxesQuebec).toEqual({ htCents: 1499, tpsCents: 75, tvqCents: 150, ttcCents: 1724 });
    expect(offres[3]?.taxesQuebec.ttcCents).toBe(4024);
  });
});

describe('matrice de permissions', () => {
  it('n’accorde le coaching humain qu’au forfait HUMAN COACH', () => {
    expect(forfaitAccorde('free', 'coaching-humain')).toBe(false);
    expect(forfaitAccorde('plus', 'performance-lab')).toBe(false);
    expect(forfaitAccorde('performance', 'performance-lab')).toBe(true);
    expect(forfaitAccorde('human-coach', 'coaching-humain')).toBe(true);
  });

  it('applique la matrice côté serveur dès que les paiements sont prêts', () => {
    const env = {
      STRIPE_PAYMENTS_ENABLED: 'true',
      STRIPE_SECRET_KEY: 'sk_test_fictif',
      STRIPE_WEBHOOK_SECRET: 'whsec_fictif',
      STRIPE_PRICE_ID_MONTHLY: 'price_fictif',
    };
    expect(decisionDroit({ env, statut: 'actif', forfait: 'plus', droit: 'performance-lab' }).autorise).toBe(false);
    expect(decisionDroit({ env, statut: 'actif', forfait: 'performance', droit: 'performance-lab' }).autorise).toBe(
      true,
    );
    expect(decisionDroit({ env: {}, statut: 'aucun', droit: 'performance-lab' }).autorise).toBe(true);
  });
});

describe('facturation', () => {
  it('calcule un prorata et un tableau de revenus vide par défaut', () => {
    const prorata = calculerProrata({ de: 'plus', vers: 'performance', joursRestants: 15, joursPeriode: 30 });
    expect(prorata.netHtCents).toBe(750);
    expect(totauxRevenus([], [])).toEqual({
      facturesPayees: 0,
      htCents: 0,
      tpsCents: 0,
      tvqCents: 0,
      ttcCents: 0,
      rembourseCents: 0,
      netTtcCents: 0,
    });
  });
});

describe('verrous Stripe et Shopify', () => {
  it('lit les clés RUNAX_STRIPE_* et refuse une clé live tant que les paiements sont fermés', () => {
    expect(
      paiementPret({
        STRIPE_PAYMENTS_ENABLED: 'true',
        RUNAX_STRIPE_SECRET_KEY: 'sk_test_fictif',
        RUNAX_STRIPE_WEBHOOK_SECRET: 'whsec_fictif',
        RUNAX_STRIPE_PRICE_ID_HUMAN_COACH: 'price_fictif',
      }),
    ).toBe(true);
    expect(clesPaiementManquantes({ STRIPE_PAYMENTS_ENABLED: 'true' })).toEqual([
      'STRIPE_SECRET_KEY',
      'STRIPE_WEBHOOK_SECRET',
      'STRIPE_PRICE_ID_MONTHLY',
    ]);
    expect(cleStripeLivePresente({ STRIPE_SECRET_KEY: ['sk', 'live', 'interdit'].join('_') })).toBe(true);
    const arreter = vi.fn();
    const journal = { error: vi.fn(), warn: vi.fn() };
    verifierDemarrage(
      { STRIPE_PAYMENTS_ENABLED: 'false', STRIPE_SECRET_KEY: ['sk', 'live', 'interdit'].join('_') },
      arreter,
      journal,
    );
    expect(arreter).toHaveBeenCalledWith(1);
    expect(String(journal.error.mock.calls[0]?.[0])).toMatch(/live/);
    expect(
      checkoutShopify({
        SHOPIFY_CHECKOUT_ENABLED: 'true',
        SHOPIFY_PRODUIT_PUBLIE: 'true',
        SHOPIFY_PLAN_MENSUEL_VERIFIE: 'true',
        SHOPIFY_STORE_DOMAIN: 'ukgst1-rr.myshopify.com',
        SHOPIFY_VARIANT_ID: '48496758489177',
      }),
    ).toEqual({ ouvert: false, url: null, raison: 'activation-interdite' });
  });
});
