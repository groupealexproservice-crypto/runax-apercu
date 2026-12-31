import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { textesRecuperation } from '@/lib/i18n/textes/recuperation';

describe('récupération réservée au compte', () => {
  it('la page demande une session avant de lire les bilans', () => {
    const page = readFileSync('app/mon-espace/recuperation/page.tsx', 'utf8');
    expect(page).toContain("exigerUsager('/mon-espace/recuperation')");
    expect(page.indexOf('exigerUsager')).toBeLessThan(page.indexOf('lireTendance(usager.id, periode)'));
  });

  it('dit que les bilans restent à la personne, sans montre, en français et en anglais', () => {
    expect(textesRecuperation.fr.lead).toMatch(/lisible que par vous/);
    expect(textesRecuperation.en.lead).toMatch(/Only you can read this page/);
    expect(textesRecuperation.fr.savoir.points.join(' ')).toMatch(/Aucune montre n’alimente ces bilans/);
    expect(textesRecuperation.en.savoir.points.join(' ')).toMatch(/No watch feeds these check-ins/);
    expect(textesRecuperation.fr.savoir.points.join(' ')).toMatch(/aucun diagnostic/);
    expect(textesRecuperation.en.savoir.points.join(' ')).toMatch(/no diagnosis/);
  });
});
