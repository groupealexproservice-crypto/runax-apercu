import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import { PRIX_ABONNEMENT_HT_CENTS, prixMensuel } from '@/lib/domain/taxes';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { locales } from '@/lib/i18n/locales';
import { getT, type MessageKey } from '@/lib/i18n/messages';

/**
 * Le nom public et le prix se lisent à un seul endroit : lib/ecosysteme/marque.ts et lib/domain/taxes.ts. Ces tests
 * relisent le code : un nom ou un prix écrit en dur ailleurs resterait faux le jour où l'un des deux change.
 */

const RACINE = process.cwd();
const DEFINITION_DU_NOM = 'lib/ecosysteme/marque.ts';
const DEFINITION_DU_PRIX = 'lib/domain/taxes.ts';

function fichiers(dossier: string): string[] {
  return readdirSync(join(RACINE, dossier), { withFileTypes: true }).flatMap((entree) => {
    const chemin = `${dossier}/${entree.name}`;
    if (entree.isDirectory()) return fichiers(chemin);
    return /\.(?:tsx?|json|css)$/.test(entree.name) ? [chemin] : [];
  });
}

const SOURCES = ['app', 'components', 'lib', 'messages'].flatMap(fichiers);

/** Lignes qui contiennent un motif, au format « fichier:ligne ». */
function lignesAvec(motif: RegExp, saufDans: string): string[] {
  return SOURCES.filter((chemin) => chemin !== saufDans).flatMap((chemin) =>
    readFileSync(join(RACINE, chemin), 'utf8')
      .split('\n')
      .flatMap((ligne, rang) => (motif.test(ligne) ? [`${chemin}:${rang + 1}`] : [])),
  );
}

/** Tous les textes d'un dictionnaire de messages, avec leur clé. */
function textesDe(valeur: unknown, cle = ''): [string, string][] {
  if (typeof valeur === 'string') return [[cle, valeur]];
  return Object.entries(valeur as Record<string, unknown>).flatMap(([nom, element]) =>
    textesDe(element, cle ? `${cle}.${nom}` : nom),
  );
}

describe('nom public', () => {
  it('n’est écrit qu’une fois dans le code du site', () => {
    expect(SOURCES.length).toBeGreaterThan(300);
    expect(SOURCES).toContain(DEFINITION_DU_NOM);
    expect(lignesAvec(new RegExp(MARQUE.replace(' ', '\\s'), 'i'), DEFINITION_DU_NOM)).toEqual([]);
  });

  it('est aussi celui de la page hors ligne, fichier statique que le code ne remplit pas', () => {
    const page = readFileSync(join(RACINE, 'public/hors-ligne.html'), 'utf8');
    expect(page).toContain(`<title>Hors ligne · ${MARQUE}</title>`);
    expect(page).toContain(`<p class="hors-ligne__marque">${MARQUE}</p>`);
    expect(page).toContain(`${MARQUE} ne garde aucune page`);
    expect(page).toContain(`${MARQUE} does not keep pages`);
    expect(page).not.toMatch(/RUNAX/i);
  });
});

describe('prix du coaching', () => {
  it('n’est écrit en chiffres que là où il est défini', () => {
    const dollars = PRIX_ABONNEMENT_HT_CENTS / 100;
    expect(SOURCES).toContain(DEFINITION_DU_PRIX);
    expect(lignesAvec(new RegExp(`\\b${dollars}(?:[.,]00)?\\s?\\$|\\$${dollars}\\b`), DEFINITION_DU_PRIX)).toEqual([]);
  });

  it('s’annonce sans les cents quand il est rond, avec eux sinon, à la manière de chaque langue', () => {
    expect(prixMensuel('fr')).toBe('35\u00a0$');
    expect(prixMensuel('en')).toBe('CA$35');
    expect(prixMensuel('fr', 4250)).toBe('42,50\u00a0$');
    expect(prixMensuel('en', 4250)).toBe('CA$42.50');
    // Un montant rond de plus de mille dollars garde son séparateur de milliers.
    expect(prixMensuel('fr', 120_000)).toBe('1\u00a0200\u00a0$');
    expect(prixMensuel('en', 120_000)).toBe('CA$1,200');
  });
});

describe('messages', () => {
  it('le nom et le prix y sont des marques, remplies pour toutes les pages', () => {
    for (const [langue, source] of [
      ['fr', fr],
      ['en', en],
    ] as const) {
      const t = getT(langue);
      const marques = textesDe(source).filter(([, texte]) => /\{(?:marque|prix)\}/.test(texte));
      expect(marques.length, langue).toBeGreaterThan(20);
      for (const [cle, texte] of textesDe(source)) {
        const rendu = t(cle as MessageKey);
        expect(rendu, `${langue} ${cle}`).not.toMatch(/\{(?:marque|prix)\}/);
        if (texte.includes('{marque}')) expect(rendu, `${langue} ${cle}`).toContain(MARQUE);
        if (texte.includes('{prix}')) expect(rendu, `${langue} ${cle}`).toContain(prixMensuel(langue));
      }
    }
    expect(locales).toEqual(['fr', 'en']);
  });

  it('en français, aucune ligne ne peut commencer par un signe ni séparer un nombre de son unité', () => {
    const t = getT('fr');
    for (const [cle] of textesDe(fr)) {
      expect(t(cle as MessageKey), cle).not.toMatch(/ [:;?!»]|« |\d (?:km|m|min|h|s)\b|\d \$/);
    }
  });
});
