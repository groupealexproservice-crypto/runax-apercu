import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import { liens, textes } from '../partages/pages-rendues';

/**
 * Chemins vers les challenges collectifs depuis le reste du site : pied de page, communauté et challenges entre membres.
 * La carte de Mon espace a ses tests dans pages-campagnes.test.ts.
 */
const etat = vi.hoisted(() => ({ langue: 'fr' as string, connecte: false }));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useActionState: (action: unknown) => [{}, action, false],
}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => (etat.connecte ? { id: 'u1', estAdmin: false } : null),
  exigerUsager: async () => ({ id: 'u1', estAdmin: false }),
  vueDe: () => ({ usagerId: 'u1', estAdmin: false }),
}));
vi.mock('@/lib/serveur/communaute', () => ({ filCommunautaire: async () => ({ elements: [], page: 1, pages: 1 }) }));
vi.mock('@/lib/serveur/social', () => ({ challengesVisibles: async () => [] }));
vi.mock('@/lib/serveur/clubs', () => ({ mesClubs: async () => [] }));
vi.mock('@/lib/actions/social', () => ({
  actionCreerChallenge: async () => ({}),
  actionModifierChallenge: async () => ({}),
  actionCreerEvenement: async () => ({}),
  actionModifierEvenement: async () => ({}),
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { SiteFooter } = await import('@/components/layout/SiteFooter');
const communaute = await import('@/app/communaute/page');
const entreMembres = await import('@/app/communaute/challenges/page');

function rendre(contenu: ReactNode): string {
  return renderToStaticMarkup(
    createElement(FournisseurLangue, { langue: etat.langue as Locale, langues: ['fr', 'en'] }, contenu),
  );
}
/** Texte de chaque lien vers une adresse. */
const versAdresse = (html: string, href: string) =>
  [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)]
    .filter(([, adresse]) => adresse === href)
    .map(([, , contenu = '']) => contenu.replace(/<[^>]+>/g, ''));

beforeEach(() => {
  etat.langue = 'fr';
  etat.connecte = false;
});

describe('chemins vers les challenges collectifs', () => {
  it('le pied de page y mène, dans chaque langue', () => {
    expect(versAdresse(rendre(createElement(SiteFooter, { langue: 'fr' })), '/challenges')).toEqual([
      'Challenges collectifs',
    ]);
    etat.langue = 'en';
    expect(versAdresse(rendre(createElement(SiteFooter, { langue: 'en' })), '/en/challenges')).toEqual([
      'Group challenges',
    ]);
  });

  it('le pied de page mène une marque à la page Partenaires, dans chaque langue', () => {
    expect(versAdresse(rendre(createElement(SiteFooter, { langue: 'fr' })), '/partenaires')).toEqual(['Partenaires']);
    etat.langue = 'en';
    expect(versAdresse(rendre(createElement(SiteFooter, { langue: 'en' })), '/en/partenaires')).toEqual(['Partners']);
  });

  it('la communauté les distingue des challenges entre membres, et les montre aussi sans compte', async () => {
    const page = () => communaute.default({ searchParams: Promise.resolve({}) });
    const visiteur = rendre(await page());
    expect(versAdresse(visiteur, '/challenges')).toEqual(['Voir les challenges collectifs']);
    expect(liens(visiteur)).not.toContain('/communaute/challenges');
    expect(textes(visiteur).join(' ')).toContain('une sortie par semaine suffit');
    etat.connecte = true;
    const membre = rendre(await page());
    expect(versAdresse(membre, '/challenges')).toEqual(['Challenges collectifs']);
    expect(versAdresse(membre, '/communaute/challenges')).toEqual(['Challenges entre membres']);
  });

  it('la page des challenges entre membres renvoie aux challenges collectifs', async () => {
    const html = rendre(await entreMembres.default({ searchParams: Promise.resolve({}) }));
    expect(versAdresse(html, '/challenges')).toEqual(['les challenges collectifs']);
  });
});
