import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abonnementDe, abonnementsPourSuivi, appliquerEvenementPaiement } from '@/lib/serveur/abonnement';
import {
  accorderRoleCoach,
  coachingDeAthlete,
  estCoach,
  programmesPubliesPour,
  proposerAffectation,
  repondreAProposition,
} from '@/lib/serveur/coaching';
import { filPour } from '@/lib/serveur/suivi';
import { insererUsagers, stockageJsonDeTest, usagerDeTest } from '../partages/stockages';

beforeEach(() => {
  for (const cle of [
    'STRIPE_PAYMENTS_ENABLED',
    'SHOPIFY_CHECKOUT_ENABLED',
    'SHOPIFY_PRODUIT_PUBLIE',
    'SHOPIFY_PLAN_MENSUEL_VERIFIE',
  ]) {
    vi.stubEnv(cle, 'false');
  }
});
afterEach(() => vi.unstubAllEnvs());

describe('simulation locale : facturation et relation humaine sont distinctes', () => {
  it('simule les statuts sans ouvrir un droit coach ni contourner l’accord de l’athlète', async () => {
    const base = await stockageJsonDeTest();
    try {
      await insererUsagers(base.stockage, ...['equipe', 'coach', 'athlete', 'tiers'].map((id) => usagerDeTest(id)));
      const options = { stockage: base.stockage, maintenant: new Date('2026-12-26T12:00:00Z') };
      const equipe = { usagerId: 'equipe', estAdmin: true };
      const paiement = {
        id: 'evt_simulation_payee',
        type: 'checkout.session.completed',
        created: 1_700_000_100,
        data: {
          object: {
            metadata: { usagerId: 'athlete' },
            customer: 'cus_fictif',
            subscription: 'sub_fictif',
            payment_status: 'paid',
          },
        },
      };
      // Appel direct au dépôt local : aucun webhook ni fournisseur, aucun drapeau ouvert.
      expect(await appliquerEvenementPaiement(paiement, options)).toBe('applique');
      expect(await appliquerEvenementPaiement(paiement, options)).toBe('deja-vu');
      expect((await abonnementDe('athlete', options))?.statut).toBe('actif');
      expect(await abonnementDe('tiers', options)).toBeNull();
      expect(await coachingDeAthlete('athlete', options)).toEqual({ propositions: [], actifs: [] });
      expect(await estCoach('athlete', options)).toBe(false);
      expect(await programmesPubliesPour('athlete', options)).toEqual([]);
      expect(await filPour('athlete', 'coach', options)).toBeNull();

      await accorderRoleCoach(equipe, 'test-coach', options);
      await proposerAffectation(equipe, { coachPseudo: 'test-coach', athletePseudo: 'test-athlete' }, options);
      const affectation = (await coachingDeAthlete('athlete', options)).propositions[0];
      expect(affectation).toMatchObject({ statut: 'proposee' });
      expect((await coachingDeAthlete('athlete', options)).actifs).toEqual([]);
      expect(await filPour('athlete', 'coach', options)).toBeNull();
      if (!affectation) throw new Error('Une proposition était attendue.');

      // Impayé puis résiliation synthétiques, imputés au seul compte connu.
      expect(
        await appliquerEvenementPaiement(
          {
            id: 'evt_simulation_impayee',
            type: 'invoice.payment_failed',
            created: 1_700_000_200,
            data: { object: { customer: 'cus_fictif', subscription: 'sub_fictif' } },
          },
          options,
        ),
      ).toBe('applique');
      expect((await abonnementDe('athlete', options))?.statut).toBe('impaye');
      expect(
        await appliquerEvenementPaiement(
          {
            id: 'evt_simulation_resiliee',
            type: 'customer.subscription.deleted',
            created: 1_700_000_300,
            data: { object: { id: 'sub_fictif', customer: 'cus_fictif', status: 'canceled' } },
          },
          options,
        ),
      ).toBe('applique');
      expect((await abonnementDe('athlete', options))?.statut).toBe('resilie');
      expect(await abonnementDe('tiers', options)).toBeNull();
      const suivi = await abonnementsPourSuivi({ usagerId: 'equipe', estAdmin: true }, options);
      expect(suivi).toEqual([
        expect.objectContaining({ usagerId: 'athlete', pseudo: 'test-athlete', statut: 'resilie', clientConnu: true }),
      ]);
      expect(JSON.stringify(suivi)).not.toContain('cus_fictif');
      expect(JSON.stringify(suivi)).not.toContain('sub_fictif');
      await expect(abonnementsPourSuivi({ usagerId: 'athlete', estAdmin: false }, options)).rejects.toThrow('équipe');

      // Le refus de l’athlète est toujours effectif, indépendamment des statuts de facturation.
      await repondreAProposition('athlete', affectation.id, false, options);
      expect(await coachingDeAthlete('athlete', options)).toEqual({ propositions: [], actifs: [] });
      expect(await programmesPubliesPour('athlete', options)).toEqual([]);
      expect(await filPour('athlete', 'coach', options)).toBeNull();
    } finally {
      await base.fermer();
    }
  });
});
