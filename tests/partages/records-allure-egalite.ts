import { describe, expect, it } from 'vitest';
import { recordsDuJournal, recordsParDistance, type SortieRecord } from '@/lib/domain/records';
import { metresCourus } from '@/lib/domain/comptage';
import { creerSortie, journalDe, sortieDeJournal } from '@/lib/serveur/journal';
import type { SortieValidee } from '@/lib/domain/sorties';
import { insererUsagers, usagerDeTest, type FabriqueStockage } from './stockages';

const a: SortieRecord = {
  titre: 'Deux km récent',
  date: '2026-12-10',
  distanceM: 2000,
  dureeS: 405,
  allure: '3:23 /km',
  sport: 'course',
  doublonDe: null,
};
const b: SortieRecord = { ...a, titre: 'Quatre km ancien', date: '2026-12-09', distanceM: 4400, dureeS: 891 };

export function suiteRecordsAllure(fabrique: FabriqueStockage) {
  describe('égalité de record d’allure', () => {
    it('garde la première sortie en cas d’égalité mathématique dans les deux ordres', () => {
      expect(recordsDuJournal([a, b]).allure).toBe(a);
      expect(recordsDuJournal([b, a]).allure).toBe(b);
      expect(recordsDuJournal([a, b])).toMatchObject({ distance: b, duree: b });
    });

    it('ne confond pas les vrais écarts malgré une allure affichée identique ; conserve les autres records', () => {
      const rapide = { ...b, dureeS: 890 };
      const lente = { ...b, dureeS: 892 };
      expect(recordsDuJournal([a, rapide]).allure).toBe(rapide);
      expect(recordsDuJournal([lente, a]).allure).toBe(a);
      const cinq = { ...b, distanceM: 5000, dureeS: 1100 };
      expect(recordsParDistance([a, b, cinq]).find((r) => r.id === '5km')?.sortie).toBe(cinq);
      const max = { ...b, distanceM: 300000, dureeS: 259200 };
      const max2 = { ...a, distanceM: 150000, dureeS: 129600 };
      expect(recordsDuJournal([max2, max]).allure).toBe(max2);
      const fraction = { ...a, distanceM: 2000.5, dureeS: 405 };
      expect(recordsDuJournal([a, fraction]).allure).toBe(fraction);
      const enorme = { ...a, distanceM: Number.MAX_VALUE, dureeS: Number.MAX_VALUE };
      expect(recordsDuJournal([enorme, a]).allure).toBe(a);
    });

    it('écarte les sorties inéligibles au record d’allure sans modifier les autres classements', () => {
      const invalides: SortieRecord[] = [
        { ...b, distanceM: 999, dureeS: 1 },
        { ...b, distanceM: 0 },
        { ...b, dureeS: 0 },
        { ...b, dureeS: -1 },
        { ...b, distanceM: NaN },
        { ...b, dureeS: Infinity },
        { ...b, distanceM: Infinity },
        { ...b, sport: 'marche', dureeS: 1 },
        { ...b, doublonDe: 'autre', dureeS: 1 },
      ];
      for (const invalide of invalides) expect(recordsDuJournal([invalide]).allure).toBeNull();
      expect(recordsDuJournal([a, ...invalides]).allure).toBe(a);
    });

    it('le journal propriétaire réel, classé du plus récent au plus ancien, conserve son record sans modifier les données', async () => {
      const base = await fabrique();
      try {
        const options = { stockage: base.stockage, maintenant: new Date('2026-12-10T15:00:00Z') };
        await insererUsagers(base.stockage, usagerDeTest('ana'), usagerDeTest('bo'));
        const courir = (s: SortieRecord) => {
          const valeur: SortieValidee = {
            date: s.date,
            type: 'facile',
            sport: 'course',
            terrain: 'route',
            titre: s.titre,
            distanceM: s.distanceM,
            dureeS: s.dureeS,
            deniveleM: null,
            notes: '',
            ressenti: '',
            rpe: 5,
          };
          return creerSortie('ana', valeur, 'saisie', options);
        };
        const idAncien = await courir(b);
        const idRecent = await courir(a);
        const journal = await journalDe('ana', options);
        expect(journal.map((s) => s.id)).toEqual([idRecent, idAncien]);
        expect(recordsDuJournal(journal).allure).toBe(journal[0]);
        expect(recordsDuJournal(journal).distance).toBe(journal[1]);
        expect(recordsDuJournal(journal).duree).toBe(journal[1]);
        expect(metresCourus(journal)).toBe(6400);
        expect(journal.map((s) => [s.dureeS, s.charge, s.rpe])).toEqual([
          [405, 34, 5],
          [891, 74, 5],
        ]);
        expect(await sortieDeJournal('bo', idRecent, options)).toBeNull();
        expect(await journalDe('bo', options)).toEqual([]);
      } finally {
        await base.fermer();
      }
    });
  });
}
