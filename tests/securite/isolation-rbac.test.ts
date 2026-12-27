/**
 * Isolation et RBAC sur le stockage JSON de l’instance de test.
 */
import { rmSync } from 'node:fs';
import { afterAll, describe, vi } from 'vitest';
import { suiteIsolationRbac } from '../partages/isolation-rbac';
import { stockageJsonDeTest } from '../partages/stockages';

const { dossier } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const temporaire = mkdtempSync(join(tmpdir(), 'securite-rbac-'));
  Object.assign(process.env, { RUNAX_DATA_DIR: temporaire, RUNAX_STOCKAGE: '' });
  return { dossier: temporaire };
});
vi.mock('server-only', () => ({}));

afterAll(() => rmSync(dossier, { recursive: true, force: true }));

describe('JSON', () => suiteIsolationRbac(stockageJsonDeTest));
