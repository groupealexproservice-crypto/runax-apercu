import { describe, expect, it } from 'vitest';
import { formaterTemps } from '@/lib/domain/temps';
import { lireStrategie } from '@/lib/performance-lab/strategie';
import {
  lireRavitaillements,
  prevuEtRealise,
  saisieDepuis,
  type SortieCourue,
} from '@/lib/performance-lab/strategies-gardees';
import { strategieDeTest, suiteStrategiesCourse } from '../partages/strategies-course';
import { stockageJsonDeTest } from '../partages/stockages';

describe('ravitaillements écrits', () => {
  it('se rangent du départ à l’arrivée ; une ligne vide est ignorée', () => {
    const champs = { lieu1: '7,5', prevu1: ' Eau, 200 ml ', lieu3: '0', pris3: 'Gel, 1', lieu6: '10', prevu6: 'Eau' };
    expect(lireRavitaillements(champs, 10_000)).toEqual({
      items: [
        { placeM: 0, prevu: '', pris: 'Gel, 1' },
        { placeM: 7500, prevu: 'Eau, 200 ml', pris: '' },
        { placeM: 10_000, prevu: 'Eau', pris: '' },
      ],
    });
    expect(lireRavitaillements({}, 10_000)).toEqual({ items: [] });
  });

  it('chaque défaut est dit sur son champ', () => {
    const champs = {
      ...{ lieu1: 'au pont', prevu1: 'Eau', lieu2: '10,1', prevu2: 'Eau', lieu3: '5' },
      ...{ prevu4: 'Eau', lieu5: '6', pris5: 'a'.repeat(121) },
    };
    expect(lireRavitaillements(champs, 10_000)).toEqual({
      erreurs: { lieu1: 'lieu', lieu2: 'horsCourse', prevu3: 'vide', lieu4: 'lieu', pris5: 'long' },
    });
  });
});

describe('scénario repris dans le calcul', () => {
  it('la saisie redonne la même stratégie, au mètre près', () => {
    const ecrits = { km: (metres: number) => String(metres / 1000).replace('.', ','), temps: formaterTemps };
    const semi = { distance: '21,0975', temps: '1:45:00', terrain: 'montagne', fin1: '4,125', fin2: '18' };
    for (const strategie of [
      strategieDeTest(),
      strategieDeTest({ ...semi, montee1: '320' }),
      strategieDeTest({ fin2: '', montee2: '', monteeArrivee: '45' }),
    ]) {
      expect(lireStrategie(saisieDepuis(strategie, ecrits))).toEqual(strategie);
    }
  });
});

describe('prévu et réalisé', () => {
  const couru = { etat: 'couru' as const, resultatS: 3055, distanceM: 10_000 };
  const passages = { v: 1 as const, secondes: Array.from({ length: 10 }, () => 305) };
  const sortie: SortieCourue = { distanceM: 10_000, dureeS: 3060, origine: 'fichier', passages };
  const comparer = (
    change: Partial<SortieCourue> | null,
    objectif: Parameters<typeof prevuEtRealise>[1],
    strategie = strategieDeTest(),
  ) => {
    const lue = prevuEtRealise(strategie, objectif, change && { ...sortie, ...change });
    if (typeof lue === 'string') throw new Error(`Comparaison attendue : ${lue}.`);
    return lue;
  };
  const lire = (change: Partial<SortieCourue> | null, strategie = strategieDeTest()) =>
    comparer(change, couru, strategie);

  it('rien à comparer avant le résultat, ni quand l’objectif a changé de distance', () => {
    for (const etat of ['prevu', 'abandonne'] as const) {
      expect(prevuEtRealise(strategieDeTest(), { ...couru, etat, resultatS: null }, sortie)).toBe('avant');
    }
    for (const distanceM of [null, 5000, 10_001]) {
      expect(prevuEtRealise(strategieDeTest(), { ...couru, distanceM }, sortie)).toBe('autreDistance');
    }
  });

  it('sans temps par kilomètre, seul le total se compare, et la raison est dite', () => {
    expect(lire({})).toMatchObject({ totalS: 3055, ecartS: 55, raison: null });
    expect(
      [
        lire(null),
        lire({ origine: 'strava' }),
        lire({ distanceM: 9950 }),
        lire({ passages: null }),
        // Des temps qui dépassent la durée de la sortie ne sont pas ceux de cette sortie.
        lire({ dureeS: 2900 }),
        lire({}, strategieDeTest({ fin1: '4,5' })),
      ].map((lue) => [lue.totalS, lue.ecartS, lue.troncons, lue.raison]),
    ).toEqual(
      ['sansSortie', 'strava', 'distance', 'sansPassages', 'sansPassages', 'bornes'].map((raison) => [
        ...[3055, 55, null, raison],
      ]),
    );
  });

  it('sans temps écrit, seule une sortie de la bonne distance donne le total ; jamais une activité de Strava', () => {
    const sansTemps = { ...couru, resultatS: null };
    const lue = (change: Partial<SortieCourue> | null) => comparer(change, sansTemps);
    expect(lue({ passages: null })).toMatchObject({ totalS: 3060, ecartS: 60, source: 'sortie', troncons: null });
    for (const change of [null, { origine: 'strava' as const }, { distanceM: 12_000 }]) {
      expect(lue(change)).toMatchObject({ totalS: null, ecartS: null, troncons: null });
    }
  });

  it('les temps prévus des tronçons font le temps visé', () => {
    const troncons = lire({}).troncons ?? [];
    const somme = (borne: 'min' | 'max') => troncons.reduce((total, { prevuS }) => total + prevuS[borne], 0);
    // Une allure plus lente dans une montée va avec une allure plus rapide ailleurs : les bornes encadrent le temps visé.
    expect(somme('min')).toBeLessThanOrEqual(3000);
    expect(somme('max')).toBeGreaterThanOrEqual(3000);
    expect(troncons.reduce((total, { realiseS }) => total + realiseS, 0)).toBe(3060);
  });
});

describe('JSON', () => suiteStrategiesCourse(stockageJsonDeTest));
