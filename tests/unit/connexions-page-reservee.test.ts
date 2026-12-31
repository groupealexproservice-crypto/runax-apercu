import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('connexions réservées au compte', () => {
  it('la page demande une session avant de lire les connexions de la personne', () => {
    const page = readFileSync('app/mon-espace/connexions/page.tsx', 'utf8');
    expect(page).toContain("exigerUsager('/mon-espace/connexions')");
    expect(page.indexOf('exigerUsager')).toBeLessThan(page.indexOf('etatConnexions(usager.id)'));
  });
});
