/**
 * Isolation des données : une personne ne lit ni le journal, ni la sortie, ni le récap d'une autre.
 */
import { rmSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { dateDuJour } from '@/lib/domain/validation';
import { insererUsagers, usagerDeTest } from '../partages/stockages';

const { dossier, etat } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const temporaire = mkdtempSync(join(tmpdir(), 'securite-isolation-'));
  Object.assign(process.env, { RUNAX_DATA_DIR: temporaire, RUNAX_STOCKAGE: '' });
  return { dossier: temporaire, etat: { usager: null as { id: string } | null } };
});
vi.mock('server-only', () => ({}));
vi.mock('@/lib/serveur/vue', () => ({ usagerCourant: async () => etat.usager }));

const { stockageDe } = await import('@/lib/serveur/depots');
const { creerSortie, journalDe, journalPourCoach, sortieDeJournal, sortiePourLecteur } =
  await import('@/lib/serveur/journal');
const { lireIndicateurs } = await import('@/lib/serveur/indicateurs');
const { GET } = await import('@/app/api/recaps/[periode]/route');

vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
const AUJOURDHUI = dateDuJour(new Date());
const MOIS = AUJOURDHUI.slice(0, 7);
const SORTIE = {
  type: 'facile' as const,
  sport: 'course' as const,
  terrain: null,
  deniveleM: null,
  ressenti: '',
  rpe: 6,
  date: AUJOURDHUI,
  titre: 'Sortie privée d’Ana',
  notes: 'Note confidentielle',
  distanceM: 8000,
  dureeS: 2400,
};

let sortieAna = '';

beforeAll(async () => {
  await insererUsagers(stockageDe(), usagerDeTest('ana'), usagerDeTest('bo'), usagerDeTest('coach'));
  sortieAna = await creerSortie('ana', SORTIE, 'saisie');
});
afterAll(() => {
  vi.useRealTimers();
  rmSync(dossier, { recursive: true, force: true });
});

describe('isolation entre comptes', () => {
  it('le journal et la sortie d’Ana restent invisibles pour Bo', async () => {
    expect((await journalDe('ana')).map((s) => s.id)).toContain(sortieAna);
    expect(await journalDe('bo')).toEqual([]);
    expect(await sortieDeJournal('bo', sortieAna)).toBeNull();
    expect(await sortieDeJournal('ana', sortieAna)).not.toBeNull();
    expect(await sortiePourLecteur({ id: 'bo', estAdmin: false }, sortieAna)).toBeNull();
  });

  it('un identifiant de sortie forgé, y compris une charge SQL, ne rend rien', async () => {
    for (const id of ["' OR '1'='1", '1; DROP TABLE sorties;--', '../ana', sortieAna + "'"]) {
      expect(await sortieDeJournal('ana', id), id).toBeNull();
      expect(await sortiePourLecteur({ id: 'ana', estAdmin: false }, id), id).toBeNull();
    }
  });

  it('un coach sans affectation active ne lit pas le journal d’Ana', async () => {
    expect(await journalPourCoach('coach', 'ana')).toBeNull();
    expect(await sortiePourLecteur({ id: 'coach', estAdmin: false }, sortieAna)).toBeNull();
  });

  it('le récap API de Bo ne contient pas la sortie d’Ana', async () => {
    etat.usager = { id: 'bo' };
    const reponse = await GET(new Request(`https://essai.example.test/api/recaps/${MOIS}`), {
      params: Promise.resolve({ periode: MOIS }),
    });
    const corps = (await reponse.json()) as { recap?: { totaux?: { sorties?: number } } };
    expect(reponse.status).toBe(200);
    expect(corps.recap?.totaux?.sorties).toBe(0);
    expect(JSON.stringify(corps)).not.toContain('Sortie privée');
    expect(JSON.stringify(corps)).not.toContain('confidentielle');
  });

  it('un membre ne lit pas les indicateurs de l’équipe', async () => {
    await expect(lireIndicateurs({ usagerId: 'ana', estAdmin: false })).rejects.toThrow(/équipe/);
    await expect(lireIndicateurs({ usagerId: null, estAdmin: false })).rejects.toThrow(/équipe/);
  });
});
