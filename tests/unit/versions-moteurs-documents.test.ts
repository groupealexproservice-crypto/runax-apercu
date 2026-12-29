/**
 * Un document qui cite la version actuelle d'un moteur cite celle du code (lib/intelligence/version.ts). Un numéro
 * rattaché à un commit audité reste celui de ce commit : il n'est pas lu ici.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VERSIONS_MOTEURS, type NomMoteur } from '@/lib/intelligence/version';

const lire = (chemin: string) => readFileSync(chemin, 'utf8');

/** Les huit moteurs, leur fichier et leur nom dans les documents. Le coach n'en fait pas partie. */
const MOTEURS: Record<Exclude<NomMoteur, 'coach'>, { fichier: string; nom: string }> = {
  intelligence: { fichier: 'moteur.ts', nom: 'Intelligence' },
  athlete: { fichier: 'athlete-numerique.ts', nom: 'Digital Athlete' },
  course: { fichier: 'prediction-course.ts', nom: 'Race Predictor' },
  performance: { fichier: 'performance-score.ts', nom: 'Performance Score' },
  recuperation: { fichier: 'recovery-index.ts', nom: 'Recovery Index' },
  risque: { fichier: 'risque.ts', nom: 'Risk Monitor' },
  adaptatif: { fichier: 'adaptatif.ts', nom: 'Adaptive Training' },
  hub: { fichier: 'hub.ts', nom: 'Data Hub' },
};
const attendues = (cle: 'fichier' | 'nom') =>
  Object.fromEntries(
    Object.entries(MOTEURS).map(([moteur, noms]) => [noms[cle], VERSIONS_MOTEURS[moteur as NomMoteur]]),
  );
const releves = (texte: string, motif: RegExp) =>
  Object.fromEntries([...texte.matchAll(motif)].map(([, moteur, version]) => [moteur, Number(version)]));

describe('versions des moteurs citées dans les documents', () => {
  it('validation scientifique : le titre de chaque moteur', () => {
    const texte = lire('docs/science/validation-scientifique-moteurs.md');
    expect(releves(texte, /^### \d\. .*`lib\/intelligence\/([a-z-]+\.ts)`, version (\d+)\)$/gm)).toEqual(
      attendues('fichier'),
    );
  });

  it('matrice de validation : le tableau des versions d’aujourd’hui', () => {
    const texte = lire('docs/science/matrice-validation-8-moteurs.md');
    expect(releves(texte, /^\| [A-Z][A-Za-z ]+? +\| `([a-z-]+\.ts)` +\| (\d+) +\|$/gm)).toEqual(attendues('fichier'));
  });

  it('formules : la liste en tête', () => {
    const liste = /^Versions \(`lib\/intelligence\/version\.ts`\) :([^.]+)\./m.exec(
      lire('docs/science/formules-huit-moteurs.md'),
    );
    expect(releves((liste?.[1] ?? '').replace(/\s+/g, ' '), /([A-Z][A-Za-z ]+?) (\d+)/g)).toEqual(attendues('nom'));
  });

  it('méthodes sportives : le score et la récupération', () => {
    const texte = lire('docs/sports-science-methodology.md');
    expect(texte).toContain(`## Score de progression, version ${VERSIONS_MOTEURS.performance}\n`);
    expect(texte).toContain(`## Indice de récupération, version ${VERSIONS_MOTEURS.recuperation}\n`);
  });

  it('en-tête du code : un fichier qui annonce sa version annonce la bonne', () => {
    let annonces = 0;
    for (const [moteur, { fichier }] of Object.entries(MOTEURS)) {
      const [, version] = /^ \* RUNAX .*version (\d+)\.$/m.exec(lire(`lib/intelligence/${fichier}`)) ?? [];
      if (version === undefined) continue;
      expect(Number(version), fichier).toBe(VERSIONS_MOTEURS[moteur as NomMoteur]);
      annonces += 1;
    }
    expect(annonces).toBeGreaterThanOrEqual(5);
  });
});
