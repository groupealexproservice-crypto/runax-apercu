/** API du récap : la personne connectée lit le sien, et rien d'autre. Sur un vrai stockage JSON. */
import { rmSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { dateDuJour } from '@/lib/domain/validation';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { ecartsAvec, exempleDe } from './exemples-api';

// Avant tout import : la configuration ne se lit qu'une fois.
const { dossier, etat } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const temporaire = mkdtempSync(join(tmpdir(), 'api-recaps-'));
  Object.assign(process.env, { RUNAX_DATA_DIR: temporaire, RUNAX_STOCKAGE: '' });
  return { dossier: temporaire, etat: { usager: null as { id: string } | null } };
});
vi.mock('server-only', () => ({}));
vi.mock('@/lib/serveur/vue', () => ({ usagerCourant: async () => etat.usager }));

const { stockageDe } = await import('@/lib/serveur/depots');
const { creerSortie } = await import('@/lib/serveur/journal');
const { GET } = await import('@/app/api/recaps/[periode]/route');

vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
const AUJOURDHUI = dateDuJour(new Date());
const MOIS = AUJOURDHUI.slice(0, 7);
async function lire(usagerId: string | null, periode: string) {
  etat.usager = usagerId === null ? null : { id: usagerId };
  const reponse = await GET(new Request(`https://essai.example.test/api/recaps/${periode}`), {
    params: Promise.resolve({ periode }),
  });
  return {
    statut: reponse.status,
    cache: reponse.headers.get('Cache-Control'),
    corps: (await reponse.json()) as object,
  };
}

beforeAll(async () => {
  await insererUsagers(stockageDe(), usagerDeTest('ana'), usagerDeTest('bo'));
  const sortie = { type: 'facile', sport: 'course', terrain: null, deniveleM: null, ressenti: '', rpe: 7 } as const;
  await creerSortie(
    'ana',
    { ...sortie, date: AUJOURDHUI, titre: 'Titre secret', notes: 'Note secrète', distanceM: 5200, dureeS: 1560 },
    'saisie',
  );
});
afterAll(() => {
  vi.useRealTimers();
  rmSync(dossier, { recursive: true, force: true });
});

describe('GET /api/recaps/:periode', () => {
  it('demande un compte, et ne garde rien en cache', async () => {
    expect(await lire(null, MOIS)).toEqual({ statut: 401, cache: 'no-store', corps: { erreur: 'connexion' } });
  });

  it('rend le récap de la personne connectée, sans titre, note ni effort', async () => {
    const ana = await lire('ana', MOIS);
    expect(ana).toMatchObject({
      statut: 200,
      cache: 'no-store',
      corps: { recap: { periode: { cle: MOIS }, totaux: { sorties: 1, metres: 5200 } }, challenges: [] },
    });
    for (const prive of ['secret', 'rpe', 'ana']) expect(JSON.stringify(ana.corps)).not.toContain(prive);
    expect((await lire('bo', MOIS)).corps).toMatchObject({ recap: { totaux: { sorties: 0, metres: 0 } } });
  });

  it('l’exemple de docs/api.md porte les champs d’une vraie réponse', async () => {
    expect(ecartsAvec(exempleDe('GET /api/recaps/[periode]'), (await lire('ana', MOIS)).corps)).toEqual([]);
  });

  it('une période inconnue ou à venir est introuvable', async () => {
    for (const periode of ['2026-13', 'mois', `${Number(AUJOURDHUI.slice(0, 4)) + 1}`]) {
      expect(await lire('ana', periode), periode).toMatchObject({ statut: 404, corps: { erreur: 'introuvable' } });
    }
  });
});
