import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LayoutChallenges from '@/app/challenges/layout';
import LayoutClubs from '@/app/clubs/layout';
import LayoutCommunaute from '@/app/communaute/layout';
import LayoutEspace from '@/app/mon-espace/layout';
import { MiseEnPageMembre } from '@/components/espace/MiseEnPageMembre';

/**
 * Menu des membres sur les pages ouvertes à tous (communauté, clubs, challenges) : un visiteur garde la page publique,
 * une personne connectée garde son menu. La session et les droits sont simulés.
 */
const etat = vi.hoisted(() => ({ usager: null as { id: string; courriel: string } | null, coach: false }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/serveur/vue', () => ({ usagerConnecte: async () => etat.usager }));
vi.mock('@/lib/serveur/coaching', () => ({ estCoach: async () => etat.coach }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/clubs/un-club',
}));

const PAGE = createElement('p', null, 'La page');
type Layout = (proprietes: { children: ReactNode }) => ReactNode;
/** Une mise en page n'est qu'un appel à MiseEnPageMembre : ses propriétés, puis ce que la personne voit. */
async function rendre(layout: Layout): Promise<string> {
  const { props } = layout({ children: PAGE }) as { props: Parameters<typeof MiseEnPageMembre>[0] };
  return renderToStaticMarkup(await MiseEnPageMembre(props));
}

const PUBLIQUES = { communaute: LayoutCommunaute, clubs: LayoutClubs, challenges: LayoutChallenges };

beforeEach(() => {
  etat.usager = null;
  etat.coach = false;
});

describe('menu des membres sur les pages ouvertes à tous', () => {
  it.each(Object.entries(PUBLIQUES))('/%s : un visiteur garde la page publique, rien autour', async (_nom, layout) => {
    expect(await rendre(layout)).toBe('<p>La page</p>');
  });

  it.each(Object.entries(PUBLIQUES))('/%s : une personne connectée garde son menu', async (_nom, layout) => {
    etat.usager = { id: 'membre', courriel: 'test-membre@example.test' };
    const html = await rendre(layout);
    expect(html).toContain('<p>La page</p>');
    expect(html).toContain('<nav aria-label="Mon espace"');
    // L'onglet « Communauté » est la section en cours, et les pages réservées ne se montrent pas.
    expect(html).toMatch(/<a aria-current="true" href="\/communaute">/);
    expect(html).not.toContain('/mon-espace/coach"');
    expect(html).not.toContain('href="/administration"');
    // Le passeport de carrière, lui, s'ouvre à chaque membre.
    expect(html).toContain('href="/mon-espace/carriere"');
  });

  it('un coach garde son espace à portée, là aussi', async () => {
    etat.usager = { id: 'coach', courriel: 'test-coach@example.test' };
    etat.coach = true;
    expect(await rendre(LayoutClubs)).toContain('href="/mon-espace/coach"');
  });

  it('Mon espace garde son menu, même le temps d’un renvoi vers la connexion', async () => {
    expect(await rendre(LayoutEspace)).toContain('<nav aria-label="Mon espace"');
  });
});
