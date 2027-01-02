/**
 * lireLab() par le chemin de session réel : cookie, empreinte, usagerCourant.
 * Un refus ne rend aucune donnée du Lab.
 */
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import type { SortieValidee } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { stockageDeInstance } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie } from '@/lib/serveur/journal';
import { empreinteJeton, NOM_COOKIE } from '@/lib/serveur/sessions';
import { insererUsagers, usagerDeTest } from '../partages/stockages';

const cookie = { jeton: null as string | null };
vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
afterAll(() => void vi.useRealTimers());

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (nom: string) => (nom === NOM_COOKIE && cookie.jeton ? { name: nom, value: cookie.jeton } : undefined),
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

function courseDuJour(partiel: Partial<SortieValidee> = {}): SortieValidee {
  return {
    date: dateDuJour(new Date()),
    type: 'facile',
    sport: 'course',
    terrain: 'route',
    titre: 'Sortie fictive session',
    distanceM: 10_000,
    dureeS: 2400,
    deniveleM: null,
    notes: 'Note privée session.',
    ressenti: '',
    rpe: 4,
    ...partiel,
  };
}

describe('lireLab par la session réelle', () => {
  const stockage = () => stockageDeInstance();

  beforeEach(async () => {
    cookie.jeton = null;
    const ana = { ...usagerDeTest('ana'), politiqueVersion: POLITIQUE_VERSION };
    const lea = { ...usagerDeTest('lea'), politiqueVersion: POLITIQUE_VERSION };
    const ancienne = { ...usagerDeTest('ancienne'), politiqueVersion: '2026-12-12' };
    await insererUsagers(stockage(), ana, lea, ancienne);
  });

  afterEach(async () => {
    cookie.jeton = null;
    await stockage().transaction(async (d) => {
      for (const id of ['ana', 'lea', 'ancienne']) {
        await d.sessions.supprimerDe(id);
        await d.sorties.supprimerDeAuteur(id);
        await d.usagers.supprimer(id);
      }
    });
  });

  async function ouvrir(usagerId: string, expireLe = '2099-01-01T00:00:00.000Z'): Promise<string> {
    const jeton = `jeton-fictif-${usagerId}-session-lab`;
    await stockage().transaction((d) =>
      d.sessions.inserer({
        empreinte: empreinteJeton(jeton),
        usagerId,
        creeLe: new Date().toISOString(),
        expireLe,
      }),
    );
    return jeton;
  }

  it('lit le Lab de l’athlète connecté, sans les données d’un autre compte', async () => {
    const { lireLab } = await import('@/lib/performance-lab/lecture');
    await creerSortie('ana', courseDuJour(), 'saisie');
    await creerSortie('lea', courseDuJour({ distanceM: 21_000, titre: 'Sortie de Lea' }), 'saisie');
    cookie.jeton = await ouvrir('ana');
    const lab = await lireLab();
    expect(lab.version).toBe(1);
    expect(lab.seances.some((s) => s.metres === 10_000)).toBe(true);
    expect(lab.seances.some((s) => s.metres === 21_000)).toBe(false);
    expect(JSON.stringify(lab)).not.toContain('Note privée session');
    expect(JSON.stringify(lab)).not.toContain('Sortie de Lea');
    const { lireMoteursLab } = await import('@/lib/performance-lab/lecture');
    const moteurs = await lireMoteursLab();
    expect(moteurs.hub.seances).toBe(1);
    expect(moteurs.athlete.metresConnus).toBe(10_000);
  });

  it('refuse sans cookie, avec un jeton inconnu, une session expirée ou une politique ancienne, sans rendre de Lab', async () => {
    const { lireLab } = await import('@/lib/performance-lab/lecture');
    await creerSortie('ana', courseDuJour(), 'saisie');

    const refuse = async () => {
      const { lireMoteursLab } = await import('@/lib/performance-lab/lecture');
      for (const lire of [lireLab, lireMoteursLab]) {
        const resultat = await lire().then(
          (lab) => lab,
          (erreur: unknown) => erreur,
        );
        expect(resultat).toBeInstanceOf(ErreurMetier);
        expect(resultat).not.toMatchObject({ version: 1 });
        expect(JSON.stringify(resultat)).not.toContain('10000');
        expect(JSON.stringify(resultat)).not.toContain('Note privée session');
      }
    };

    cookie.jeton = null;
    await refuse();

    cookie.jeton = 'jeton-inconnu';
    await refuse();

    cookie.jeton = await ouvrir('ana', '2020-01-01T00:00:00.000Z');
    await refuse();

    cookie.jeton = await ouvrir('ancienne');
    await refuse();
  });
});
