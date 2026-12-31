import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('challenges réservés au compte', () => {
  it('la liste et la page d’un challenge demandent une session avant toute lecture', () => {
    const liste = readFileSync('app/communaute/challenges/page.tsx', 'utf8');
    const page = readFileSync('app/communaute/challenges/[id]/page.tsx', 'utf8');
    expect(liste).toContain("exigerUsager('/communaute/challenges')");
    expect(page).toContain('exigerUsager(`/communaute/challenges/${id}`)');
    expect(liste.indexOf('exigerUsager')).toBeLessThan(liste.indexOf('challengesVisibles(usager.id)'));
    expect(page.indexOf('exigerUsager')).toBeLessThan(page.indexOf('pageChallenge(usager.id, id)'));
  });
});
