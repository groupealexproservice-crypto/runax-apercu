/**
 * docs/api.md dit chaque adresse du site qui répond autre chose qu'une page, et rien de plus. Une route neuve sans ligne
 * dans le document, une ligne dont la route a disparu ou une méthode oubliée fait échouer ce test. Les exemples se
 * comparent aux réponses réelles dans api-challenges, api-recaps et adresses-clubs.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PHASES_CAMPAGNE } from '@/lib/domain/campagnes';
import { RAISONS_EXCLUSION } from '@/lib/domain/contributions';
import { DOCUMENT_API, ecartsAvec, exempleDe } from './exemples-api';

const RACINE = process.cwd();

/** « GET /api/sante » pour chaque méthode qu'une route sert. Une méthode réexportée pour refuser n'en est pas une. */
const servies = readdirSync(path.join(RACINE, 'app'), { recursive: true, encoding: 'utf8' })
  .filter((chemin) => path.basename(chemin) === 'route.ts')
  .flatMap((chemin) => {
    const source = readFileSync(path.join(RACINE, 'app', chemin), 'utf8');
    const adresse = `/${path.dirname(chemin)}`.replace(/\/\([^)]+\)/g, '');
    return [...source.matchAll(/^export async function (GET|POST|PUT|PATCH|DELETE)\b/gm)].map(
      ([, m]) => `${m} ${adresse}`,
    );
  })
  .sort();

const ecrites = [...DOCUMENT_API.matchAll(/^\| `((?:GET|POST|PUT|PATCH|DELETE) \/[^`]*)`/gm)].map(([, a]) => a ?? '');

describe('docs/api.md', () => {
  it('dit chaque adresse servie, une fois, et aucune autre', () => {
    expect(servies.length).toBeGreaterThan(10);
    expect([...ecrites].sort()).toEqual(servies);
  });

  it('donne un exemple pour chaque adresse de lecture', () => {
    const tableau = DOCUMENT_API.split('\n## ')[0] ?? '';
    const lecture = ecrites.filter((adresse) => tableau.includes(`| \`${adresse}\``));
    expect(lecture).toHaveLength(6);
    for (const adresse of lecture) expect(exempleDe(adresse), adresse).toBeTypeOf('object');
  });

  it('dit chaque raison qu’une réponse peut porter, et chaque phase d’un challenge', () => {
    const codes = DOCUMENT_API.split('\n## Codes\n')[1]?.split('\n## ')[0] ?? '';
    const ligne = (nom: string) => codes.split('\n').find((l) => l.startsWith(`- **${nom}**`)) ?? '';
    const cites = (nom: string) => [...ligne(nom).matchAll(/`([^`]+)`/g)].map(([, code]) => code);
    expect(cites('Raison d’une sortie écartée')).toEqual([...RAISONS_EXCLUSION]);
    expect(cites('Raison d’une semaine non validée')).toEqual(['aucune-sortie']);
    expect(cites('Phase d’un challenge')).toEqual([...PHASES_CAMPAGNE]);
  });

  it('la comparaison voit un champ de trop, un champ absent et une nature changée', () => {
    const exemple = { a: 1, b: [{ c: 'x', d: null }] };
    expect(
      ecartsAvec(exemple, {
        a: 2,
        b: [
          { c: 'y', d: 3 },
          { c: 'z', d: null },
        ],
      }),
    ).toEqual([]);
    expect(ecartsAvec(exemple, { a: '2', b: [{ c: 'y' }], e: 0 })).toEqual([
      'réponse.a : la nature diffère',
      'réponse.b[0].d : absent de la réponse',
      "réponse.e : absent de l'exemple",
    ]);
    expect(ecartsAvec({ b: [] }, { b: [1] })).toEqual(["réponse.b : l'exemple montre une liste vide"]);
    expect(ecartsAvec({ b: [1] }, { b: { 0: 1 } })).toEqual(['réponse.b : la nature diffère']);
  });
});
