import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { calculerEcheance, simulerEcheance } from '@/lib/serveur/revocations/echeance';
import { defautsDeSuite, deriverCles, empreinteEntree, type EntreeRevocation } from '@/lib/serveur/revocations/journal';
import { suiteEcheance } from '../partages/revocations-echeance';
import { stockageJsonDeTest } from '../partages/stockages';

suiteEcheance(stockageJsonDeTest);

const JOUR = 24 * 60 * 60 * 1000;

describe('échéance : règles', () => {
  it('2 000 histoires au hasard : aucune entrée utile à une copie n’expire, aucun geste n’est coupé, la suite tient', () => {
    const cles = deriverCles(Buffer.alloc(32, 4));
    let graine = 20261229;
    const tirer = (n: number) => {
      graine = (Math.imul(graine, 1103515245) + 12345) >>> 0;
      return Math.floor((graine / 2 ** 32) * n);
    };
    let expirees = 0;
    for (let histoire = 0; histoire < 2000; histoire += 1) {
      const entrees: EntreeRevocation[] = [];
      let quand = Date.parse('2026-01-01T00:00:00.000Z');
      const total = 2 + tirer(12);
      while (entrees.length < total) {
        const lot = entrees.length === 0 ? 1 : 1 + tirer(3);
        const finLot = entrees.length + lot;
        quand += tirer(15) * JOUR;
        for (let i = 0; i < lot; i += 1) {
          const avant = entrees.at(-1);
          const corps = {
            id: `h${histoire}-${entrees.length}`,
            numero: entrees.length + 1,
            type: avant ? ('partage' as const) : ('ouverture' as const),
            compte: 'c'.repeat(64),
            objet: 'd'.repeat(64),
            le: new Date(quand).toISOString(),
            precedente: avant?.empreinte ?? '',
            finLot,
          };
          entrees.push({ ...corps, empreinte: empreinteEntree(cles, corps) });
        }
      }
      const maintenant = new Date(quand + tirer(80) * JOUR);
      const copies = Array.from({ length: 1 + tirer(4) }, (_, i) => ({ nom: `${i}`, tete: tirer(entrees.length + 1) }));
      const ancre = entrees[tirer(entrees.length)]!;
      const echeance = calculerEcheance(cles, {
        ...{ entrees, copies, ancre, maintenant, enAttente: 0, inventaireAtteste: true, gel: null },
      });
      const { depart, gardees } = simulerEcheance(cles, entrees, echeance, maintenant);
      const { jusqua } = echeance;
      expirees += jusqua;
      expect(copies.every((c) => c.tete >= jusqua)).toBe(true);
      expect(ancre.numero).toBeGreaterThan(jusqua);
      expect(gardees.length).toBeGreaterThan(0);
      expect(entrees.slice(0, jusqua).every((e) => maintenant.getTime() - Date.parse(e.le) > 35 * JOUR)).toBe(true);
      if (jusqua > 0) expect(entrees[jusqua - 1]!.finLot).toBe(jusqua);
      expect(defautsDeSuite(cles, gardees, depart)).toEqual([]);
    }
    expect(expirees).toBeGreaterThan(500);
  });

  it('simulation seulement : aucun écran, commande ou tâche ne l’appelle, et elle ne sait rien effacer', () => {
    const racine = path.resolve(import.meta.dirname, '../..');
    const appelants: string[] = [];
    for (const dossier of ['app', 'components', 'lib', 'scripts']) {
      for (const nom of readdirSync(path.join(racine, dossier), { recursive: true, encoding: 'utf8' })) {
        if (!/\.(ts|tsx|mjs|js)$/.test(nom)) continue;
        const texte = readFileSync(path.join(racine, dossier, nom), 'utf8');
        if (/calculerEcheance|simulerEcheance|revocations\/echeance/.test(texte)) appelants.push(`${dossier}/${nom}`);
        if (nom.endsWith('revocations/echeance.ts'))
          expect(texte).not.toMatch(/supprimer|unlink|\brm\(|node:fs|depots/);
      }
    }
    expect(appelants).toEqual(['lib/serveur/revocations/echeance.ts']);
  });
});
