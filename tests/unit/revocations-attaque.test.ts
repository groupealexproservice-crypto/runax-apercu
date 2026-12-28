import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { creerMagasin } from '@/lib/serveur/stockage';
import { suiteAttaque } from '../partages/revocations-attaque';

suiteAttaque(async () => {
  const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-attaque-json-'));
  return {
    stockage: creerStockageJson(creerMagasin(dossier)),
    acces: { RUNAX_STOCKAGE: 'json', RUNAX_DATA_DIR: dossier },
    fermer: () => rm(dossier, { recursive: true, force: true }),
  };
});
