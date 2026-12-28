import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Marque } from '@/components/ui/Marque';
import { LOGO } from '@/lib/ecosysteme/logo-officiel';
import { MARQUE } from '@/lib/ecosysteme/marque';
import {
  EMPREINTE_LOGO,
  LOGO_OFFICIEL,
  moduleDuLogo,
  PAGE_HORS_LIGNE,
  pageAvecLogo,
  symboleDuLogo,
  tracesDuLogo,
} from '../../scripts/marque.mjs';

/**
 * Logo officiel : le fichier validé par le propriétaire, et tout ce qui en est tiré. Aucun tracé ne change ; seule la
 * couleur suit le thème. `npm run verif` refait ces contrôles à chaque livraison.
 */

const lire = (chemin: string) => readFileSync(join(process.cwd(), chemin), 'utf8');
const original = lire(LOGO_OFFICIEL);

/** Tout ce qui dessine : les formes, leurs mesures et leurs transformations, sans les couleurs. */
const formes = (svg: string) =>
  [...svg.matchAll(/<(?:circle|rect|path|g)\b[^>]*>/g)].map(([balise]) =>
    balise.replace(/ (?:fill|stroke)="[^"]*"/g, ''),
  );

describe('logo officiel', () => {
  it('est le fichier validé, à l’octet près', () => {
    const octets = readFileSync(join(process.cwd(), LOGO_OFFICIEL));
    expect(createHash('sha256').update(octets).digest('hex')).toBe(EMPREINTE_LOGO);
  });

  it('s’affiche dans l’interface avec les tracés d’origine, dans la couleur du texte', () => {
    const page = renderToStaticMarkup(createElement(Marque));
    expect(formes(page)).toEqual(formes(original));
    expect(formes(page).length).toBeGreaterThan(10);
    expect(page).toContain(`viewBox="0 0 ${LOGO.largeur} ${LOGO.hauteur}"`);
    expect(original).toContain(`viewBox="0 0 ${LOGO.largeur} ${LOGO.hauteur}"`);
    const couleurs = new Set([...page.matchAll(/ (?:fill|stroke)="([^"]*)"/g)].map(([, couleur]) => couleur));
    expect([...couleurs].sort()).toEqual(['currentColor', 'none']);
  });

  it('dit le nom une seule fois à un lecteur d’écran, et rien quand le lien qui l’entoure le dit déjà', () => {
    const seul = renderToStaticMarkup(createElement(Marque));
    expect(seul).toContain(`role="img" aria-label="${MARQUE}"`);
    expect(seul.split(MARQUE)).toHaveLength(2);
    const muet = renderToStaticMarkup(createElement(Marque, { muet: true }));
    expect(muet).toContain('aria-hidden="true"');
    expect(muet).not.toMatch(/role=|aria-label|<title/);
    expect(muet).not.toContain(MARQUE);
  });

  it('refuse un fichier dont les couleurs ou l’enveloppe ne sont pas celles attendues', () => {
    expect(() => tracesDuLogo(original.replace('#ffffff', '#ff0000'))).toThrow('couleur inattendue');
    expect(() => tracesDuLogo(original.replace('RUNAX', 'AUTRE'))).toThrow('enveloppe inattendue');
    expect(() => symboleDuLogo('<svg></svg>')).toThrow('Symbole introuvable');
  });

  it('la page hors ligne et le module de l’interface en sont tirés, sans retouche', () => {
    expect(lire('lib/ecosysteme/logo-officiel.ts')).toBe(moduleDuLogo(original));
    const page = lire(PAGE_HORS_LIGNE);
    expect(page).toBe(pageAvecLogo(page, original));
    expect(formes(page)).toEqual(formes(original));
  });
});
