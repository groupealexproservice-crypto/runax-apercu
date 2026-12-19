import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { estCoach, programmesPubliesPour } from '@/lib/serveur/coaching';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { creerMagasin } from '@/lib/serveur/stockage';
import { MAINTENANT, suiteCoachingServeur } from '../partages/coaching-serveur';
import { stockageJsonDeTest } from '../partages/stockages';

suiteCoachingServeur(stockageJsonDeTest);

describe('coaching : fichier JSON', () => {
  let dossier = '';
  let stockage: Stockage;

  function options() {
    return { stockage, maintenant: MAINTENANT };
  }

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-coaching-'));
    stockage = creerStockageJson(creerMagasin(dossier));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  it('un fichier d’avant le rôle coach se lit sans erreur, et un champ mal formé est refusé', async () => {
    await writeFile(
      path.join(dossier, 'donnees.json'),
      JSON.stringify({ version: 1, usagers: [], sessions: [], sorties: [], blocages: [], signalements: [] }),
    );
    expect(await estCoach('nobody', options())).toBe(false);
    expect(await programmesPubliesPour('nobody', options())).toEqual([]);

    await writeFile(
      path.join(dossier, 'donnees.json'),
      JSON.stringify({
        version: 1,
        usagers: [],
        sessions: [],
        sorties: [],
        blocages: [],
        signalements: [],
        coachs: 'non',
      }),
    );
    await expect(estCoach('nobody', options())).rejects.toThrow('pas la forme attendue');
  });
});
