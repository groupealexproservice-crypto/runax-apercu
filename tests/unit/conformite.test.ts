import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { consentementsDe } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { creerMagasin } from '@/lib/serveur/stockage';
import { MAINTENANT, suiteConformite } from '../partages/conformite';
import { stockageJsonDeTest } from '../partages/stockages';

suiteConformite(stockageJsonDeTest);

describe('conformité : fichier JSON', () => {
  let dossier = '';
  let stockage: Stockage;

  function options() {
    return { stockage, maintenant: MAINTENANT };
  }

  async function ecrire(donnees: Record<string, unknown>): Promise<void> {
    await writeFile(
      path.join(dossier, 'donnees.json'),
      JSON.stringify({
        version: 1,
        usagers: [],
        sessions: [],
        sorties: [],
        blocages: [],
        signalements: [],
        ...donnees,
      }),
    );
  }

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-conformite-'));
    stockage = creerStockageJson(creerMagasin(dossier));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  it('un fichier d’avant le registre des consentements se lit sans erreur, et un registre mal formé est refusé', async () => {
    await ecrire({});
    expect(await consentementsDe('personne', options())).toEqual([]);

    await ecrire({ consentements: 'non' });
    await expect(consentementsDe('personne', options())).rejects.toThrow('pas la forme attendue');
  });
});
