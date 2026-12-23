import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => ({ get: () => null }),
}));

const { generateMetadata } = await import('@/app/[...slug]/page');
const { MARQUE } = await import('@/lib/ecosysteme/marque');

describe('titre du document des pages de contenu', () => {
  it('ne répète pas la marque quand le titre de la page la contient déjà', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ['contact'] }) });
    expect(meta.title).toEqual({ absolute: `Écrire à ${MARQUE}` });
  });

  it('laisse le gabarit ajouter la marque aux autres titres', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ['faq'] }) });
    expect(typeof meta.title).toBe('string');
    expect(String(meta.title)).not.toContain(MARQUE);
  });
});
