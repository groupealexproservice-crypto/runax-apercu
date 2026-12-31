import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  reinitialiserDisponibilitePourTests,
  retirerDisponibilite,
  serveurDisponible,
  traiterSignalArret,
} from '@/lib/serveur/arret';
import type { Stockage } from '@/lib/serveur/depots';
import { etatDuStockage } from '@/lib/serveur/sante';

vi.mock('server-only', () => ({}));

afterEach(() => {
  reinitialiserDisponibilitePourTests();
});

function stockageOk(): Stockage {
  return {
    type: 'json',
    lire<T>(): Promise<T> {
      return Promise.resolve(null as T);
    },
    transaction<T>(): Promise<T> {
      throw new Error('aucune écriture attendue');
    },
    fermer: async () => undefined,
  };
}

describe('arrêt ordonné du serveur', () => {
  it('retire la disponibilité et rend la santé indisponible sans lire le stockage', async () => {
    expect(serveurDisponible()).toBe(true);
    const stockage = stockageOk();
    const lire = vi.spyOn(stockage, 'lire');
    expect(await etatDuStockage({ stockage, journal: { error: () => undefined } })).toBe('ok');
    retirerDisponibilite();
    expect(serveurDisponible()).toBe(false);
    expect(await etatDuStockage({ stockage, journal: { error: () => undefined } })).toBe('indisponible');
    expect(lire).toHaveBeenCalledTimes(1);
  });

  it('au signal d’arrêt, retire la disponibilité, arrête les tâches, puis quitte', async () => {
    const arreterTaches = vi.fn();
    const sortir = vi.fn();
    const journal = { info: vi.fn() };
    traiterSignalArret('SIGTERM', { arreterTaches, sortir, delaiMs: 5, journal });
    expect(serveurDisponible()).toBe(false);
    await vi.waitFor(() => {
      expect(arreterTaches).toHaveBeenCalledOnce();
    });
    expect(journal.info).toHaveBeenCalledWith('[arrêt] SIGTERM : disponibilité retirée.');
    await new Promise((r) => setTimeout(r, 20));
    expect(sortir).toHaveBeenCalledWith(0);
  });

  it('attend la fin des tâches avant de quitter', async () => {
    let finir: () => void = () => undefined;
    const arreterTaches = vi.fn(
      () =>
        new Promise<void>((resoudre) => {
          finir = () => {
            resoudre();
          };
        }),
    );
    const sortir = vi.fn();
    traiterSignalArret('SIGTERM', {
      arreterTaches,
      sortir,
      delaiMs: 5,
      delaiTachesMs: 200,
      journal: { info: vi.fn() },
    });
    await new Promise((r) => setTimeout(r, 25));
    expect(sortir).not.toHaveBeenCalled();
    finir();
    await new Promise((r) => setTimeout(r, 25));
    expect(sortir).toHaveBeenCalledWith(0);
  });

  it('quitte même si le tour de tâches ne se termine pas dans le délai', async () => {
    const arreterTaches = vi.fn(() => new Promise<void>(() => undefined));
    const sortir = vi.fn();
    const journal = { info: vi.fn(), warn: vi.fn() };
    traiterSignalArret('SIGINT', { arreterTaches, sortir, delaiMs: 5, delaiTachesMs: 20, journal });
    await new Promise((r) => setTimeout(r, 15));
    expect(sortir).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r, 30));
    expect(journal.warn).toHaveBeenCalledWith('[arrêt] tâches encore en cours : sortie sans attendre davantage.');
    expect(sortir).toHaveBeenCalledWith(0);
  });
});
