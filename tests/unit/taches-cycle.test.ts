import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Stockage } from '@/lib/serveur/depots';
import { demarrerTaches, reinitialiserTachesPourTests, type ArreterTaches } from '@/lib/serveur/taches';

vi.mock('server-only', () => ({}));

const journal = { info: () => undefined, warn: () => undefined, error: () => undefined };

function attendre(ms: number): Promise<void> {
  return new Promise((resoudre) => setTimeout(resoudre, ms));
}

/** Stockage dont la première transaction reste bloquée jusqu’à libération : le tour de tâches attend. */
function stockageSuspendu(): {
  stockage: Stockage;
  transactions: () => number;
  demarre: Promise<void>;
  liberer: () => void;
} {
  let transactions = 0;
  let liberer: () => void = () => undefined;
  let signaler: () => void = () => undefined;
  const barriere = new Promise<void>((resoudre) => {
    liberer = () => {
      resoudre();
    };
  });
  const demarre = new Promise<void>((resoudre) => {
    signaler = () => {
      resoudre();
    };
  });
  const panne = () => {
    throw new Error('tour-test');
  };
  const stockage: Stockage = {
    type: 'json',
    lire: panne,
    transaction: async () => {
      transactions += 1;
      signaler();
      await barriere;
      throw new Error('tour-test');
    },
    fermer: async () => undefined,
  };
  return { stockage, transactions: () => transactions, demarre, liberer };
}

describe('cycle de vie des tâches planifiées', () => {
  let arreter: ArreterTaches | undefined;
  let liberer: () => void = () => undefined;

  afterEach(async () => {
    liberer();
    if (arreter) await arreter();
    arreter = undefined;
    reinitialiserTachesPourTests();
  });

  it('à l’arrêt, attend la fin du tour déjà commencé', async () => {
    const suspendu = stockageSuspendu();
    liberer = () => {
      suspendu.liberer();
    };
    arreter = demarrerTaches(40, { stockage: suspendu.stockage, journal });
    await suspendu.demarre;
    let arretFini = false;
    const arret = arreter().then(() => {
      arretFini = true;
    });
    await attendre(30);
    expect(arretFini).toBe(false);
    suspendu.liberer();
    await arret;
    expect(arretFini).toBe(true);
  });

  it('après l’arrêt, aucun nouveau tour ne démarre', async () => {
    const suspendu = stockageSuspendu();
    liberer = () => {
      suspendu.liberer();
    };
    arreter = demarrerTaches(30, { stockage: suspendu.stockage, journal });
    await suspendu.demarre;
    const pendant = suspendu.transactions();
    const arret = arreter();
    suspendu.liberer();
    await arret;
    const apres = suspendu.transactions();
    await attendre(80);
    expect(suspendu.transactions()).toBe(apres);
    expect(pendant).toBeGreaterThan(0);
  });

  it('un tour en cours n’est pas relancé par l’intervalle', async () => {
    const suspendu = stockageSuspendu();
    liberer = () => {
      suspendu.liberer();
    };
    arreter = demarrerTaches(25, { stockage: suspendu.stockage, journal });
    await suspendu.demarre;
    await attendre(70);
    expect(suspendu.transactions()).toBe(1);
  });

  it('un second démarrage dans le même processus ne lance pas un autre planificateur', async () => {
    const suspendu = stockageSuspendu();
    liberer = () => {
      suspendu.liberer();
    };
    const premier = demarrerTaches(40, { stockage: suspendu.stockage, journal });
    const second = demarrerTaches(40, { stockage: suspendu.stockage, journal });
    arreter = premier;
    expect(second).toBe(premier);
    await suspendu.demarre;
    expect(suspendu.transactions()).toBe(1);
  });
});
