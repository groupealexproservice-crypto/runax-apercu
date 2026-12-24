import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import { liens } from '../partages/pages-rendues';

/**
 * Après l'inscription, la personne revient à la page qui l'y a menée (un challenge à rejoindre), dans sa langue. La
 * création du compte et la redirection sont simulées ; le parcours complet est dans tests/e2e/challenges-collectifs.spec.ts.
 */
const etat = vi.hoisted(() => ({ langue: 'fr' as Locale, comptes: 0 }));

class Redirection extends Error {}

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useActionState: (action: unknown) => [{}, action, false],
}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/compte/inscription',
  redirect: (adresse: string) => {
    throw new Redirection(adresse);
  },
}));
vi.mock('@/lib/i18n/serveur', async () => {
  const { cibleDuLien } = await import('@/lib/i18n/pages');
  return {
    langueDeLaRequete: async () => etat.langue,
    adresseDansLaLangue: async (href: string) => cibleDuLien(etat.langue, href).href,
  };
});
vi.mock('@/lib/serveur/limitation', () => ({ autoriser: async () => true }));
vi.mock('@/lib/serveur/requete', () => ({ adresseClient: async () => '192.0.2.1' }));
vi.mock('@/lib/serveur/vue', () => ({ usagerConnecte: async () => null, usagerCourant: async () => null }));
vi.mock('@/lib/serveur/cookie-session', () => ({
  poserSession: async () => undefined,
  NOM_COOKIE_DEFI: 'defi',
}));
vi.mock('@/lib/serveur/second-facteur', () => ({}));
vi.mock('@/lib/serveur/comptes', () => ({
  creerCompte: async () => {
    etat.comptes += 1;
    return { jeton: 'jeton-test' };
  },
}));

const { inscrire } = await import('@/lib/actions/compte');
const { FournisseurLangue } = await import('@/components/i18n/Langue');
const inscription = await import('@/app/compte/inscription/page');
const connexion = await import('@/app/compte/connexion/page');

type PageDeCompte = (props: {
  searchParams: Promise<{ suite?: string | string[] }>;
}) => Promise<Parameters<typeof renderToStaticMarkup>[0]>;

async function ouvrir(page: PageDeCompte, suite?: string): Promise<string> {
  const contenu = await page({ searchParams: Promise.resolve(suite === undefined ? {} : { suite }) });
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue: 'fr', langues: ['fr', 'en'] }, contenu));
}
/** Page de retour envoyée avec le formulaire. */
const suiteEnvoyee = (html: string) => /<input type="hidden" name="suite" value="([^"]*)"/.exec(html)?.[1];

async function apresInscription(suite?: string): Promise<string> {
  const formulaire = new FormData();
  const champs = {
    pseudo: 'coureuse_test',
    courriel: 'coureuse@example.test',
    motDePasse: 'une-phrase-assez-longue',
    pays: 'CA-QC',
    naissance: '1990-05-20',
    politique: 'on',
    ...(suite === undefined ? {} : { suite }),
  };
  for (const [nom, valeur] of Object.entries(champs)) formulaire.set(nom, valeur);
  try {
    return JSON.stringify(await inscrire({}, formulaire));
  } catch (erreur) {
    if (erreur instanceof Redirection) return erreur.message;
    throw erreur;
  }
}

beforeEach(() => {
  etat.langue = 'fr';
  etat.comptes = 0;
});

describe('reprise après l’inscription', () => {
  it('le formulaire garde la page d’où vient la personne, et le passage par la connexion aussi', async () => {
    const suite = '?suite=%2Fchallenges%2Fhiver';
    const compte = await ouvrir(inscription.default, '/challenges/hiver');
    expect(suiteEnvoyee(compte)).toBe('/challenges/hiver');
    expect(liens(compte)).toContain(`/compte/connexion${suite}`);
    const session = await ouvrir(connexion.default, '/challenges/hiver');
    expect(suiteEnvoyee(session)).toBe('/challenges/hiver');
    expect(liens(session)).toContain(`/compte/inscription${suite}`);
  });

  it('sans page d’origine, les liens restent simples ; une adresse extérieure n’est pas gardée', async () => {
    for (const suite of [undefined, 'https://exemple.test/']) {
      const html = await ouvrir(inscription.default, suite);
      expect(suiteEnvoyee(html)).toBe('/mon-espace');
      expect(liens(html)).toContain('/compte/connexion');
    }
  });

  it('rouvre la page d’où vient la personne, dans sa langue', async () => {
    expect(await apresInscription('/challenges/hiver')).toBe('/challenges/hiver');
    etat.langue = 'en';
    expect(await apresInscription('/challenges/hiver')).toBe('/en/challenges/hiver');
    expect(etat.comptes).toBe(2);
  });

  it('sans page, ou avec une adresse extérieure, ouvre Mon espace', async () => {
    expect(await apresInscription()).toBe('/mon-espace');
    expect(await apresInscription('https://exemple.test/')).toBe('/mon-espace');
    expect(await apresInscription('//exemple.test')).toBe('/mon-espace');
  });
});
