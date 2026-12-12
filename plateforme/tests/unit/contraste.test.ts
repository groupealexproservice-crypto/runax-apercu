import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Vérifie les contrastes WCAG 2.2 des paires de jetons utilisées dans l'interface. */
const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
const jeton = (nom: string): string => {
  const trouve = css.match(new RegExp(`--${nom}:\\s*(#[0-9a-fA-F]{6})`));
  if (!trouve?.[1]) throw new Error(`Jeton introuvable : ${nom}`);
  return trouve[1];
};
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [x, y] = [luminance(jeton(a)), luminance(jeton(b))].sort((m, n) => n - m) as [
    number,
    number,
  ];
  return (x + 0.05) / (y + 0.05);
};

describe('contrastes des jetons', () => {
  const texte: [string, string][] = [
    ['craie', 'graphite'],
    ['craie', 'graphite-2'],
    ['craie', 'graphite-3'],
    ['craie-2', 'graphite'],
    ['craie-2', 'graphite-2'],
    ['gris', 'graphite'],
    ['gris', 'graphite-2'],
    ['gris', 'graphite-3'],
    ['signal', 'graphite'],
    ['signal', 'graphite-2'],
    ['graphite', 'signal'],
    ['graphite', 'craie'],
    ['encre-signal', 'craie'],
    ['gris-craie', 'craie'],
  ];
  it.each(texte)('texte %s sur %s atteint 4,5:1', (avant, fond) => {
    expect(contraste(avant, fond)).toBeGreaterThanOrEqual(4.5);
  });

  it('les bordures de contrôles atteignent 3:1 (critère 1.4.11)', () => {
    expect(contraste('bord-champ', 'graphite')).toBeGreaterThanOrEqual(3);
    expect(contraste('bord-champ', 'graphite-3')).toBeGreaterThanOrEqual(3);
  });

  it("interdit la craie sur l'orange", () => {
    expect(contraste('craie', 'signal')).toBeLessThan(4.5);
  });
});
