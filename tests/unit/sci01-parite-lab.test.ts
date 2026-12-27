import { expect, it, vi } from 'vitest';
import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { lireMoteursDe } from '@/lib/serveur/performance-lab';

// Entrées synthétiques au niveau du journal déjà normalisé. Les deux moteurs restent réels.
const { sorties } = vi.hoisted(() => ({ sorties: vi.fn() }));
vi.mock('@/lib/serveur/journal', () => ({ versJournalPourIa: (journal: unknown) => journal }));
vi.mock('@/lib/serveur/depots', () => ({
  maintenantDe: () => new Date('2026-12-26T17:00:00Z'),
  stockageDe: () => ({
    lire: (lire: (depots: unknown) => unknown) =>
      lire({
        usagers: { parId: async () => ({ id: 'test' }) },
        sorties: { deAuteur: sorties },
        labCourses: { trouver: async () => null },
        profils: { de: async () => null },
        labProfils: { trouver: async () => null },
        labTests: { liste: async () => [] },
      }),
  }),
}));

const course = {
  date: '2026-12-25',
  origine: 'saisie' as const,
  sport: 'course',
  distanceM: 5000,
  dureeS: 1800,
  rpe: 8,
  doublonDe: null,
};
it.each([
  ['seuil inclus', {}, true],
  ['maximum', { rpe: 10 }, true],
  ['sous le seuil', { rpe: 7 }, false],
  ['hors échelle', { rpe: 11 }, false],
  ['non fini', { rpe: Infinity }, false],
  ['absent', { rpe: null }, false],
  ['doublon', { doublonDe: 'test' }, false],
  ['Strava', { origine: 'strava' as const }, false],
  ['marche', { sport: 'marche' }, false],
  ['futur', { date: '2026-12-27' }, false],
  ['borne exclue', { date: '2026-12-19' }, false],
  ['distance nulle', { distanceM: 0 }, false],
  ['distance non finie', { distanceM: NaN }, false],
] as const)('SCI-01B — alerte RPE dans Intelligence et Lab : %s', async (_cas, valeurs, attendu) => {
  const journal = [
    { ...course, date: '2026-12-26' },
    { ...course, ...valeurs },
  ];
  sorties.mockResolvedValueOnce(journal);
  const intelligence = assemblerIntelligence({
    aujourdhui: '2026-12-26',
    sorties: journal,
    accordRecuperation: false,
    bilans: [],
    distanceCibleM: null,
    discipline: null,
    objectif: null,
    versionProfil: null,
    tests: [],
    seancesManquees: null,
  });
  const lab = await lireMoteursDe('test');
  expect(intelligence.signaux.some((s) => s.code === 'rpe-eleve')).toBe(attendu);
  expect(lab.signaux.some((s) => s.code === 'rpe-eleve')).toBe(attendu);
});
