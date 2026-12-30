import { afterEach, describe, expect, it, vi } from 'vitest';
import { sansAttendreLeDisque } from '../postgres/connexion';

/** Port fermé : une tentative de connexion se voit, elle échoue. */
const LOCALE = 'postgres://postgres@localhost:1/runax_ci';
const AILLEURS = 'postgres://postgres@base.example.test:1/runax_ci';

describe('Tests PostgreSQL · le réglage du disque ne touche que le conteneur jetable de la CI', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['un poste de travail', undefined, LOCALE],
    ['une valeur approchante', '1', LOCALE],
    ['la CI, avec une base qui n’est pas sur la machine', 'true', AILLEURS],
    [
      'la CI, avec une adresse qui commence seulement comme la bonne',
      'true',
      LOCALE.replace('localhost', 'localhost.example.test'),
    ],
  ])('%s : aucune connexion, rien à remettre', async (_cas, actions, url) => {
    vi.stubEnv('GITHUB_ACTIONS', actions);
    await expect((await sansAttendreLeDisque(url))()).resolves.toBeUndefined();
  });

  it('dans la CI, sur sa propre machine : le serveur est bien appelé', async () => {
    vi.stubEnv('GITHUB_ACTIONS', 'true');
    await expect(sansAttendreLeDisque(LOCALE)).rejects.toMatchObject({ code: 'ECONNREFUSED' });
  });
});
