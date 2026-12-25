/** Une promesse par ligne, un essai par promesse : docs/challenges-verification.md ne cite que des essais qui existent. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DOCUMENT = readFileSync('docs/challenges-verification.md', 'utf8');
/** Les sept critères de la demande, chacun sous son titre numéroté. */
const criteres = DOCUMENT.split(/^## (?=\d+\. )/m)
  .slice(1)
  .map((texte) => texte.split(/^## /m)[0] ?? '');
const citations = [...DOCUMENT.matchAll(/^ {2}- `(tests\/[\w./-]+)` : « (.+) »$/gm)].map(([, fichier, titre]) => ({
  fichier: fichier ?? '',
  titre: titre ?? '',
}));

describe('docs/challenges-verification.md', () => {
  it('chaque fait des sept critères cite au moins un essai', () => {
    expect(criteres).toHaveLength(7);
    for (const critere of criteres) {
      const faits = critere.split(/^- /m).slice(1);
      expect(faits.length).toBeGreaterThan(2);
      for (const fait of faits) expect(fait, fait.split('\n')[0]).toMatch(/^ {2}- `tests\//m);
    }
  });

  it('chaque essai cité existe, sous ce nom, dans ce fichier', () => {
    expect(citations.length).toBeGreaterThan(40);
    // Toute ligne qui commence comme une citation en est une entière.
    expect(citations).toHaveLength(DOCUMENT.match(/^ {2}- /gm)?.length ?? 0);
    for (const { fichier, titre } of citations) {
      const source = readFileSync(fichier, 'utf8');
      expect(
        [`it('${titre}'`, `test('${titre}'`].some((debut) => source.includes(debut)),
        `${fichier} : ${titre}`,
      ).toBe(true);
    }
  });
});
