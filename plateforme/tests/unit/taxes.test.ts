import { describe, expect, it } from 'vitest';
import { calculerTaxes } from '@/domain/taxes';
import { abonnement, detailQuebec } from '@/domain/offre';

describe('taxes du Québec', () => {
  it("donne 40,24 $ TTC pour l'abonnement de 35 $ HT (TPS 1,75 $, TVQ 3,49 $)", () => {
    expect(abonnement.htCents).toBe(3500);
    expect(detailQuebec.lignes).toEqual([
      { code: 'TPS', tauxMillipourcent: 5000, montantCents: 175 },
      { code: 'TVQ', tauxMillipourcent: 9975, montantCents: 349 },
    ]);
    expect(detailQuebec.taxesCents).toBe(524);
    expect(detailQuebec.ttcCents).toBe(4024);
  });

  it('arrondit chaque taxe au cent le plus proche, demi vers le haut', () => {
    // 10,00 $ : TVQ 0,9975 $ -> 1,00 $ ; 1,00 $ : TVQ 0,09975 $ -> 0,10 $
    expect(calculerTaxes(1000, 'CA-QC').lignes[1]?.montantCents).toBe(100);
    expect(calculerTaxes(100, 'CA-QC').lignes[1]?.montantCents).toBe(10);
    // 0,10 $ : TPS 0,005 $ -> 0,01 $ (demi vers le haut)
    expect(calculerTaxes(10, 'CA-QC').lignes[0]?.montantCents).toBe(1);
  });

  it('vaut zéro pour un montant nul', () => {
    expect(calculerTaxes(0, 'CA-QC').ttcCents).toBe(0);
  });

  it('refuse un montant négatif ou fractionnaire', () => {
    expect(() => calculerTaxes(-1, 'CA-QC')).toThrow(RangeError);
    expect(() => calculerTaxes(12.5, 'CA-QC')).toThrow(RangeError);
  });
});
