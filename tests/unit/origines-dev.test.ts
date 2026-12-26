import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import nextConfig from '@/next.config';

describe('origines du serveur de développement', () => {
  it('autorise 127.0.0.1 pour que la page introuvable de l’administration puisse s’afficher', () => {
    expect(nextConfig.allowedDevOrigins).toContain('127.0.0.1');
  });

  it('ne fait appliquer ce blocage d’origine que par le serveur de développement', () => {
    const source = readFileSync(path.join(process.cwd(), 'node_modules/next/dist/server/lib/router-server.js'), 'utf8');
    expect(source).toMatch(/if \(development\) \{\s*if \(.*blockCrossSiteDEV/);
    expect(source).not.toMatch(/if \(!development\) \{\s*if \(.*blockCrossSiteDEV/);
  });
});
