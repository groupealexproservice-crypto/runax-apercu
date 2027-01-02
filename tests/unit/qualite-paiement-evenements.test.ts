/**
 * GROK-49 : lecture des événements de paiement. Aucun appel Stripe réel.
 */
import { describe, expect, it } from 'vitest';
import { lireEvenementStripe, statutApresEvenement, statutDepuisStripe } from '@/lib/domain/paiement';

describe('événements de paiement', () => {
  it('ignore un type d’événement inconnu sans changer l’abonnement', () => {
    expect(statutApresEvenement('customer.created', 'actif')).toBeNull();
    expect(statutApresEvenement('invoice.paid', 'paid')).toBeNull();
  });

  it('un abonnement créé ou mis à jour sans statut ne change rien', () => {
    expect(statutApresEvenement('customer.subscription.updated', null)).toBeNull();
    expect(statutApresEvenement('customer.subscription.created', null)).toBeNull();
  });

  it('paused et incomplete_expired restent fermés ou résiliés', () => {
    expect(statutDepuisStripe('paused')).toBe('incomplet');
    expect(statutDepuisStripe('incomplete_expired')).toBe('resilie');
    expect(statutDepuisStripe('unpaid')).toBe('impaye');
  });

  it('refuse un événement sans identifiant, sans type ou sans objet', () => {
    expect(lireEvenementStripe(null)).toBeNull();
    expect(lireEvenementStripe('evt')).toBeNull();
    expect(lireEvenementStripe({ type: 'checkout.session.completed', data: { object: {} } })).toBeNull();
    expect(lireEvenementStripe({ id: 'evt_1', data: { object: {} } })).toBeNull();
    expect(lireEvenementStripe({ id: 'evt_1', type: 'checkout.session.completed' })).toBeNull();
    expect(lireEvenementStripe({ id: 'evt_1', type: 'checkout.session.completed', data: {} })).toBeNull();
    expect(lireEvenementStripe({ id: '  ', type: 'checkout.session.completed', data: { object: {} } })).toBeNull();
  });

  it('lit une facture impayée et un type générique, sans inventer d’horodatage', () => {
    expect(
      lireEvenementStripe({
        id: 'evt_facture',
        type: 'invoice.payment_failed',
        created: 1_800_000_000,
        data: { object: { customer: 'cus_1', subscription: 'sub_1', metadata: { usagerId: 'u1' } } },
      }),
    ).toMatchObject({
      id: 'evt_facture',
      usagerId: 'u1',
      clientStripe: 'cus_1',
      abonnementStripe: 'sub_1',
      statutObjet: null,
      creeLe: 1_800_000_000,
    });

    expect(
      lireEvenementStripe({
        id: 'evt_autre',
        type: 'customer.created',
        created: 0,
        data: { object: { customer: 'cus_2', metadata: 'pas-un-objet' } },
      }),
    ).toMatchObject({
      id: 'evt_autre',
      usagerId: null,
      clientStripe: 'cus_2',
      abonnementStripe: null,
      creeLe: null,
    });
  });
});
