import { describe, expect, it } from 'vitest';
import { reprendreAncienFichier } from '@/lib/serveur/modele';
import { suiteAccordOrphelinParite } from '../partages/accord-orphelin-parite';
import { stockageJsonDeTest } from '../partages/stockages';

suiteAccordOrphelinParite(stockageJsonDeTest);

describe('normalisation des accords fermés en JSON', () => {
  it.each([
    { causeAvant: 'retrait', causeDerniere: 'renouvellement', attendu: 1 },
    { causeAvant: 'renouvellement', causeDerniere: 'retrait', attendu: 0 },
    { causeAvant: 'renouvellement', causeDerniere: null, attendu: 0 },
  ])('cause finale $causeDerniere après $causeAvant', ({ causeAvant, causeDerniere, attendu }) => {
    const brut = {
      consentements: [
        {
          usagerId: 'fictif',
          type: 'recuperation',
          retireLe: '2026-12-22T15:00:00.000Z',
          causeFin: causeAvant,
        },
        {
          usagerId: 'fictif',
          type: 'recuperation',
          // Horloge reculée : l'ordre d'insertion, plutôt que les dates, doit départager.
          retireLe: '2026-12-21T15:00:00.000Z',
          causeFin: causeDerniere,
        },
      ],
      bilansRecuperation: [{ athleteId: 'fictif' }],
      alertesSuivi: [{ athleteId: 'fictif', code: 'fatigue-elevee' }],
      messagesCoach: [{ athleteId: 'fictif', alerteCode: 'fatigue-elevee' }],
    };
    reprendreAncienFichier(brut);
    expect(brut.bilansRecuperation).toHaveLength(attendu);
    expect(brut.alertesSuivi).toHaveLength(attendu);
    expect(brut.messagesCoach).toHaveLength(attendu);
    reprendreAncienFichier(brut);
    expect(brut.bilansRecuperation).toHaveLength(attendu);
  });
});
