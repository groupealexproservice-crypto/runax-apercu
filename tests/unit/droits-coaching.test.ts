import { describe, expect, it } from 'vitest';
import { cycleDepuisStatut, droitsCoaching } from '@/lib/domain/droits-coaching';
import { PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';

describe('droits du coaching humain', () => {
  it('garde le prix à 3500 et n’encaisse rien', () => {
    const droits = droitsCoaching({});
    expect(droits.prixHtCents).toBe(PRIX_ABONNEMENT_HT_CENTS);
    expect(droits.prixHtCents).toBe(3500);
    expect(droits.encaissement).toBe(false);
    expect(droits.paiementsOuverts).toBe(false);
    expect(droits.suiviAutorise).toBe(true);
  });

  it('décrit le cycle d’abonnement sans ouvrir de paiement', () => {
    expect(cycleDepuisStatut('aucun')).toBe('aucun');
    expect(cycleDepuisStatut('incomplet')).toBe('en-cours');
    expect(cycleDepuisStatut('actif')).toBe('a-jour');
    expect(cycleDepuisStatut('impaye')).toBe('impaye');
    expect(cycleDepuisStatut('resilie')).toBe('resilie');
  });

  it('ne montre un programme publié que pendant un suivi actif', () => {
    expect(
      droitsCoaching({
        affectation: { statut: 'active' },
        programme: { statut: 'publie' },
      }).programmesVisibles,
    ).toBe(true);
    expect(
      droitsCoaching({
        affectation: { statut: 'proposee' },
        programme: { statut: 'publie' },
      }).programmesVisibles,
    ).toBe(false);
    expect(droitsCoaching({ affectation: { statut: 'active' } }).peutTerminerSuivi).toBe(true);
  });
});
