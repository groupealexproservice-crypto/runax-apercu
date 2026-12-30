import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll } from 'vitest';

// Vitest exécute ce fichier dans chaque suite, avant le chargement du code testé.
// Le stockage JSON de secours ne doit être partagé ni entre fichiers ni avec les données de l’application.
const ancien = process.env.RUNAX_DATA_DIR;
const dossier = mkdtempSync(join(tmpdir(), 'runax-tests-'));
process.env.RUNAX_DATA_DIR = dossier;

afterAll(() => {
  if (ancien === undefined) delete process.env.RUNAX_DATA_DIR;
  else process.env.RUNAX_DATA_DIR = ancien;
  rmSync(dossier, { recursive: true, force: true });
});
