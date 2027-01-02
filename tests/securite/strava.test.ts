/**
 * Données d'origine Strava : ni partage, ni coach, ni intelligence artificielle, ni image publique.
 */
import { rmSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { peutPartager, usageIaAutorise } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { insererUsagers, usagerDeTest } from '../partages/stockages';

const { dossier } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const temporaire = mkdtempSync(join(tmpdir(), 'securite-strava-'));
  Object.assign(process.env, { RUNAX_DATA_DIR: temporaire, RUNAX_STOCKAGE: '' });
  return { dossier: temporaire };
});
vi.mock('server-only', () => ({}));

const { stockageDe } = await import('@/lib/serveur/depots');
const { creerSortie, definirPartage, journalPourCoach, sortiePourLecteur } = await import('@/lib/serveur/journal');
const { lireRecap } = await import('@/lib/serveur/recap');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
const AUJOURDHUI = dateDuJour(new Date());
const MOIS = AUJOURDHUI.slice(0, 7);
const SORTIE = {
  type: 'facile' as const,
  sport: 'course' as const,
  terrain: null,
  deniveleM: null,
  ressenti: 'secret-strava',
  rpe: 5,
  date: AUJOURDHUI,
  titre: 'Import Strava confidentiel',
  notes: 'ne-pas-exposer',
  distanceM: 10_000,
  dureeS: 3000,
};

let sortieStrava = '';

beforeAll(async () => {
  await insererUsagers(stockageDe(), usagerDeTest('ana'), usagerDeTest('coach'), usagerDeTest('equipe'));
  sortieStrava = await creerSortie('ana', SORTIE, 'strava');
  await stockageDe().transaction(async (d) => {
    await d.coachs.inserer({ usagerId: 'coach', accordeLe: '2026-12-01T12:00:00.000Z', accordeParId: 'equipe' });
    await d.affectations.inserer({
      id: 'aff-1',
      coachId: 'coach',
      athleteId: 'ana',
      statut: 'active',
      proposeeLe: '2026-12-01T12:00:00.000Z',
      proposeeParId: 'equipe',
      repondueLe: '2026-12-02T12:00:00.000Z',
      termineeLe: null,
    });
  });
});
afterAll(() => {
  vi.useRealTimers();
  rmSync(dossier, { recursive: true, force: true });
});

describe('non-exposition Strava', () => {
  it('une sortie Strava ne se partage pas et n’entre pas dans l’IA', () => {
    expect(peutPartager('strava')).toBe(false);
    expect(usageIaAutorise('strava')).toBe(false);
    expect(peutPartager('saisie')).toBe(true);
    expect(usageIaAutorise('fichier')).toBe(true);
  });

  it('le partage vers les membres est refusé', async () => {
    await expect(definirPartage('ana', sortieStrava, 'membres', true)).rejects.toBeInstanceOf(ErreurMetier);
  });

  it('le coach assigné ne voit ni la sortie ni le journal Strava', async () => {
    expect(await sortiePourLecteur({ id: 'coach', estAdmin: false }, sortieStrava)).toBeNull();
    expect(await journalPourCoach('coach', 'ana')).toEqual([]);
  });

  it('l’athlète lit sa sortie ; le récap partageable n’en reprend rien', async () => {
    const lue = await sortiePourLecteur({ id: 'ana', estAdmin: false }, sortieStrava);
    expect(lue?.sortie.titre).toBe('Import Strava confidentiel');
    const recap = await lireRecap('ana', MOIS);
    expect(recap?.recap.totaux.sorties).toBeGreaterThan(0);
    expect(recap?.partageable.totaux.sorties).toBe(0);
    expect(recap?.horsImage).toBeGreaterThan(0);
    expect(JSON.stringify(recap?.partageable)).not.toContain('Import Strava');
    expect(JSON.stringify(recap?.partageable)).not.toContain('ne-pas-exposer');
  });

  it('un autre membre ne lit pas la sortie Strava d’Ana', async () => {
    expect(await sortiePourLecteur({ id: 'equipe', estAdmin: false }, sortieStrava)).toBeNull();
  });
});
