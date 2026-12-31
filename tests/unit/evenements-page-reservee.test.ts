import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('événements réservés au compte', () => {
  it('la liste et la page d’un événement demandent une session avant toute lecture', () => {
    const liste = readFileSync('app/communaute/evenements/page.tsx', 'utf8');
    const page = readFileSync('app/communaute/evenements/[id]/page.tsx', 'utf8');
    expect(liste).toContain("exigerUsager('/communaute/evenements')");
    expect(page).toContain('exigerUsager(`/communaute/evenements/${id}`)');
    expect(liste.indexOf('exigerUsager')).toBeLessThan(liste.indexOf('evenementsVisibles(usager.id)'));
    expect(page.indexOf('exigerUsager')).toBeLessThan(page.indexOf('pageEvenement(usager.id, id)'));
  });
});
