import path from 'node:path';
import { config } from '@/lib/config';
import { creerMagasin } from './stockage';

/** Magasin de l'instance : le dossier vient de RUNAX_DATA_DIR. */
export const magasin = creerMagasin(path.resolve(process.cwd(), config.dataDir));
