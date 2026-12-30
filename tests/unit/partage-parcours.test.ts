import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  comparer,
  controlerDiff,
  DIFF,
  empreinte,
  lireListe,
  partageExact,
  partiesDuDiff,
  verifierPartage,
} from '@/scripts/verifier-partage-parcours.mjs';

/**
 * scripts/verifier-partage-parcours.mjs dit si les parties d'un partage rejouent tous les parcours, chacun une fois. Il doit
 * donc savoir dire non : les cas ci-dessous lui montrent un parcours oublié, joué deux fois ou en trop.
 */
const jetable = mkdtempSync(path.join(tmpdir(), 'runax-partage-essai-'));
afterAll(() => rmSync(jetable, { recursive: true, force: true }));

/** Un petit projet Playwright, deux gabarits, avec les dépendances d'ici. */
function projet(nom: string, parcours: string): string {
  const dossier = path.join(jetable, nom);
  mkdirSync(path.join(dossier, 'e2e'), { recursive: true });
  symlinkSync(path.resolve('node_modules'), path.join(dossier, 'node_modules'), 'dir');
  writeFileSync(path.join(dossier, 'package.json'), '{"type":"module"}');
  writeFileSync(
    path.join(dossier, 'playwright.config.ts'),
    "export default { testDir: 'e2e', fullyParallel: true, projects: [{ name: 'bureau' }, { name: 'telephone' }] };",
  );
  writeFileSync(path.join(dossier, 'e2e', 'a.spec.ts'), parcours);
  return dossier;
}

describe('noms et empreintes', () => {
  const rapport = {
    suites: [
      {
        title: 'b.spec.ts',
        file: 'b.spec.ts',
        specs: [{ title: 'dernier', tests: [{ projectName: 'mobile' }] }],
        suites: [
          { title: 'un groupe', specs: [{ title: 'dedans', tests: [{ projectName: 'bureau' }] }] },
          { title: 'un autre', specs: [{ title: 'dedans', tests: [{ projectName: 'bureau' }] }] },
        ],
      },
    ],
  };

  it('un parcours se reconnaît à son gabarit, son fichier, ses groupes et son titre', () => {
    expect(lireListe(rapport)).toEqual([
      '[bureau] b.spec.ts › un autre › dedans',
      '[bureau] b.spec.ts › un groupe › dedans',
      '[mobile] b.spec.ts › dernier',
    ]);
  });

  it('une liste que Playwright n’a pas pu lire n’est jamais prise pour une liste vide', () => {
    expect(() => lireListe({ errors: [{ message: 'SyntaxError: a.spec.ts' }], suites: [] })).toThrow(/a\.spec\.ts/);
    expect(partageExact({ listes: [], manquants: [], doublons: [], surplus: [] })).toBe(false);
  });

  it('l’empreinte ne dépend pas de l’ordre ; elle change avec un seul nom, ou un nom de plus', () => {
    expect(empreinte(['a', 'b'])).toBe(empreinte(['b', 'a']));
    expect(new Set([['a', 'b'], ['a', 'c'], ['a'], ['a', 'b', 'b']].map(empreinte)).size).toBe(4);
    expect(empreinte(['a'])).toMatch(/^[0-9a-f]{64}$/);
  });

  it('dit ce qui manque, ce qui revient et ce qui est en trop', () => {
    expect(comparer(['a', 'b', 'c'], [['a'], ['b', 'c']])).toEqual({ manquants: [], doublons: [], surplus: [] });
    expect(
      comparer(
        ['a', 'b', 'c'],
        [
          ['a', 'b'],
          ['b', 'd'],
        ],
      ),
    ).toEqual({
      manquants: ['c'],
      doublons: ['b'],
      surplus: ['d'],
    });
  });
});

describe('listes lues par Playwright', () => {
  it('deux parties d’un projet ordinaire font la liste entière', { timeout: 60_000 }, () => {
    const partage = verifierPartage(
      projet(
        'ordinaire',
        "import { test } from '@playwright/test';\nfor (const n of [1, 2, 3, 4, 5]) test(`parcours ${n}`, () => {});",
      ),
    );
    expect(partage.listes.map(({ nom, parcours }) => [nom, parcours])).toEqual([
      ['complète', 10],
      ['partie 1/2', 5],
      ['partie 2/2', 5],
      ['parties réunies', 10],
    ]);
    expect(partageExact(partage)).toBe(true);
    expect(partage.listes[3]?.empreinte).toBe(partage.listes[0]?.empreinte);
  });

  it('une liste qui change d’une partie à l’autre est refusée', { timeout: 60_000 }, () => {
    // Un parcours réservé à la liste complète, un autre aux parties, et un ordre différent pour la seconde.
    const partage = verifierPartage(
      projet(
        'instable',
        [
          "import { test } from '@playwright/test';",
          "const partie = process.argv.find((argument) => argument.startsWith('--shard='));",
          'const numeros = [1, 2, 3, 4];',
          "if (partie === '--shard=2/2') numeros.reverse();",
          'for (const n of numeros) test(`parcours ${n}`, () => {});',
          "test(partie ? 'en partie' : 'en entier', () => {});",
        ].join('\n'),
      ),
    );
    expect(partageExact(partage)).toBe(false);
    expect(partage.manquants).toEqual(expect.arrayContaining(['[bureau] a.spec.ts › en entier']));
    expect(partage.surplus).toEqual(expect.arrayContaining(['[telephone] a.spec.ts › en partie']));
    expect(partage.listes[3]?.empreinte).not.toBe(partage.listes[0]?.empreinte);
  });
});

describe('changement préparé du workflow', () => {
  it('s’applique toujours au workflow d’ici, et coupe en deux', () => {
    expect(controlerDiff(process.cwd())).toEqual({ applicable: true, parties: 2, erreur: '' });
  });

  it('un workflow qui a changé, ou des parties qui ne correspondent plus, se voient', () => {
    const dossier = path.join(jetable, 'change');
    mkdirSync(path.join(dossier, '.github/workflows'), { recursive: true });
    const workflow = readFileSync('.github/workflows/plateforme-ci.yml', 'utf8');
    writeFileSync(
      path.join(dossier, '.github/workflows/plateforme-ci.yml'),
      workflow.replaceAll('run: npm run e2e', 'run: npm run parcours'),
    );
    expect(controlerDiff(dossier, path.resolve(DIFF))).toMatchObject({ applicable: false });

    const diff = readFileSync(DIFF, 'utf8');
    expect(partiesDuDiff(diff)).toBe(2);
    expect(partiesDuDiff(diff.replace('partie: [1, 2]', 'partie: [1, 2, 3]'))).toBeNull();
    expect(partiesDuDiff(diff.replace(/(--shard=.*)\/2/, '$1/3'))).toBeNull();
    expect(partiesDuDiff('')).toBeNull();
  });
});
