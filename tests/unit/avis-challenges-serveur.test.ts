import { expect, it } from 'vitest';
import { completerDonnees, type Donnees } from '@/lib/serveur/modele';
import { suiteAvisDesChallenges } from '../partages/avis-challenges-serveur';
import { stockageJsonDeTest } from '../partages/stockages';

suiteAvisDesChallenges(stockageJsonDeTest);

it('un fichier d’avant garde ses avis de club, et n’active pas le rappel d’une semaine', () => {
  const ancien = {
    ...{ usagers: [], sorties: [], signalements: [], consentements: [] },
    avis: [{ id: 'a1', type: 'publication', clubId: 'club' }],
    preferencesAvis: [{ usagerId: 'ana', courriel: true }],
    campagnes: [{ id: 'c1' }],
    campagnePeriodes: [{ id: 'p1' }],
  };
  completerDonnees(ancien as unknown as Donnees);
  expect(ancien.avis).toEqual([{ id: 'a1', type: 'publication', clubId: 'club', campagneId: null, periodeId: null }]);
  expect(ancien.preferencesAvis).toEqual([
    { usagerId: 'ana', courriel: true, challenges: true, rappelsChallenge: false },
  ]);
  expect(ancien.campagnes).toEqual([{ id: 'c1', departAnnonceLe: null }]);
  expect(ancien.campagnePeriodes).toEqual([{ id: 'p1', rappeleeLe: null }]);
});
