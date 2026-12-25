import { describe, expect, it } from 'vitest';
import { axeDesJours, axeRond, lignesDe, numeroDuJour, placeSur, pointLePlusProche } from '@/lib/domain/graphe';
import { formaterAllure } from '@/lib/domain/temps';

const texte = String;

describe('géométrie des graphiques du Lab', () => {
  it('place une valeur entre 0 et 1, sans jamais sortir de la zone', () => {
    const axe = { min: 100, max: 200 };
    expect([100, 150, 200, 90, 260].map((valeur) => placeSur(axe, valeur))).toEqual([0, 0.5, 1, 0, 1]);
    expect(placeSur({ min: 5, max: 5 }, 5)).toBe(0.5);
  });

  it('entoure les valeurs de repères ronds, sans en coller une au bord', () => {
    const axe = axeRond([183, 188, 191], texte);
    expect(axe).toEqual({
      min: 182,
      max: 192,
      reperes: [182, 184, 186, 188, 190, 192].map((valeur) => ({ valeur, texte: String(valeur) })),
    });
    expect(axe.min).toBeLessThan(183);
    expect(axe.max).toBeGreaterThan(191);
  });

  it('garde une seule valeur au milieu de son axe', () => {
    const axe = axeRond([52.4], texte);
    expect(axe.min).toBeLessThan(52.4);
    expect(axe.max).toBeGreaterThan(52.4);
    expect(axe.reperes.length).toBeGreaterThan(2);
    expect(axe.reperes.every(({ texte: ecrit }) => ecrit.length < 6)).toBe(true);
  });

  it('gradue une allure en secondes qui se lisent', () => {
    const axe = axeRond([251, 268, 301], formaterAllure, { temps: true });
    expect(axe.reperes.map((repere) => repere.texte)).toEqual([
      '4:00 /km',
      '4:15 /km',
      '4:30 /km',
      '4:45 /km',
      '5:00 /km',
      '5:15 /km',
    ]);
  });

  it('place les dates et n’en écrit que quelques-unes, jamais l’une sur l’autre', () => {
    const dates = ['2026-01-05', '2026-01-08', '2026-05-01', '2026-09-12', '2026-12-20', '2026-12-24'];
    const axe = axeDesJours(dates, texte);
    expect(axe.reperes.map((repere) => repere.texte)).toEqual(['2026-01-05', '2026-09-12']);
    expect(axe.min).toBeLessThan(numeroDuJour('2026-01-05'));
    expect(axe.max).toBeGreaterThan(numeroDuJour('2026-12-24'));
    expect(axeDesJours(['2026-03-01'], texte).reperes).toHaveLength(1);
  });

  it('ne relie que des points qui se comparent, dans l’ordre', () => {
    const point = (x: number, groupe?: string) => ({ x, y: x, nature: 'mesuree' as const, texte: '', groupe });
    const lignes = lignesDe({ nom: '', points: [point(3, 'a'), point(1, 'a'), point(2, 'b'), point(4), point(5)] });
    expect(lignes.map((ligne) => ligne.map(({ x }) => x))).toEqual([[1, 3]]);
  });

  it('trouve le point le plus proche à l’œil, dans une zone large comme dans une zone haute', () => {
    const places = [
      { gauche: 0.1, haut: 0.5 },
      { gauche: 0.3, haut: 0.1 },
    ];
    // Zone trois fois plus large que haute : le second point est plus loin en largeur qu'il n'y paraît.
    expect(pointLePlusProche(places, 0.18, 0.2, 3)).toBe(1);
    expect(pointLePlusProche(places, 0.12, 0.2, 3)).toBe(0);
    expect(pointLePlusProche([], 0.5, 0.5, 1)).toBeNull();
  });
});
