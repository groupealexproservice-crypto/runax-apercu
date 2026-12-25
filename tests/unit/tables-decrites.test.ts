import { describe, expect, it } from 'vitest';
import { NOMS_DECRITS, TABLES_DECRITES, colonneDe } from '@/lib/serveur/depots/decrites';
import { suiteTablesDecrites } from '../partages/tables-decrites';
import { stockageJsonDeTest } from '../partages/stockages';

suiteTablesDecrites(stockageJsonDeTest);

describe('registre des tables décrites', () => {
  it('tire le nom d’une colonne de celui du champ', () => {
    expect(colonneDe('campagneId')).toBe('campagne_id');
    expect(colonneDe('objectifM')).toBe('objectif_m');
    expect(colonneDe('titreFr')).toBe('titre_fr');
    expect(colonneDe('id')).toBe('id');
  });

  it('range chaque table après celles qu’elle désigne, ou elle-même', () => {
    NOMS_DECRITS.forEach((nom, rang) => {
      const vues = new Set<string>([
        'usagers',
        'sorties',
        'clubs',
        'evenementsSportifs',
        ...NOMS_DECRITS.slice(0, rang + 1),
      ]);
      for (const reference of Object.values(TABLES_DECRITES[nom].references ?? {})) {
        if (reference) expect(vues.has(reference.vers), `${nom} -> ${reference.vers}`).toBe(true);
      }
    });
  });
});
