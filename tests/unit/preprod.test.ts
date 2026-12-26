import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RACINE = process.cwd();

function lire(chemin: string): string {
  return readFileSync(join(RACINE, chemin), 'utf8');
}

describe('Préparation préproduction', () => {
  it('fournit Dockerfile, ignore, compose et runbook, sans secret en dur', () => {
    for (const chemin of [
      'Dockerfile',
      '.dockerignore',
      'docker-compose.preprod.yml',
      'docs/deploiement/runbook-preprod-runax-ca.md',
      'docs/deploiement/guide-mobile-ios-android.md',
      '.github/workflows/preprod-docker.yml',
    ]) {
      expect(existsSync(join(RACINE, chemin)), chemin).toBe(true);
    }

    const dockerfile = lire('Dockerfile');
    expect(dockerfile).toMatch(/FROM node:22-bookworm-slim AS deps/);
    expect(dockerfile).toMatch(/AS builder/);
    expect(dockerfile).toMatch(/AS runner/);
    expect(dockerfile).toMatch(/output|standalone|\.next\/standalone/);
    expect(dockerfile).not.toMatch(/RUNAX_DATABASE_URL=postgres:\/\//);
    expect(dockerfile).not.toMatch(/RUNAX_SAUVEGARDE_CLE=\S+/);

    const compose = lire('docker-compose.preprod.yml');
    expect(compose).toContain('postgres:16');
    expect(compose).toContain('POSTGRES_HOST_AUTH_METHOD: trust');
    expect(compose).toContain('/api/sante');
    expect(compose).toContain('NEXT_PUBLIC_SITE_URL: http://localhost:3000');
    expect(compose).not.toMatch(/password:\s*\S+/i);

    const workflow = lire('.github/workflows/preprod-docker.yml');
    expect(workflow).toContain('docker-compose.preprod.yml');
    expect(workflow).toContain('/api/sante');
    expect(workflow).not.toMatch(/hosting_deploy|runax\.ca/);
  });
});
