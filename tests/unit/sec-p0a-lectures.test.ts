import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { vi } from 'vitest';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import type { Donnees } from '@/lib/serveur/modele';
import { creerMagasin, NOM_FICHIER } from '@/lib/serveur/stockage';
import { suiteCourrielsDAutrui } from '../partages/sec-p0a-courriels';
import { suiteLecturesDeLEquipe } from '../partages/sec-p0a-equipe';
import { suiteLecturesDAutrui, type BaseDeTest } from '../partages/sec-p0a-lectures';
import { suiteNombresDAutrui } from '../partages/sec-p0a-nombres';

vi.mock('server-only', () => ({}));

const ouvrir = async (donnees: Donnees): Promise<BaseDeTest> => {
  const dossier = await mkdtemp(path.join(tmpdir(), 'runax-p0a-'));
  const fichier = path.join(dossier, NOM_FICHIER);
  await writeFile(fichier, JSON.stringify(donnees));
  return {
    stockage: creerStockageJson(creerMagasin(dossier)),
    brut: async () => JSON.parse(await readFile(fichier, 'utf8')) as Donnees,
    fermer: () => rm(dossier, { recursive: true, force: true }),
  };
};

suiteLecturesDAutrui(ouvrir, 'tout');
suiteLecturesDeLEquipe(ouvrir);
suiteNombresDAutrui(ouvrir, true);
suiteCourrielsDAutrui(ouvrir);
