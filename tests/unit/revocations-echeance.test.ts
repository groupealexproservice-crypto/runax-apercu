import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AGE_MAX_ANCRE_MS } from '@/lib/serveur/revocations/ancres';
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
    let perimees = 0;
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
      const copies = Array.from({ length: 1 + tirer(4) }, (_, i) => {
        const tete = tirer(entrees.length + 1);
        // Prise aussitôt après la dernière entrée qu'elle contient. Fin inconnue, une fois sur deux déjà passée ou non.
        const prise = Date.parse(entrees[Math.max(0, tete - 1)]!.le);
        const fin = tirer(2) === 0 ? null : new Date(prise + tirer(60) * JOUR).toISOString();
        return { nom: `${i}`, tete, priseLe: new Date(prise).toISOString(), finRestaurabilite: fin, horsSite: false };
      });
      const calculer = (suite: readonly EntreeRevocation[], ancre: EntreeRevocation) => {
        const echeance = calculerEcheance(cles, {
          ...{ entrees: suite, copies, ancre, maintenant, enAttente: 0, inventaireAtteste: true, gel: null },
          ...{ sauvegardesInterrompues: false, finaliteJuridiqueLevee: true },
        });
        const { depart, gardees } = simulerEcheance(cles, suite, echeance, maintenant);
        const { jusqua } = echeance;
        const retient = (c: (typeof copies)[number]) =>
          c.finRestaurabilite === null || maintenant.getTime() - Date.parse(c.finRestaurabilite) <= 5 * JOUR;
        expect(copies.filter(retient).every((c) => c.tete >= jusqua)).toBe(true);
        expect(ancre.numero).toBeGreaterThan(jusqua);
        expect(gardees.length).toBeGreaterThan(0);
        expect(suite.slice(0, jusqua).every((e) => maintenant.getTime() - Date.parse(e.le) > 35 * JOUR)).toBe(true);
        if (jusqua > 0) expect(suite[jusqua - 1]!.finLot).toBe(jusqua);
        expect(defautsDeSuite(cles, gardees, depart)).toEqual([]);
        return jusqua;
      };
      // Une ancre au hasard, presque toujours ancienne : au-delà de la limite, rien n'expire.
      const ancre = entrees[tirer(entrees.length)]!;
      const surAncienne = calculer(entrees, ancre);
      if (maintenant.getTime() - Date.parse(ancre.le) > AGE_MAX_ANCRE_MS) {
        perimees += 1;
        expect(surAncienne).toBe(0);
      }
      // Le même journal, daté aujourd'hui.
      const corps = {
        ...entrees.at(-1)!,
        ...{
          id: `h${histoire}-ancre`,
          numero: entrees.length + 1,
          finLot: entrees.length + 1,
          type: 'battement' as const,
        },
        ...{ le: maintenant.toISOString(), precedente: entrees.at(-1)!.empreinte },
      };
      const battement = { ...corps, empreinte: empreinteEntree(cles, corps) };
      expirees += calculer([...entrees, battement], battement);
    }
    expect(perimees).toBeGreaterThan(1000);
    expect(expirees).toBeGreaterThan(500);
  });

  it('aucun écran ni tâche n’appelle l’échéance ; elle-même ne sait rien effacer', () => {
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
    expect(appelants.sort()).toEqual(
      ['lib/serveur/revocations/echeance.ts', 'lib/serveur/revocations/purge.ts'].sort(),
    );
    const taches = readFileSync(path.join(racine, 'lib/serveur/taches.ts'), 'utf8');
    expect(taches).not.toMatch(/purgerJournalEssai|revocations\/purge|calculerEcheance/);
  });
});
