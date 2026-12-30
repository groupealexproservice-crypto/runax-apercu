import { describe, expect, it } from 'vitest';
import { choixDuJournal, plusRapideQue } from '@/lib/domain/references-allure';
import { suiteReferencesAllure } from '../partages/references-allure';
import { stockageJsonDeTest } from '../partages/stockages';

describe('règles', () => {
  it('deux performances se comparent à distance égale, jamais à l’allure brute', () => {
    const [cinq, dix] = [
      { distanceM: 5000, dureeS: 1200 },
      { distanceM: 10_000, dureeS: 2460 },
    ];
    // 4:06 par km sur 10 km vaut mieux que 4:00 par km sur 5 km.
    expect([plusRapideQue(dix, cinq), plusRapideQue(cinq, dix), plusRapideQue(cinq, cinq)]).toEqual([
      ...[true, false, false],
    ]);
  });

  it('le choix montre les cinq meilleures, puis les cinq plus récentes, chacune une fois', () => {
    // De la meilleure à la moins bonne ; la dernière du classement est la plus récente.
    const classees = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, date: `2026-01-${10 + i}` }));
    expect(choixDuJournal(classees).map(({ id }) => id)).toEqual([1, 2, 3, 4, 5, 12, 11, 10, 9, 8]);
    expect(choixDuJournal(classees.slice(0, 3)).map(({ id }) => id)).toEqual([1, 2, 3]);
  });
});

describe('JSON', () => suiteReferencesAllure(stockageJsonDeTest));
