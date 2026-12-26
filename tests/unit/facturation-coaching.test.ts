import { describe, expect, it } from 'vitest';
import { brouillonFactureCoaching } from '@/lib/domain/facturation-coaching';

describe('brouillon de facture du coaching', () => {
  it('reste non émis, sans numéro, à 35 $ HT et 40,24 $ TTC au Québec', () => {
    const facture = brouillonFactureCoaching({});
    expect(facture.numero).toBeNull();
    expect(facture.statut).toBe('non-emise');
    expect(facture.encaisse).toBe(false);
    expect(facture.htCents).toBe(3500);
    expect(facture.tpsCents).toBe(175);
    expect(facture.tvqCents).toBe(349);
    expect(facture.ttcCents).toBe(4024);
    expect(facture.raison).toBe('paiements-fermes');
  });
});
