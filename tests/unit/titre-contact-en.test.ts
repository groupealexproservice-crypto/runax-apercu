import { afterAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => ({ get: (nom: string) => (nom === 'x-runax-langue' ? 'en' : null) }),
}));
vi.stubEnv('RUNAX_LANGUES', 'fr,en');

const { generateMetadata } = await import('@/app/[...slug]/page');
const { MARQUE } = await import('@/lib/ecosysteme/marque');

afterAll(() => {
  vi.unstubAllEnvs();
});

describe('titre du document de la page Contact en anglais', () => {
  it('ne répète pas la marque quand le titre anglais la contient déjà', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ['contact'] }) });
    expect(meta.title).toEqual({ absolute: `Write to ${MARQUE}` });
  });
});
