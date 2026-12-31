import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Académie réservée au compte', () => {
  it('la liste et le quiz demandent une session avant de lire les bilans ou les essais', () => {
    const liste = readFileSync('app/mon-espace/academie/page.tsx', 'utf8');
    const quiz = readFileSync('app/mon-espace/academie/[module]/page.tsx', 'utf8');
    expect(liste).toContain("exigerUsager('/mon-espace/academie')");
    expect(quiz).toContain('exigerUsager(moduleParId(moduleId) ? `${ACADEMIE}/${moduleId}` : ACADEMIE)');
    expect(liste.indexOf('exigerUsager')).toBeLessThan(liste.indexOf('bilansDesQuiz(usager.id)'));
    expect(quiz.indexOf('exigerUsager')).toBeLessThan(quiz.indexOf('lireQuiz(usager.id, moduleId, langue)'));
  });
});
