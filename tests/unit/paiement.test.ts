import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { clesPaiementManquantes, paiementPret, statutDepuisStripe } from '@/lib/domain/paiement';
import { verifierDemarrage } from '@/lib/serveur/demarrage';
import { signatureStripeValide } from '@/lib/serveur/signature-stripe';

const SECRET = 'whsec_fictif';

function entete(corps: string, tempsSec: number, secret = SECRET): string {
  const v1 = createHmac('sha256', secret).update(`${tempsSec}.${corps}`).digest('hex');
  return `t=${tempsSec},v1=${v1}`;
}

describe('préparation du paiement', () => {
  it('ne demande aucune clé tant que le paiement est coupé', () => {
    expect(clesPaiementManquantes({})).toEqual([]);
    expect(paiementPret({})).toBe(false);
    expect(paiementPret({ STRIPE_SECRET_KEY: 'sk_test_fictif' })).toBe(false);
  });

  it('exige les trois clés, par leur nom, quand le paiement est demandé', () => {
    expect(clesPaiementManquantes({ STRIPE_PAYMENTS_ENABLED: 'true' })).toEqual([
      'STRIPE_SECRET_KEY',
      'STRIPE_WEBHOOK_SECRET',
      'STRIPE_PRICE_ID_MONTHLY',
    ]);
    expect(
      paiementPret({
        STRIPE_PAYMENTS_ENABLED: 'true',
        STRIPE_SECRET_KEY: 'sk_test_fictif',
        STRIPE_WEBHOOK_SECRET: SECRET,
        STRIPE_PRICE_ID_MONTHLY: 'price_fictif',
      }),
    ).toBe(true);
  });

  it('arrête le démarrage si le paiement est demandé sans ses clés', () => {
    const arreter = vi.fn();
    const journal = { error: vi.fn(), warn: vi.fn() };
    verifierDemarrage({ STRIPE_PAYMENTS_ENABLED: 'true', STRIPE_SECRET_KEY: 'sk_test_fictif' }, arreter, journal);
    expect(arreter).toHaveBeenCalledWith(1);
    const message = String(journal.error.mock.calls[0]?.[0]);
    expect(message).toMatch(/STRIPE_WEBHOOK_SECRET/);
    expect(message).toMatch(/STRIPE_PRICE_ID_MONTHLY/);
    expect(message).not.toContain('sk_test_fictif');
  });
});

describe('signature Stripe', () => {
  const corps = '{"id":"evt_fictif"}';
  const temps = 1_700_000_000;

  it('accepte la signature du corps brut et refuse une autre', () => {
    expect(signatureStripeValide(SECRET, entete(corps, temps), corps, temps * 1000)).toBe(true);
    expect(signatureStripeValide(SECRET, entete(corps, temps), corps + ' ', temps * 1000)).toBe(false);
    expect(signatureStripeValide('autre', entete(corps, temps), corps, temps * 1000)).toBe(false);
    expect(signatureStripeValide(SECRET, entete(corps, temps - 10_000), corps, temps * 1000)).toBe(false);
    expect(signatureStripeValide(SECRET, 'v1=abc', corps, temps * 1000)).toBe(false);
  });
});

describe('statut d’abonnement', () => {
  it('ouvre le coaching pour un abonnement actif et le ferme quand il est résilié', () => {
    expect(statutDepuisStripe('active')).toBe('actif');
    expect(statutDepuisStripe('trialing')).toBe('actif');
    expect(statutDepuisStripe('past_due')).toBe('impaye');
    expect(statutDepuisStripe('canceled')).toBe('resilie');
    expect(statutDepuisStripe('incomplete')).toBe('incomplet');
    expect(statutDepuisStripe('inconnu')).toBeNull();
  });
});
