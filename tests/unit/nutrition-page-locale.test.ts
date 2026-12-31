import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { textesOutils } from '@/lib/i18n/textes/outils';

describe('nutrition déclarative, hors du compte', () => {
  it('la page et l’outil ne lisent ni n’écrivent le compte', () => {
    const page = readFileSync('app/outils/nutrition/page.tsx', 'utf8');
    const outil = readFileSync('components/outils/EtiquettesNutrition.tsx', 'utf8');
    for (const source of [page, outil]) {
      expect(source).not.toMatch(/fetch\(|lib\/serveur|lib\/actions|localStorage/);
    }
    expect(outil).toContain('t.note');
    expect(outil).toContain('t.local');
  });

  it('dit qu’aucune valeur n’est envoyée, et qu’une case vide ne compte pas pour zéro', () => {
    expect(textesOutils.fr.nutrition.local).toMatch(/Rien n’est envoyé ni gardé/);
    expect(textesOutils.en.nutrition.local).toMatch(/Nothing is sent/);
    expect(textesOutils.fr.nutrition.aideValeurs).toMatch(/ne compte pas pour zéro/);
    expect(textesOutils.en.nutrition.aideValeurs).toMatch(/does not count as zero/);
    expect(textesOutils.fr.nutrition.lead).toMatch(/pas un diagnostic/);
    expect(textesOutils.en.nutrition.lead).toMatch(/not a diagnosis/);
  });
});
