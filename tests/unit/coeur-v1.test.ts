import { describe, expect, it } from 'vitest';
import { alertesFatigue, chargeSeance } from '@/lib/domain/charge';
import { peutEcrireFil, peutLireFil, validerMessage } from '@/lib/domain/messages-coach';
import { validerOnboarding } from '@/lib/domain/onboarding';
import { lireEvenementStripe, paiementPret, statutApresEvenement } from '@/lib/domain/paiement';
import { appliquerEvenementPaiement } from '@/lib/serveur/abonnement';
import { depotsSurDonnees } from '@/lib/serveur/depots/json';
import type { Stockage } from '@/lib/serveur/depots';
import { donneesVides, type UsagerStocke } from '@/lib/serveur/modele';

function stockageMemoire(): Stockage {
  const donnees = donneesVides();
  return {
    type: 'json',
    lire: (action) => action(depotsSurDonnees(donnees)),
    transaction: (action) => action(depotsSurDonnees(donnees)),
    fermer: async () => {},
  };
}

const SAISIE = {
  discipline: 'route',
  objectif: 'Tenir 40 minutes',
  niveau: 'debut',
  volumeHebdoMin: '90',
  disponibilites: 'Mardi',
  historique: 'Début de course.',
};

describe('onboarding coureur', () => {
  it('accepte un profil complet', () => {
    const resultat = validerOnboarding(SAISIE);
    expect(resultat.ok && resultat.valeur.volumeHebdoMin).toBe(90);
  });

  it('refuse une discipline inconnue et un volume hors borne', () => {
    const resultat = validerOnboarding({ ...SAISIE, discipline: 'natation', volumeHebdoMin: '2000' });
    expect(resultat.ok).toBe(false);
  });
});

describe('charge et alertes', () => {
  it('calcule la charge RPE × minutes', () => {
    expect(chargeSeance(8, 3600)).toBe(480);
    expect(chargeSeance(null, 3600)).toBeNull();
    expect(chargeSeance(0, 3600)).toBeNull();
  });

  it('signale deux efforts élevés et une hausse de charge', () => {
    const seances = [
      { date: '2026-12-01', rpe: 5, dureeS: 3600 },
      { date: '2026-12-10', rpe: 8, dureeS: 3600 },
      { date: '2026-12-11', rpe: 9, dureeS: 3600 },
    ];
    const alertes = alertesFatigue(seances, '2026-12-12');
    expect(alertes.map((a) => a.code)).toEqual(['rpe-eleve', 'charge-hausse']);
  });

  it('reste silencieux sans RPE', () => {
    expect(alertesFatigue([{ date: '2026-12-11', rpe: null, dureeS: 3600 }], '2026-12-12')).toEqual([]);
  });
});

describe('messagerie', () => {
  it('isole le fil à l’athlète, au coach ou à l’équipe', () => {
    expect(peutLireFil('athlete', 'athlete', 'coach', false)).toBe(true);
    expect(peutLireFil('coach', 'athlete', 'coach', false)).toBe(true);
    expect(peutLireFil('autre', 'athlete', 'coach', false)).toBe(false);
    expect(peutLireFil('admin', 'athlete', 'coach', true)).toBe(true);
    expect(peutEcrireFil('athlete', 'athlete', 'coach', false, false)).toBe(false);
    expect(peutEcrireFil('admin', 'athlete', 'coach', true, false)).toBe(true);
  });

  it('refuse un message vide', () => {
    expect(validerMessage('   ').ok).toBe(false);
  });
});

describe('abonnement', () => {
  it('ne propose pas le paiement sans le drapeau', () => {
    expect(paiementPret({})).toBe(false);
    expect(paiementPret({ STRIPE_PAYMENTS_ENABLED: 'true' })).toBe(false);
  });

  it('traduit les événements Stripe', () => {
    expect(statutApresEvenement('checkout.session.completed', 'paid')).toBe('actif');
    expect(statutApresEvenement('checkout.session.completed', 'unpaid')).toBe('incomplet');
    expect(statutApresEvenement('invoice.payment_failed', null)).toBe('impaye');
    expect(statutApresEvenement('customer.subscription.deleted', 'canceled')).toBe('resilie');
    expect(statutApresEvenement('customer.subscription.updated', 'past_due')).toBe('impaye');
  });

  it('lit le compte porté par la session', () => {
    const lu = lireEvenementStripe({
      id: 'evt_1',
      type: 'checkout.session.completed',
      data: {
        object: { metadata: { usagerId: 'u1' }, customer: 'cus_1', subscription: 'sub_1', payment_status: 'paid' },
      },
    });
    expect(lu).toMatchObject({ id: 'evt_1', usagerId: 'u1', statutObjet: 'paid' });
  });

  it('applique une fois le même événement', async () => {
    const stockage = stockageMemoire();
    const usager: UsagerStocke = {
      id: 'u1',
      pseudo: 'test-coureur',
      pseudoNormalise: 'test-coureur',
      courriel: 'test-coureur@example.test',
      motDePasse: 'x',
      profilPublic: false,
      biographie: '',
      creeLe: '2026-12-01T00:00:00.000Z',
      politiqueVersion: '1',
      consentementLe: '2026-12-01T00:00:00.000Z',
      courrielVerifieLe: '2026-12-01T00:00:00.000Z',
      langue: 'fr',
      pays: 'CA-QC',
      ageMinimum: 14,
      courrielEnAttente: null,
      courrielEnAttenteLe: null,
      secondFacteurSecret: null,
      secondFacteurCodes: null,
      secondFacteurActiveLe: null,
      secondFacteurDernierPas: null,
    };
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(usager);
    });
    const evenement = {
      id: 'evt_1',
      type: 'checkout.session.completed',
      data: {
        object: { metadata: { usagerId: 'u1' }, customer: 'cus_1', subscription: 'sub_1', payment_status: 'paid' },
      },
    };
    const options = { stockage, maintenant: new Date('2026-12-12T15:00:00.000Z') };
    expect(await appliquerEvenementPaiement(evenement, options)).toBe('applique');
    expect(await appliquerEvenementPaiement(evenement, options)).toBe('deja-vu');
    const lu = await stockage.lire((d) => d.abonnements.de('u1'));
    expect(lu?.statut).toBe('actif');
    const depots = depotsSurDonnees(donneesVides());
    expect(
      await depots.evenementsPaiement.noter({ id: 'evt_x', typeEvenement: 'x', recuLe: '2026-12-12T00:00:00.000Z' }),
    ).toBe(true);
  });
});
