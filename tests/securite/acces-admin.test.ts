/**
 * Un compte ordinaire n'ouvre ni les pages ni les lectures de l'équipe.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exigerEquipe } from '@/lib/serveur/acces-equipe';
import { ErreurMetier } from '@/lib/serveur/erreurs';

const etat = vi.hoisted(() => ({
  compte: { id: 'equipe', estAdmin: true } as { id: string; estAdmin: boolean } | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  notFound: () => {
    throw new Error('page introuvable');
  },
  redirect: (adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  },
}));
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.compte,
  vueDe: (compte: { id: string; estAdmin: boolean }) => ({ usagerId: compte.id, estAdmin: compte.estAdmin }),
}));
vi.mock('@/lib/serveur/indicateurs', () => ({ lireIndicateurs: async () => ({}) }));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { default: Pilotage } = await import('@/app/administration/page');
const { default: Valorisation } = await import('@/app/administration/valorisation/page');
const { default: Comptes } = await import('@/app/administration/comptes/page');
const { default: Indicateurs } = await import('@/app/administration/indicateurs/page');

async function rendre(page: () => Promise<React.ReactNode>): Promise<string> {
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue: 'fr', langues: ['fr'] }, await page()));
}

beforeEach(() => {
  etat.compte = { id: 'equipe', estAdmin: true };
});

describe('accès administration', () => {
  it('sans session, chaque page renvoie à la connexion', async () => {
    etat.compte = null;
    await expect(rendre(Pilotage)).rejects.toThrow('redirection vers /compte/connexion?suite=/administration');
    await expect(rendre(Valorisation)).rejects.toThrow(
      'redirection vers /compte/connexion?suite=/administration/valorisation',
    );
    await expect(rendre(() => Comptes({ searchParams: Promise.resolve({}) }))).rejects.toThrow(
      'redirection vers /compte/connexion?suite=/administration/comptes',
    );
    await expect(rendre(Indicateurs)).rejects.toThrow(
      'redirection vers /compte/connexion?suite=/administration/indicateurs',
    );
  });

  it('un compte ordinaire reçoit une page introuvable, sans confirmer l’existence de l’administration', async () => {
    etat.compte = { id: 'ana', estAdmin: false };
    await expect(rendre(Pilotage)).rejects.toThrow('page introuvable');
    await expect(rendre(Valorisation)).rejects.toThrow('page introuvable');
    await expect(rendre(() => Comptes({ searchParams: Promise.resolve({}) }))).rejects.toThrow('page introuvable');
    await expect(rendre(Indicateurs)).rejects.toThrow('page introuvable');
  });

  it('exigerEquipe refuse un membre, un visiteur et un identifiant vide', () => {
    expect(() => exigerEquipe({ usagerId: 'ana', estAdmin: false })).toThrow(ErreurMetier);
    expect(() => exigerEquipe({ usagerId: null, estAdmin: true })).toThrow(ErreurMetier);
    expect(() => exigerEquipe({ usagerId: null, estAdmin: false })).toThrow(ErreurMetier);
    expect(exigerEquipe({ usagerId: 'equipe', estAdmin: true })).toBe('equipe');
  });
});
