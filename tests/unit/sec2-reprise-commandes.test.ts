/** Contre-lecture de SEC-P0-B : les commandes de reprise, lancées comme un exploitant les lance, sur le stockage fichier. */
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lireCommande } from '@/lib/serveur/sauvegarde/options';
import { NOM_FICHIER_REPRISE } from '@/lib/serveur/stockage';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';

let dossier: string;
beforeEach(async () => {
  dossier = await mkdtemp(path.join(tmpdir(), 'runax-sec2-'));
});
afterEach(() => rm(dossier, { recursive: true, force: true }));

function lancer(...args: string[]): { code: number | null; sortie: string } {
  const resultat = spawnSync(
    process.execPath,
    ['--import', './scripts/chargeur-ts.mjs', 'scripts/sauvegarde.ts', ...args],
    { env: { PATH: process.env.PATH ?? '' } as unknown as NodeJS.ProcessEnv, encoding: 'utf8' },
  );
  return { code: resultat.status, sortie: `${resultat.stdout}${resultat.stderr}` };
}

function lance(action: () => unknown): boolean {
  try {
    action();
    return false;
  } catch {
    return true;
  }
}

describe('SEC-P0-B, contre-lecture : commandes de reprise', () => {
  it('sans rien à supprimer, la commande refuse quand même des données qui ne sont pas une copie restaurée', async () => {
    // Des données en service, sous le nom de la quarantaine mais sans sa marque.
    const texte = JSON.stringify(genererDonneesFictives(3));
    await writeFile(path.join(dossier, NOM_FICHIER_REPRISE), texte);
    const journal = path.join(dossier, 'vide.log');
    await writeFile(journal, '');
    for (const mode of ['--essai', '--appliquer']) {
      const resultat = lancer('suppressions', '--journal', journal, '--dossier', dossier, mode);
      expect(resultat).toMatchObject({ code: 1, sortie: expect.stringContaining('ne porte pas la marque') });
      expect(resultat.sortie).not.toContain('terminée');
    }
    expect(await readFile(path.join(dossier, NOM_FICHIER_REPRISE), 'utf8')).toBe(texte);
  }, 30_000);

  it.each([
    ['une option écrite « false »', ['fermer-acces', '--dossier', '@', '--appliquer', 'false'], '--appliquer'],
    ['une option inconnue', ['fermer-acces', '--dossier', '@', '--appliquer', '--effacer-santé'], '--effacer-santé'],
    ['deux copies désignées', ['fermer-acces', '--dossier', '@', '--base', 'copie', '--appliquer'], '--base'],
    ['une option répétée', ['fermer-acces', '--dossier', 'ailleurs', '--dossier', '@', '--appliquer'], '--dossier'],
    [
      'un journal sans chemin, à côté d’une autre source',
      ['suppressions', '--dossier', '@', '--journal', '--ancienne-base', '--appliquer'],
      '--journal',
    ],
  ])('%s arrête la commande avant toute lecture, et la copie garde ses octets', async (_cas, args, citee) => {
    const texte = JSON.stringify({ ...genererDonneesFictives(3), reprise: { sha256: 'a'.repeat(64) } });
    await writeFile(path.join(dossier, NOM_FICHIER_REPRISE), texte);
    const resultat = lancer(...args.map((a) => (a === '@' ? dossier : a)));
    expect(resultat).toMatchObject({ code: 1, sortie: expect.stringContaining('Refus (configuration)') });
    expect(resultat.sortie).toContain(citee);
    expect(await readFile(path.join(dossier, NOM_FICHIER_REPRISE), 'utf8')).toBe(texte);
  });

  it.each([
    ['sans option', ['restaurer', 'postgresql://compte:secret-de-test@localhost/copie']],
    ['collé à une option', ['restaurer', '--base=postgresql://compte:secret-de-test@localhost/copie']],
    ['après un oui ou non', ['controler', '--rapide', 'postgresql://compte:secret-de-test@localhost/copie']],
    ['écrit comme une option', ['controler', '--postgresql://compte:secret-de-test@localhost/copie']],
  ])('un argument %s est refusé sans être affiché : il peut contenir un mot de passe', (_cas, args) => {
    const resultat = lancer(...args);
    expect(resultat).toMatchObject({ code: 1, sortie: expect.stringContaining('Refus (configuration)') });
    expect(resultat.sortie).not.toContain('secret-de-test');
  });

  it('chaque commande écrite dans la documentation est acceptée telle quelle, option par option', async () => {
    const notes = (await readdir('docs/operations'))
      .filter((n) => n.endsWith('.md'))
      .map((n) => `docs/operations/${n}`);
    const fichiers = ['docs/sauvegardes.md', 'docs/mise-en-ligne.md', 'scripts/sauvegarde.ts', ...notes];
    const textes = await Promise.all(fichiers.map((fichier) => readFile(fichier, 'utf8')));
    const vues = new Set<string>();
    for (const [, commande = '', suite = ''] of textes.join('\n').matchAll(/sauvegarde:([a-z-]+)([^\n#`]*)/g)) {
      if (commande === 'exercice') continue;
      const options = suite.match(/--[a-z][a-z-]*/g) ?? [];
      for (const option of options.length > 0 ? options : [null]) vues.add([commande, option ?? ''].join(' ').trim());
    }
    expect(vues.size).toBeGreaterThan(12);
    for (const vue of vues) {
      const args = vue.split(' ');
      // Une option à valeur en demande une ; une option seule la refuse : l'une des deux formes passe.
      const formes = [args, [...args, 'valeur']].map((forme) => () => lireCommande(forme));
      expect(
        formes.some((forme) => !lance(forme)),
        vue,
      ).toBe(true);
    }
  });
});
