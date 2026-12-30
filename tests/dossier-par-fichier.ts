import { join } from 'node:path';

/**
 * Chaque fichier de test a son dossier de données. Sans lui, un test qui abîme exprès le sien (une panne, une copie illisible)
 * faisait échouer, de temps en temps, un autre joué au même moment.
 */
process.env.RUNAX_DATA_DIR = join(process.env.RUNAX_DATA_DIR ?? '', `fichier-${process.env.VITEST_WORKER_ID ?? '0'}`);
