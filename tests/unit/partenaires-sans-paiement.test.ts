import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';

describe('partenaires sans paiement', () => {
  it('la page publique ne contient ni panier, ni paiement, ni commande', () => {
    const page = readFileSync('app/partenaires/page.tsx', 'utf8');
    expect(page).not.toMatch(/panier|checkout|stripe|paiement|\bcart\b/i);
    expect(textesPartenaires.fr.page.lead).toMatch(/challenge collectif/);
    expect(textesPartenaires.en.page.lead.length).toBeGreaterThan(20);
  });
});
