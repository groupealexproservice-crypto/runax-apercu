import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import manifest from '@/app/manifest';
import { COULEUR_BARRE, THEME_PAR_DEFAUT } from '@/lib/theme';
import nextConfig from '@/next.config';
import { dimensionsPng, FICHIERS_PUBLICS, ICONE_SITE, ICONES, svgIcone } from '../../scripts/marque.mjs';

/**
 * Application installable (A5) : manifeste, icônes provisoires produites par `npm run icones`, page hors ligne
 * statique, interrupteur de secours et en-tête Permissions-Policy : la géolocalisation n'est permise que sur ce site.
 */

const RACINE = process.cwd();
const PERMISSIONS_ATTENDUES =
  'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), screen-wake-lock=(self), interest-cohort=()';

function lire(chemin: string): string {
  return readFileSync(join(RACINE, chemin), 'utf8');
}

describe('Manifeste de l’application', () => {
  const m = manifest();

  it('garde le nom BENEX ATHLETIC et des adresses relatives, sans domaine figé', () => {
    expect(m.name).toBe('BENEX ATHLETIC');
    expect(m.short_name).toBe('BENEX ATHLETIC');
    expect(m.id).toBe('/');
    expect(m.start_url).toBe('/');
    expect(m.scope).toBe('/');
    expect(m.display).toBe('standalone');
    expect(m.orientation).toBe('any');
    expect(m.prefer_related_applications).toBe(false);
    expect(m.lang).toBe('fr-CA');
    // La barre et l'écran de démarrage ont le fond du thème de départ (lib/theme.ts).
    expect(m.theme_color).toBe(COULEUR_BARRE[THEME_PAR_DEFAUT]);
    expect(m.background_color).toBe(COULEUR_BARRE[THEME_PAR_DEFAUT]);
    expect(JSON.stringify(m)).not.toMatch(/https?:|runax\.ca|www\./);
  });

  it('déclare des icônes PNG qui existent, à la taille annoncée, dont une adaptable (maskable)', () => {
    const icones = m.icons ?? [];
    expect(icones.map((icone) => `${icone.sizes} ${icone.purpose}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '512x512 maskable',
    ]);
    for (const icone of icones) {
      const chemin = join('public', icone.src);
      expect(existsSync(join(RACINE, chemin)), chemin).toBe(true);
      expect(icone.type).toBe('image/png');
      const dimensions = dimensionsPng(readFileSync(join(RACINE, chemin)));
      expect(`${dimensions?.largeur}x${dimensions?.hauteur}`, chemin).toBe(icone.sizes);
      expect(
        ICONES.some((attendue) => attendue.chemin === chemin),
        chemin,
      ).toBe(true);
    }
  });

  it('l’icône Apple fait 180 px et toutes les icônes générées sont à leur taille', () => {
    expect(ICONES.find((icone) => icone.chemin === 'app/apple-icon.png')?.taille).toBe(180);
    for (const icone of ICONES) {
      const dimensions = dimensionsPng(readFileSync(join(RACINE, icone.chemin)));
      expect(dimensions, icone.chemin).toEqual({ largeur: icone.taille, hauteur: icone.taille });
    }
  });
});

describe('Métadonnées iOS et Android', () => {
  it('déclarent l’application web capable, le titre, la barre d’état et la zone sûre, sans domaine figé', () => {
    const source = lire('app/layout.tsx');
    expect(source).toContain('appleWebApp');
    expect(source).toContain('capable: true');
    expect(source).toContain('apple-mobile-web-app-capable');
    expect(source).toContain('title: MARQUE');
    expect(source).toContain("statusBarStyle: 'black-translucent'");
    expect(source).toContain("viewportFit: 'cover'");
    expect(source).toContain('formatDetection');
    expect(source).not.toMatch(/runax\.ca/);
  });
});

describe('Icône du site', () => {
  it('est celle que produit `npm run icones`, sans texte à lire ni police à installer, dans la zone sûre du masque', () => {
    const svg = lire(ICONE_SITE.chemin);
    expect(svg).toBe(svgIcone(ICONE_SITE));
    expect(svg).not.toMatch(/<text|<image|href=|font-family/i);
    // Le symbole tient dans un carré de 100 unités sur 94 : sa demi-diagonale reste sous 80 % du demi-côté (Android).
    const adaptable = ICONES.find((icone) => icone.chemin.includes('maskable'));
    expect(Math.hypot(50, 47) * (adaptable?.echelle ?? 1)).toBeLessThanOrEqual(70 * 0.8);
  });
});

describe('Page hors ligne et service worker', () => {
  it('la page hors ligne est statique : ni script, ni style en ligne, ni ressource externe', () => {
    const page = lire('public/hors-ligne.html');
    expect(page).toContain('<html lang="fr-CA">');
    expect(page).toContain('<meta name="robots" content="noindex" />');
    expect(page).toContain('<h1>Vous êtes hors ligne</h1>');
    expect(page).not.toMatch(/<script|<style|\sstyle=|\son[a-z]+=/i);
    const adresses = [...page.matchAll(/\s(?:src|href)="([^"]*)"/g)].map((resultat) => resultat[1]);
    expect(adresses).toEqual(['/hors-ligne.css', '']);
  });

  it('les fichiers gardés par le service worker sont des fichiers publics permis, et existent', () => {
    const source = lire('public/sw.js');
    const liste = /const FICHIERS_HORS_LIGNE = \[([^\]]*)\]/.exec(source)?.[1] ?? '';
    const chemins = [...liste.matchAll(/'(\/[^']+)'|PAGE_HORS_LIGNE/g)].map((resultat) =>
      resultat[1] ? resultat[1] : '/hors-ligne.html',
    );
    expect(chemins).toEqual(['/hors-ligne.html', '/hors-ligne.css']);
    for (const chemin of chemins) {
      expect(FICHIERS_PUBLICS).toContain(`public${chemin}`);
      expect(existsSync(join(RACINE, 'public', chemin)), chemin).toBe(true);
    }
  });

  it('le service worker et son retrait de secours visent les mêmes caches (préfixe « runax- »)', () => {
    const prefixe = /const PREFIXE_CACHES = '([^']+)'/;
    expect(prefixe.exec(lire('public/sw.js'))?.[1]).toBe('runax-');
    expect(prefixe.exec(lire('components/layout/ServiceWorker.tsx'))?.[1]).toBe('runax-');
  });
});

describe('Interrupteur de secours RUNAX_PWA_DESACTIVEE', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('est faux par défaut : l’application est installable', async () => {
    vi.stubEnv('RUNAX_PWA_DESACTIVEE', '');
    vi.resetModules();
    const { config } = await import('@/lib/config');
    expect(config.pwaDesactivee).toBe(false);
  });

  it('à true, désactive le service worker sans nouveau build', async () => {
    vi.stubEnv('RUNAX_PWA_DESACTIVEE', ' TRUE ');
    vi.resetModules();
    const { config } = await import('@/lib/config');
    expect(config.pwaDesactivee).toBe(true);
  });
});

describe('En-tête Permissions-Policy', () => {
  it('reste inchangé : géolocalisation, caméra, micro et paiement bloqués sur tout le site', async () => {
    const regles = (await nextConfig.headers?.()) ?? [];
    const valeurs = regles.flatMap((regle) =>
      regle.headers.filter((entete) => entete.key.toLowerCase() === 'permissions-policy'),
    );
    expect(valeurs.map((entete) => entete.value)).toEqual([PERMISSIONS_ATTENDUES]);
    expect(regles.find((regle) => regle.headers.some((entete) => entete.key === 'Permissions-Policy'))?.source).toBe(
      '/:path*',
    );
  });
});
