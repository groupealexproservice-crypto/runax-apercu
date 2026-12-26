/**
 * Santé du serveur : cas d'échec, délai et mémoire, avec un faux stockage ; le cas nominal tourne sur le fichier JSON
 * (et sur PostgreSQL dans tests/postgres).
 */
import { describe, expect, it } from 'vitest';
import type { Stockage } from '@/lib/serveur/depots';
import { etatDuStockage, rapportSante } from '@/lib/serveur/sante';
import { suiteSante } from '../partages/sante';
import { stockageJsonDeTest } from '../partages/stockages';

suiteSante(stockageJsonDeTest);

interface FauxStockage extends Stockage {
  appels: number;
}

function fauxStockage(lecture: () => Promise<unknown>): FauxStockage {
  const faux: FauxStockage = {
    type: 'postgres',
    appels: 0,
    lire<T>(): Promise<T> {
      faux.appels += 1;
      return lecture() as Promise<T>;
    },
    transaction<T>(): Promise<T> {
      throw new Error('aucune écriture attendue');
    },
    fermer: async () => undefined,
  };
  return faux;
}

function journal(): { lignes: string[]; error: (ligne: string) => void } {
  const lignes: string[] = [];
  return { lignes, error: (ligne: string) => void lignes.push(ligne) };
}

describe('santé du serveur : échecs', () => {
  it('une erreur du stockage donne « indisponible », journalisée par son nom et son code seulement', async () => {
    const erreur = Object.assign(new Error('connect ECONNREFUSED base.exemple.test:5432 (mot de passe : secret)'), {
      code: 'ECONNREFUSED',
    });
    const stockage = fauxStockage(() => Promise.reject(erreur));
    const sortie = journal();

    expect(await etatDuStockage({ stockage, journal: sortie })).toBe('indisponible');
    expect(sortie.lignes).toEqual(['runax:sante stockage=postgres indisponible : Error (ECONNREFUSED)']);
  });

  it('un code d’erreur inattendu n’est pas recopié, ni une valeur qui n’est pas une erreur', async () => {
    const bizarre = Object.assign(new Error('x'), { code: 'base.exemple.test:5432\nligne' });
    const sortie = journal();

    expect(await etatDuStockage({ stockage: fauxStockage(() => Promise.reject(bizarre)), journal: sortie })).toBe(
      'indisponible',
    );
    expect(await etatDuStockage({ stockage: fauxStockage(() => Promise.reject('texte libre')), journal: sortie })).toBe(
      'indisponible',
    );
    expect(sortie.lignes).toEqual([
      'runax:sante stockage=postgres indisponible : Error',
      'runax:sante stockage=postgres indisponible : erreur inconnue',
    ]);
  });

  it('un stockage qui ne répond pas dans le délai donne « indisponible »', async () => {
    const stockage = fauxStockage(() => new Promise(() => undefined));
    const sortie = journal();

    expect(await etatDuStockage({ stockage, delaiMs: 20, journal: sortie })).toBe('indisponible');
    expect(sortie.lignes).toEqual(['runax:sante stockage=postgres indisponible : DelaiDepasse']);
  });

  it('un résultat est réutilisé pendant la période de mémoire, puis le stockage est relu', async () => {
    const stockage = fauxStockage(() => Promise.resolve(null));
    const options = { stockage, memoireMs: 5_000, journal: journal() };

    expect(await etatDuStockage({ ...options, maintenantMs: 1_000 })).toBe('ok');
    expect(await etatDuStockage({ ...options, maintenantMs: 5_999 })).toBe('ok');
    expect(stockage.appels).toBe(1);
    expect(await etatDuStockage({ ...options, maintenantMs: 6_000 })).toBe('ok');
    expect(stockage.appels).toBe(2);
  });

  it('un échec aussi est réutilisé : des appels répétés ne relancent pas la lecture', async () => {
    const stockage = fauxStockage(() => Promise.reject(new Error('panne')));
    const options = { stockage, memoireMs: 5_000, journal: journal() };

    expect(await etatDuStockage({ ...options, maintenantMs: 0 })).toBe('indisponible');
    expect(await etatDuStockage({ ...options, maintenantMs: 4_000 })).toBe('indisponible');
    expect(stockage.appels).toBe(1);
    expect(options.journal.lignes).toHaveLength(1);
  });
});

describe('santé du serveur : rapport public', () => {
  it('un stockage joignable donne application et stockage « ok », sans secret', async () => {
    const stockage = fauxStockage(() => Promise.resolve(null));
    const rapport = await rapportSante({ stockage, journal: journal() });

    expect(rapport).toEqual({ etat: 'ok', application: 'ok', stockage: 'ok' });
    expect(JSON.stringify(rapport)).not.toMatch(/postgres:\/\/|password|secret|RUNAX_/i);
  });

  it('un stockage en panne laisse l’application « ok » et l’état global « indisponible »', async () => {
    const stockage = fauxStockage(() => Promise.reject(new Error('panne')));
    const rapport = await rapportSante({ stockage, journal: journal() });

    expect(rapport).toEqual({ etat: 'indisponible', application: 'ok', stockage: 'indisponible' });
  });
});
