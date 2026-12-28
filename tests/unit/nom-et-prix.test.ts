import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '@/app/manifest';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import { PRIX_ABONNEMENT_HT_CENTS, prixMensuel } from '@/lib/domain/taxes';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { locales } from '@/lib/i18n/locales';
import { getT, type MessageKey } from '@/lib/i18n/messages';

/**
 * Le nom public et le prix se lisent à un seul endroit : lib/ecosysteme/marque.ts et lib/domain/taxes.ts. Ces tests
 * relisent le code : un nom ou un prix écrit en dur ailleurs resterait faux le jour où l'un des deux change. Ils
 * vérifient aussi que l'ancien nom a quitté tout ce qui se voit ; tests/e2e/marque.spec.ts relit les pages servies.
 */

const RACINE = process.cwd();
const DEFINITION_DU_NOM = 'lib/ecosysteme/marque.ts';
const DEFINITION_DU_PRIX = 'lib/domain/taxes.ts';
/** Le nom affiché, et non les noms techniques, qui ne le suivent pas : `RUNAX_STOCKAGE`, `runax-statique-v3`. */
const NOM_AFFICHE = new RegExp(`\\b${MARQUE}\\b`);

/**
 * Où l'ancien nom reste dans le code, et pourquoi (docs/operations/marque-runax-01.md). Aucune page ne l'affiche : seul
 * l'export d'une personne le contient, dans le texte d'un accord donné quand la plateforme s'appelait ainsi.
 */
const ANCIEN_NOM_GARDE = {
  'lib/domain/checkout-shopify.ts': 'identifiant du produit dans la boutique',
  'lib/domain/consentements-remplaces.ts': 'texte des accords donnés sous l’ancien nom',
  'lib/ecosysteme/marque.ts': 'nom qui reste réservé',
  'lib/science/reports/charge-volume.ts': 'identifiant du format de rapport',
  'lib/serveur/chiffrement-secret.ts': 'secrets déjà chiffrés',
  'lib/theme.ts': 'thème déjà choisi, lu une fois',
};

function fichiers(dossier: string): string[] {
  return readdirSync(join(RACINE, dossier), { withFileTypes: true }).flatMap((entree) => {
    const chemin = `${dossier}/${entree.name}`;
    if (entree.isDirectory()) return fichiers(chemin);
    return /\.(?:tsx?|js|json|css|html|svg)$/.test(entree.name) ? [chemin] : [];
  });
}

const SOURCES = ['app', 'components', 'lib', 'messages'].flatMap(fichiers);

function lire(chemin: string): string {
  return readFileSync(join(RACINE, chemin), 'utf8');
}

/** Lignes qui contiennent un motif, avec leur fichier et leur rang. */
function lignesAvec(motif: RegExp, sources: readonly string[]): { lieu: string; chemin: string; ligne: string }[] {
  return sources.flatMap((chemin) =>
    lire(chemin)
      .split('\n')
      .flatMap((ligne, rang) => (motif.test(ligne) ? [{ lieu: `${chemin}:${rang + 1}`, chemin, ligne }] : [])),
  );
}

/** Fichiers où un motif se lit ailleurs que dans un commentaire, qui n'arrive jamais à l'écran. */
function fichiersAvec(motif: RegExp, sources: readonly string[]): string[] {
  const lues = lignesAvec(motif, sources).filter(({ ligne }) => !/^\s*(?:\*|\/\/|\/\*)/.test(ligne));
  return [...new Set(lues.map(({ chemin }) => chemin))].sort();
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
    expect(fichiersAvec(NOM_AFFICHE, SOURCES)).toEqual([DEFINITION_DU_NOM]);
  });

  it('l’ancien nom ne reste que là où un identifiant ou une preuve l’exige, jamais dans un texte à lire', () => {
    expect(fichiersAvec(/benex/i, [...SOURCES, ...fichiers('public')])).toEqual(Object.keys(ANCIEN_NOM_GARDE).sort());
    expect(JSON.stringify([fr, en, manifest()])).not.toMatch(/benex/i);
    // La constante sert à réserver le nom, et rien d'autre : aucun écran ni courriel ne la prend.
    expect(fichiersAvec(/\bANCIENNE_MARQUE\b/, SOURCES)).toEqual(['lib/domain/comptes.ts', DEFINITION_DU_NOM]);
    // Les textes remplacés ne quittent pas le serveur : seul l'export du compte les lit.
    expect(fichiersAvec(/consentements-remplaces/, SOURCES)).toEqual(['lib/serveur/comptes.ts']);
  });

  it('est aussi celui de la page hors ligne, fichier statique que le code ne remplit pas', () => {
    const page = lire('public/hors-ligne.html');
    expect(page).toContain(`<title>Hors ligne · ${MARQUE}</title>`);
    expect(page).toContain(`role="img" aria-label="${MARQUE}"`);
    expect(page).toContain(`${MARQUE} ne garde aucune page`);
    expect(page).toContain(`${MARQUE} does not keep pages`);
  });
});

describe('prix du coaching', () => {
  it('n’est écrit en chiffres que là où il est défini', () => {
    const dollars = PRIX_ABONNEMENT_HT_CENTS / 100;
    expect(SOURCES).toContain(DEFINITION_DU_PRIX);
    const prix = new RegExp(`\\b${dollars}(?:[.,]00)?\\s?\\$|\\$${dollars}\\b`);
    const ailleurs = lignesAvec(prix, SOURCES).filter(({ chemin }) => chemin !== DEFINITION_DU_PRIX);
    expect(ailleurs.map(({ lieu }) => lieu)).toEqual([]);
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
