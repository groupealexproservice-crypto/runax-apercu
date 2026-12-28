import { describe, expect, it } from 'vitest';
import { rapprocherSorties } from '@/lib/domain/doublons';
import type { OrigineSortie } from '@/lib/domain/sorties';
import { suiteEffortRepris } from '../partages/effort-repris';
import { stockageJsonDeTest } from '../partages/stockages';

suiteEffortRepris(stockageJsonDeTest);

describe('rapprocherSorties', () => {
  const sortie = (id: string, origine: OrigineSortie, rpe: number | null, creeLe = '2027-03-10T12:00:00.000Z') => ({
    ...{ id, origine, rpe, creeLe, date: '2027-03-10', distanceM: 10_000, dureeS: 3000 },
  });

  it('plusieurs copies notées : la première dans l’ordre de préférence, quel que soit l’ordre reçu', () => {
    const [montre, autreFichier, saisie] = [
      sortie('montre', 'fichier', null, '2027-03-10T12:00:00.000Z'),
      sortie('telephone', 'fichier', 5, '2027-03-10T13:00:00.000Z'),
      sortie('main', 'saisie', 8, '2027-03-10T11:00:00.000Z'),
    ];
    for (const ordre of [
      [montre, autreFichier, saisie],
      [saisie, autreFichier, montre],
    ]) {
      const lues = rapprocherSorties(ordre);
      expect(lues.map((s) => s.id)).toEqual(ordre.map((s) => s.id));
      expect(lues.find((s) => s.id === 'montre')).toMatchObject({ rpe: 5, effortDe: 'telephone', doublonDe: null });
      expect(lues.find((s) => s.id === 'main')).toMatchObject({ rpe: 8, effortDe: null, doublonDe: 'montre' });
    }
    // Une copie sans note laisse parler la suivante.
    const lues = rapprocherSorties([montre, { ...autreFichier, rpe: null }, saisie]);
    expect(lues[0]).toMatchObject({ rpe: 8, effortDe: 'main' });
  });

  it('les sorties reçues ne changent pas : le résultat ne sert qu’à la lecture', () => {
    const recues = [sortie('montre', 'fichier', null), sortie('main', 'saisie', 6)];
    const avant = structuredClone(recues);
    rapprocherSorties(recues);
    expect(recues).toEqual(avant);
  });
});
