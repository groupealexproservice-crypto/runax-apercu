/** Dates en bref des graphiques et des tableaux : assez courtes pour un téléphone, sans jamais prêter à confusion. */
import { describe, expect, it } from 'vitest';
import { formaterJourBref, formaterPeriodeBreve } from '@/lib/domain/validation';

const lisible = (texte: string) => texte.replace(/\s/g, ' ');

describe('dates en bref', () => {
  it('écrit le jour et le mois, l’année seulement si elle est demandée', () => {
    expect(lisible(formaterJourBref('2026-10-02', 'fr'))).toBe('2 oct.');
    expect(lisible(formaterJourBref('2026-10-02', 'fr', true))).toBe('2 oct. 2026');
    expect(lisible(formaterJourBref('2026-10-02', 'en'))).toBe('Oct 2');
    // Premier du mois, comme sur le reste du site.
    expect(lisible(formaterJourBref('2026-11-01', 'fr'))).toBe('1er nov.');
  });

  it('écrit une période sans répéter le mois ni l’année qui ne changent pas', () => {
    expect(lisible(formaterPeriodeBreve('2026-10-26', '2026-11-22', 'fr'))).toBe('26 oct. – 22 nov. 2026');
    expect(lisible(formaterPeriodeBreve('2026-10-05', '2026-10-25', 'fr'))).toBe('5–25 oct. 2026');
    expect(lisible(formaterPeriodeBreve('2026-12-21', '2027-01-03', 'en'))).toBe('Dec 21, 2026–Jan 3, 2027');
  });

  it('rend telle quelle une date illisible, sans en inventer une', () => {
    expect(formaterJourBref('hier', 'fr')).toBe('hier');
    expect(formaterPeriodeBreve('2026-10-05', '', 'fr')).toBe('2026-10-05 – ');
  });
});
