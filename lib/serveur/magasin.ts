import path from 'node:path';
import { config } from '@/lib/config';
import { creerMagasin } from './stockage';

/** Magasin de l'instance : le dossier vient de RUNAX_DATA_DIR. */
// Le dossier est volontairement hors du projet (RUNAX_DATA_DIR) : l'ignorer évite de tracer tout le dépôt.
export const magasin = creerMagasin(path.resolve(/*turbopackIgnore: true*/ process.cwd(), config.dataDir));
