/**
 * Carte des actions serveur (SEC-P0-A). Le code est relu à chaque passage : chaque export d'un module « use server »
 * de lib/actions est une action. Une action neuve fait échouer cette série tant que le parcours HTTP
 * tests/e2e/sec-p0a-formulaires.spec.ts ne la joue pas, une fois le serveur construit.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { actionsDuCode } from './aide-actions';

const DOSSIER = path.resolve(import.meta.dirname, '../../lib/actions');

describe('carte des actions serveur', () => {
  it('chaque module « use server » de lib/actions expose au moins une action nommée', () => {
    const actions = actionsDuCode();
    expect(actions.length).toBeGreaterThan(150);
    expect(new Set(actions).size).toBe(actions.length);
    expect(actions).toContain('compte.seConnecter');
    expect(actions).toContain('communaute.commenterSortie');
    expect(actions).toContain('consentements.retirerAccordRecuperation');
    expect(actions).toContain('second-facteur.activerMonSecondFacteur');
  });

  it('les aides hors « use server » ne sont pas comptées comme actions', () => {
    const actions = new Set(actionsDuCode());
    const hors = readdirSync(DOSSIER)
      .filter((nom) => nom.endsWith('.ts'))
      .flatMap((nom) => {
        const texte = readFileSync(path.join(DOSSIER, nom), 'utf8');
        if (/^['"]use server['"]/m.test(texte)) return [];
        return [...texte.matchAll(/^export async function ([A-Za-z0-9_]+)/gm)].map(
          (m) => `${nom.replace(/\.ts$/, '')}.${m[1]}`,
        );
      });
    expect(hors.length).toBeGreaterThan(0);
    expect(hors.filter((nom) => actions.has(nom))).toEqual([]);
  });
});
