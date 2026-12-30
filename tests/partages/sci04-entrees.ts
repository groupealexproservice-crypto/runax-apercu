/**
 * Ce que les services donnent aux moteurs, et ce qu'ils gardent : le terrain de la course visée et celui de l'effort sont lus
 * pareil par Intelligence et par le laboratoire ; du profil, seuls la discipline et l'objectif passent ; d'un objectif, ni le
 * nom ni la note. Vrais services, stockage réel, personnes et courses fictives.
 */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { ChampsObjectif } from '@/lib/domain/objectifs';
import type { SortieValidee, TerrainSortie } from '@/lib/domain/sorties';
import { raisonsConfiance } from '@/lib/intelligence/prediction-course';
import { lireIntelligenceDe, lireIntelligenceEtContratDe } from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import { ajouterObjectif } from '@/lib/serveur/objectifs';
import { enregistrerCourseLab, lireMoteursDe, lireMoteursEtContratDe } from '@/lib/serveur/performance-lab';
import { enregistrerOnboarding } from '@/lib/serveur/suivi';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B] = ['entrees-a', 'entrees-b'] as const;

export function suiteSci04Entrees(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  const le = () => ({ stockage: base.stockage, maintenant: new Date('2026-12-26T15:00:00.000Z') });
  /** 8 km en 40 minutes, cinq jours plus tôt. */
  const courir = (id: string, terrain: TerrainSortie | null, champs: Partial<SortieValidee> = {}) =>
    creerSortie(
      id,
      {
        ...{ date: '2026-12-21', type: 'facile', sport: 'course', titre: 'Course fictive', distanceM: 8000 },
        ...{ dureeS: 2400, deniveleM: null, notes: '', ressenti: '', rpe: 4 },
        ...champs,
        terrain,
      },
      'saisie',
      le(),
    );
  const viser = (id: string, terrain: TerrainSortie | null, champs: Partial<ChampsObjectif> = {}) =>
    ajouterObjectif(
      id,
      {
        ...{ nature: 'course', titre: 'Nom-garde', note: 'Note-gardee', fuseau: 'America/Montreal' },
        ...{ date: '2027-01-20', distanceM: 10_000, priorite: 'A', objectifS: null },
        ...champs,
        terrain,
      },
      le(),
    );
  /** L'estimation, la même sur les deux pages. */
  const estimer = async (id: string) => {
    const { prediction } = await lireIntelligenceDe(id, le());
    expect((await lireMoteursDe(id, le())).prediction).toEqual(prediction);
    return { ...prediction, raisons: raisonsConfiance(prediction).map((raison) => raison.code) };
  };

  beforeEach(async () => {
    base = await fabrique();
    await insererUsagers(base.stockage, usagerDeTest(A), usagerDeTest(B));
  });
  afterEach(() => base.fermer());

  it.each([
    { couru: 'route', vise: 'sentier', raisons: ['terrain-different'] },
    { couru: 'sentier', vise: 'route', raisons: ['terrain-different'] },
    { couru: 'route', vise: 'route', raisons: [] },
    { couru: 'route', vise: null, raisons: [] },
    { couru: null, vise: 'sentier', raisons: [] },
  ] as const)('couru : $couru, visé : $vise ; raisons $raisons, et toujours le même temps', async (cas) => {
    await courir(A, cas.couru);
    await viser(A, cas.vise);
    const lu = await estimer(A);
    // 2 400 s × (10 ÷ 8)^1,06 = 3 040 s ; plus ou moins 3 %.
    expect(lu).toMatchObject({ estimeS: 3040, basS: 2949, hautS: 3131, raisons: cas.raisons });
    expect(lu.confiance).toBe(cas.raisons.length > 0 ? 'moyenne' : 'elevee');
    expect([lu.effort?.terrain ?? null, lu.terrainVise ?? null]).toEqual([cas.couru, cas.vise]);
  });

  it('ni une autre course de la liste, ni celle d’une autre personne, ne prête son terrain', async () => {
    await courir(A, 'route');
    await viser(A, null);
    await viser(A, 'sentier', { date: '2027-02-20', priorite: 'B' });
    await viser(A, 'sentier', { distanceM: 5000, priorite: 'B' });
    await courir(B, 'route');
    await viser(B, 'sentier');
    expect(await estimer(A)).toMatchObject({ estimeS: 3040, confiance: 'elevee', raisons: [] });
    expect((await estimer(A)).terrainVise).toBeUndefined();
    expect((await estimer(B)).raisons).toEqual(['terrain-different']);
  });

  it('une course visée écrite au laboratoire n’a pas de terrain : l’estimation se fait sans', async () => {
    await courir(A, 'route');
    await enregistrerCourseLab(A, { date: '2027-01-20', distanceM: 10_000, objectifS: null, resultatS: null }, le());
    expect(await estimer(A)).toMatchObject({ estimeS: 3040, confiance: 'elevee', raisons: [] });
  });

  it('du profil, la discipline et l’objectif ; ni le reste, ni le nom et la note de la course visée', async () => {
    await enregistrerOnboarding(
      A,
      {
        ...{ discipline: 'cross', objectif: 'Objectif-lu', niveau: 'confirme', volumeHebdoMin: 1187 },
        ...{ disponibilites: 'Disponibilites-gardees', historique: 'Historique-garde' },
      },
      le(),
    );
    await courir(A, 'route', { titre: 'Titre-garde', notes: 'Notes-gardees', ressenti: 'Ressenti-garde' });
    await viser(A, 'sentier');
    const lectures = [await lireIntelligenceEtContratDe(A, le()), await lireMoteursEtContratDe(A, le())];
    for (const lecture of lectures.map((l) => JSON.stringify(l))) {
      expect(lecture).toContain('Objectif-lu');
      expect(lecture).toContain('cross');
      expect(lecture).not.toMatch(/gardee?s?"|1187|confirme/);
    }
  });
}
