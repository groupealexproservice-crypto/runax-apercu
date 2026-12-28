import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COULEUR_BARRE, type Theme } from '@/lib/theme';
import { composantes, contraste } from '../contraste';

/**
 * Palette minérale, graphite et cobalt (app/styles/base.css). Les contrastes sont calculés sur les valeurs écrites, dans
 * les deux thèmes : 4,5 pour un texte (WCAG 2.2, 1.4.3), 3 pour ce qui se reconnaît à sa couleur (1.4.11).
 */
const BASE = readFileSync('app/styles/base.css', 'utf8');

function jetonsDe(selecteur: string): Record<string, string> {
  const debut = BASE.indexOf(`${selecteur} {`);
  const bloc = BASE.slice(debut, BASE.indexOf('\n}', debut));
  return Object.fromEntries(
    [...bloc.matchAll(/^\s+--([\w-]+):\s*([^;]+);/gm)].map(([, nom = '', valeur = '']) => [nom, valeur]),
  );
}

const SOMBRE = jetonsDe(':root');
const THEMES: Record<Theme, Record<string, string>> = {
  sombre: SOMBRE,
  clair: { ...SOMBRE, ...jetonsDe("html[data-theme='clair']") },
};

/** Couleur d'un jeton, posée sur un fond si elle est translucide. */
function couleur(theme: Theme, jeton: string, fond?: string): string {
  const valeur = THEMES[theme][jeton] ?? '';
  if (/^#[0-9a-f]{6}$/.test(valeur)) return valeur;
  const [r, v, b, opacite] = (/^rgba\(([^)]+)\)$/.exec(valeur)?.[1] ?? '').split(',').map(Number);
  if (r === undefined || v === undefined || b === undefined || opacite === undefined || fond === undefined) {
    throw new Error(`--${jeton} (${theme}) : « ${valeur} » n'est pas une couleur mesurable ici.`);
  }
  const dessous = composantes(fond);
  const melange = [r, v, b].map((canal, i) => Math.round(canal * opacite + (dessous[i] ?? 0) * (1 - opacite)));
  return `#${melange.map((canal) => canal.toString(16).padStart(2, '0')).join('')}`;
}

const FONDS = ['graphite', 'graphite-0', 'graphite-1', 'graphite-2', 'graphite-3'];
const TEXTES = ['chalk', 'ink', 'texte-doux', 'muted', 'muted-2', 'accroche', 'accent-ink', 'warn', 'ok', 'erreur'];

/** [texte, fond, ce qui se trouve sous un fond translucide] */
const LISIBLES: readonly (readonly [string, string, string?])[] = [
  ...FONDS.flatMap((fond) => [
    ...TEXTES.map((texte) => [texte, fond] as const),
    ...['accent-soft', 'warn-soft', 'ok-soft', 'erreur-soft'].flatMap((voile) => [
      [voile === 'accent-soft' ? 'accent-ink' : voile.replace('-soft', ''), voile, fond] as const,
      ['chalk', voile, fond] as const,
      ['texte-doux', voile, fond] as const,
    ]),
  ]),
  ['sur-accent', 'accent'],
  ['sur-accent', 'accent-vif'],
  ['inverse-text', 'inverse'],
  ...['bande', 'bande-carte'].flatMap((fond) => [
    ...['bande-texte', 'ink-muted', 'bande-accent', 'bande-warn'].map((texte) => [texte, fond] as const),
    ['bande-accent', 'bande-accent-soft', fond] as const,
    ['bande-texte', 'bande-accent-soft', fond] as const,
  ]),
  ...['nuit-texte', 'nuit-doux', 'nuit-muted', 'nuit-accent'].map((texte) => [texte, 'nuit'] as const),
  ['nuit-accent', 'nuit-accent-soft', 'nuit'],
  ...['vert', 'orange', 'bleu'].map((teinte) => [`${teinte}-texte`, `${teinte}-fond`] as const),
];

/** Barres, courbes, repère de la page ouverte, contour d'un champ : la couleur seule doit suffire à les voir. */
const RECONNAISSABLES: readonly (readonly [string, string])[] = [
  ...FONDS.map((fond) => ['accent', fond] as const),
  ['accent', 'nuit'],
  ...FONDS.slice(0, 4).map((fond) => ['champ', fond] as const),
];

const trop = (paires: readonly (readonly [string, string, string?])[], theme: Theme, minimum: number) =>
  paires.flatMap(([devant, fond, dessous]) => {
    const pose = couleur(theme, fond, dessous === undefined ? undefined : couleur(theme, dessous));
    const mesure = contraste(couleur(theme, devant), pose);
    return mesure >= minimum ? [] : [`--${devant} sur --${fond} : ${mesure.toFixed(2)}`];
  });

describe('palette', () => {
  it.each(['sombre', 'clair'] as const)('thème %s : chaque texte tient 4,5 contre 1 sur son fond', (theme) => {
    expect(LISIBLES.length).toBeGreaterThan(100);
    expect(trop(LISIBLES, theme, 4.5)).toEqual([]);
  });

  it.each(['sombre', 'clair'] as const)('thème %s : barres, repères et champs tiennent 3 contre 1', (theme) => {
    expect(trop(RECONNAISSABLES, theme, 3)).toEqual([]);
  });

  it('la barre du navigateur prend la couleur du haut de la page', () => {
    for (const theme of ['sombre', 'clair'] as const) {
      expect(COULEUR_BARRE[theme]).toBe(couleur(theme, 'graphite-0'));
    }
  });

  it('une feuille de style prend ses couleurs dans les jetons', () => {
    const enDur = readdirSync('app/styles')
      .filter((nom) => nom.endsWith('.css') && nom !== 'base.css')
      .flatMap((nom) =>
        readFileSync(`app/styles/${nom}`, 'utf8')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .split('\n')
          .filter((ligne) => /#[0-9a-f]{3,8}\b(?!.*\{)|(?:rgb|hsl)a?\((?!var\()/i.test(ligne))
          .map((ligne) => `${nom} : ${ligne.trim()}`),
      );
    expect(enDur).toEqual([]);
  });

  it('un jeton employé existe', () => {
    const sources = ['app', 'components', 'lib']
      .flatMap((dossier) => readdirSync(dossier, { recursive: true }).map((nom) => `${dossier}/${String(nom)}`))
      .filter((fichier) => /\.(css|tsx?)$/.test(fichier))
      .map((fichier) => readFileSync(fichier, 'utf8'));
    const definis = new Set(sources.flatMap((texte) => [...texte.matchAll(/--([\w-]+)['"]?\s*:/g)].map(([, n]) => n)));
    for (const [, nom] of sources.join('\n').matchAll(/variable: '--([\w-]+)'/g)) definis.add(nom);
    const employes = new Set(sources.flatMap((texte) => [...texte.matchAll(/var\(--([\w-]+)\)/g)].map(([, n]) => n)));
    expect([...employes].filter((nom) => !definis.has(nom))).toEqual([]);
  });
});
