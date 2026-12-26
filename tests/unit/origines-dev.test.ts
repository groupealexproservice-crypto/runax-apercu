import { describe, expect, it } from 'vitest';
import nextConfig from '@/next.config';

describe('origines du serveur de développement', () => {
  it('autorise 127.0.0.1 pour que la page introuvable de l’administration puisse s’afficher', () => {
    expect(nextConfig.allowedDevOrigins).toContain('127.0.0.1');
  });
});
