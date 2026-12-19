/**
 * Domaine configurable de la plateforme (lib/plateforme.ts) : adresse publique et domaine principal. Le nom reste BENEX ATHLETIC.
 * Les adresses utilisent des domaines réservés aux exemples (.example, .test).
 */
import { describe, expect, it } from 'vitest';
import { domaineValide, lireIdentitePlateforme, sousDomaineStrict } from '@/lib/plateforme';

describe('domaines', () => {
  it.each(['runax.example', 'courriel.runax.example', 'xn--fole-bpa.example', 'a-b.c-d.example'])(
    'accepte %s',
    (domaine) => expect(domaineValide(domaine)).toBe(true),
  );

  it.each(['localhost', '127.0.0.1', '*.runax.example', '-tiret.example', 'plateforme..example', 'MAJ.example'])(
    'refuse %s',
    (domaine) => expect(domaineValide(domaine)).toBe(false),
  );

  it('reconnaît un sous-domaine strict, pas un domaine qui finit pareil', () => {
    expect(sousDomaineStrict('courriel.runax.example', 'runax.example')).toBe(true);
    expect(sousDomaineStrict('a.b.runax.example', 'runax.example')).toBe(true);
    expect(sousDomaineStrict('runax.example', 'runax.example')).toBe(false);
    expect(sousDomaineStrict('fauxrunax.example', 'runax.example')).toBe(false);
  });
});

describe('identité de la plateforme', () => {
  it('hors production : localhost par défaut', () => {
    expect(lireIdentitePlateforme({})).toEqual({
      adresse: 'http://localhost:3000',
      hote: 'localhost',
      domainePrincipal: 'localhost',
    });
  });

  it('déduit le domaine principal de l’adresse publique, sans « www. »', () => {
    const identite = lireIdentitePlateforme({ NEXT_PUBLIC_SITE_URL: 'https://www.runax.example/' }, true);
    expect(identite).toEqual({
      adresse: 'https://www.runax.example',
      hote: 'www.runax.example',
      domainePrincipal: 'runax.example',
    });
  });

  it('prend le domaine principal déclaré quand le site est servi depuis un sous-domaine', () => {
    const identite = lireIdentitePlateforme(
      { NEXT_PUBLIC_SITE_URL: 'https://app.runax.example', RUNAX_DOMAINE_PRINCIPAL: 'Runax.example' },
      true,
    );
    expect(identite.domainePrincipal).toBe('runax.example');
  });

  it.each([
    ['sans adresse publique', {}, /obligatoire/],
    ['en http', { NEXT_PUBLIC_SITE_URL: 'http://runax.example' }, /https/],
    ['sur localhost', { NEXT_PUBLIC_SITE_URL: 'https://localhost' }, /nom de domaine/],
    ['sur une adresse IP', { NEXT_PUBLIC_SITE_URL: 'https://192.0.2.10' }, /nom de domaine/],
    ['avec un chemin', { NEXT_PUBLIC_SITE_URL: 'https://runax.example/fr' }, /protocole et l’hôte/],
    ['avec des identifiants', { NEXT_PUBLIC_SITE_URL: 'https://moi@runax.example' }, /protocole et l’hôte/],
    ['illisible', { NEXT_PUBLIC_SITE_URL: 'plateforme' }, /pas une adresse valide/],
    [
      'servie hors du domaine principal déclaré',
      { NEXT_PUBLIC_SITE_URL: 'https://runax.example', RUNAX_DOMAINE_PRINCIPAL: 'autre.example' },
      /RUNAX_DOMAINE_PRINCIPAL/,
    ],
    [
      'avec un domaine principal invalide',
      { NEXT_PUBLIC_SITE_URL: 'https://runax.example', RUNAX_DOMAINE_PRINCIPAL: '*.example' },
      /RUNAX_DOMAINE_PRINCIPAL/,
    ],
  ])('refuse en production une adresse %s', (_cas, env, motif) => {
    expect(() => lireIdentitePlateforme(env, true)).toThrow(motif);
  });

  it('ne cite jamais la valeur refusée', () => {
    try {
      lireIdentitePlateforme({ NEXT_PUBLIC_SITE_URL: 'http://secret-interne.example' }, true);
      expect.unreachable();
    } catch (erreur) {
      expect(String(erreur)).not.toContain('secret-interne');
    }
  });
});
