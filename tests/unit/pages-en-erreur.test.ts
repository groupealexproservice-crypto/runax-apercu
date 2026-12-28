import { existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ErreurDuSite from '@/app/error';
import SiteEnErreur from '@/app/global-error';
import ErreurDeMonEspace from '@/app/mon-espace/error';
import { FournisseurLangue } from '@/components/i18n/Langue';
import type { Locale } from '@/lib/i18n/locales';

/** Ce que voit une personne quand le serveur n'a pas pu préparer sa page. */
const erreur = (message: string, digest?: string) => Object.assign(new Error(message), digest ? { digest } : {});

const rendre = (Page: typeof ErreurDuSite, langue: Locale, error: unknown) =>
  renderToStaticMarkup(
    createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, createElement(Page, { error, retry: vi.fn() })),
  );

describe('page en erreur', () => {
  it.each([
    ['le site', ErreurDuSite],
    ['Mon espace', ErreurDeMonEspace],
  ] as const)('%s : dit la panne, propose de réessayer ou d’écrire, dans la langue de la page', (_, Page) => {
    const francais = rendre(Page, 'fr', erreur('Connexion refusée', '1234567'));
    expect(francais).toContain('role="alert"');
    expect(francais).toMatch(/<h1[^>]*>Cette page n’a pas pu s’afficher<\/h1>/);
    expect(francais).toMatch(/<button type="button"[^>]*>Réessayer<\/button>/);
    expect(francais).toContain('href="/contact"');
    expect(francais).toContain('1234567');
    const anglais = rendre(Page, 'en', erreur('Connexion refusée', '1234567'));
    expect(anglais).toContain('This page could not be displayed');
    expect(anglais).toContain('href="/en/contact"');
    expect(anglais).toContain('1234567');
  });

  it('ne montre jamais le message technique, ni de code quand il n’y en a pas', () => {
    for (const error of [erreur('mot de passe de la base'), 'mot de passe de la base', undefined]) {
      const page = rendre(ErreurDuSite, 'fr', error);
      expect(page).not.toContain('mot de passe de la base');
      expect(page).not.toMatch(/undefined|joignez ce code/);
    }
  });

  it('si la mise en page elle-même échoue : un document entier, dans les deux langues, qui se passe de JavaScript', () => {
    const page = renderToStaticMarkup(createElement(SiteEnErreur));
    expect(page).toMatch(/^<html lang="fr-CA"><head><title>Erreur · RUNAX<\/title>/);
    expect(page).toContain('aria-label="RUNAX"');
    expect(page).toMatch(/<a class="hors-ligne__bouton" href="">Réessayer<\/a>/);
    expect(page).toMatch(/lang="en">This page could not be displayed\./);
    expect(page).not.toContain('<script');
    const feuille = /<link rel="stylesheet" href="([^"]+)"/.exec(page)?.[1] ?? '';
    expect(existsSync(`public${feuille}`)).toBe(true);
  });
});
