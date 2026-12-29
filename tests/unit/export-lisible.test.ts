import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { creerMagasin, NOM_FICHIER } from '@/lib/serveur/stockage';
import { suiteExportLisible, suiteStructureExportLisible } from '../partages/export-lisible';

suiteStructureExportLisible();
suiteExportLisible(async (donnees) => {
  const dossier = await mkdtemp(join(tmpdir(), 'runax-export-lisible-'));
  await writeFile(join(dossier, NOM_FICHIER), JSON.stringify(donnees));
  return {
    stockage: creerStockageJson(creerMagasin(dossier)),
    fermer: () => rm(dossier, { recursive: true, force: true }),
  };
}, 'json');
