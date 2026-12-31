import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { paiementPret } from '@/lib/domain/paiement';
import { textesCoaching } from '@/lib/i18n/textes/coaching';

describe('coaching sans paiement ouvert', () => {
  it('la page demande une session, et le paiement reste fermé sans configuration', () => {
    const page = readFileSync('app/mon-espace/coaching/page.tsx', 'utf8');
    expect(page).toContain("exigerUsager('/mon-espace/coaching')");
    expect(page).toContain('paiementPret(process.env)');
    expect(paiementPret({})).toBe(false);
  });

  it('dit que le paiement n’est pas ouvert, en français et en anglais', () => {
    expect(textesCoaching.fr.paiementFerme).toMatch(/paiement n’est pas encore ouvert/);
    expect(textesCoaching.en.paiementFerme).toMatch(/Payment is not open yet/);
  });
});
