/** Chaussures : kilomètres tirés du journal, une seule propriétaire, effacement et export. Données fictives. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CHAUSSURES_MAX } from '@/lib/domain/equipement';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import {
  ajouterChaussure,
  attribuerChaussure,
  equipementDe,
  rangerChaussure,
  supprimerChaussure,
} from '@/lib/serveur/equipement';
import { sortieCommunautaire } from '@/lib/serveur/communaute';
import { creerSortie, journalPourCoach, modifierSortie, supprimerSortie } from '@/lib/serveur/journal';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B, C] = ['equipement-a', 'equipement-b', 'equipement-coach'] as const;

export function suiteEquipement(fabrique: FabriqueStockage): void {
  describe('équipement : chaussures d’une personne', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const options = () => ({ stockage, maintenant: new Date('2026-12-26T15:00:00.000Z') });
    const courir = (qui: string, date: string, distanceM: number, sport: 'course' | 'autre' = 'course') =>
      creerSortie(
        qui,
        {
          date,
          type: 'facile',
          sport,
          terrain: null,
          titre: `Sortie du ${date}`,
          distanceM,
          dureeS: Math.round(distanceM * 0.3),
          deniveleM: null,
          rpe: 4,
          notes: '',
          ressenti: '',
        },
        'saisie',
        options(),
      );
    const paires = async (qui: string) =>
      (await equipementDe(qui, options())).chaussures.map(({ nom, distanceM, sorties, rangee }) => [
        nom,
        distanceM,
        sorties,
        rangee,
      ]);

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(B), usagerDeTest(C));
    });
    afterEach(() => base.fermer());

    it('additionne le départ et les sorties, suit un changement de paire et une sortie supprimée', async () => {
      const x = await ajouterChaussure(A, { nom: 'X', distanceInitialeM: 100_000 }, options());
      const y = await ajouterChaussure(A, { nom: 'Y', distanceInitialeM: 0 }, options());
      const s1 = await courir(A, '2026-12-20', 10_000);
      const s2 = await courir(A, '2026-12-22', 5_000);
      expect((await equipementDe(A, options())).sansPaire.map((s) => s.id)).toEqual([s2, s1]);
      await attribuerChaussure(A, [s1, s2], x, options());
      expect(await paires(A)).toEqual([
        ['X', 115_000, 2, false],
        ['Y', 0, 0, false],
      ]);
      expect((await equipementDe(A, options())).sansPaire).toEqual([]);
      await attribuerChaussure(A, [s2], y, options());
      await rangerChaussure(A, x, true, options());
      expect(await paires(A)).toEqual([
        ['X', 110_000, 1, true],
        ['Y', 5_000, 1, false],
      ]);
      await supprimerSortie(A, s1, options());
      await attribuerChaussure(A, [s2], null, options());
      expect(await paires(A)).toEqual([
        ['X', 100_000, 0, true],
        ['Y', 0, 0, false],
      ]);
      await attribuerChaussure(A, [s2], y, options());
      await supprimerChaussure(A, y, options());
      expect((await equipementDe(A, options())).sansPaire.map((s) => s.id)).toEqual([s2]);
    });

    it('une autre personne ne lit, ne change ni n’attribue rien ; un lot avec une sortie étrangère n’écrit rien', async () => {
      const x = await ajouterChaussure(A, { nom: 'X', distanceInitialeM: 0 }, options());
      const sienne = await courir(A, '2026-12-20', 10_000);
      const autre = await courir(B, '2026-12-20', 8_000);
      expect((await equipementDe(B, options())).chaussures).toEqual([]);
      await expect(rangerChaussure(B, x, true, options())).rejects.toThrow('introuvable');
      await expect(supprimerChaussure(B, x, options())).rejects.toThrow('introuvable');
      await expect(attribuerChaussure(B, [autre], x, options())).rejects.toThrow('introuvable');
      await expect(attribuerChaussure(A, [sienne, autre], x, options())).rejects.toThrow();
      expect(await paires(A)).toEqual([['X', 0, 0, false]]);
    });

    it('suit la distance corrigée d’une sortie, et ne compte pas deux fois la même course', async () => {
      const x = await ajouterChaussure(A, { nom: 'X', distanceInitialeM: 0 }, options());
      const s1 = await courir(A, '2026-12-20', 10_000);
      await attribuerChaussure(A, [s1], x, options());
      const corrigee = {
        date: '2026-12-20',
        type: 'facile' as const,
        sport: 'course' as const,
        terrain: null,
        titre: 'Corrigée',
        distanceM: 12_345,
        dureeS: 3000,
        deniveleM: null,
        rpe: 4,
        notes: '',
        ressenti: '',
      };
      await modifierSortie(A, s1, corrigee, options());
      expect(await paires(A)).toEqual([['X', 12_345, 1, false]]);
      // La même course, reçue aussi d'un fichier : une des deux compte, quelle que soit celle qui porte la paire.
      const copie = await creerSortie(A, corrigee, 'fichier', options());
      await expect(attribuerChaussure(A, [s1, copie], x, options()).then(() => paires(A))).resolves.toEqual([
        ['X', 12_345, 1, false],
      ]);
    });

    it('la communauté voit la sortie partagée, jamais la paire', async () => {
      const x = await ajouterChaussure(A, { nom: 'Paire-secrète', distanceInitialeM: 0 }, options());
      const s1 = await courir(A, '2026-12-20', 10_000);
      await attribuerChaussure(A, [s1], x, options());
      await stockage.transaction((d) => d.sorties.definirPartage(s1, 'membres', options().maintenant.toISOString()));
      const vue = await sortieCommunautaire({ usagerId: B, estAdmin: false }, s1, options());
      expect(vue).not.toBeNull();
      expect(JSON.stringify(vue)).not.toMatch(/Paire-secrète|chaussure/i);
    });

    it('refuse une sortie qui n’est pas à pied, et plus de paires que la borne', async () => {
      const x = await ajouterChaussure(A, { nom: 'X', distanceInitialeM: 0 }, options());
      const velo = await courir(A, '2026-12-20', 30_000, 'autre');
      await expect(attribuerChaussure(A, [velo], x, options())).rejects.toThrow('à pied');
      for (let n = 1; n < CHAUSSURES_MAX; n += 1) {
        await ajouterChaussure(A, { nom: `P${n}`, distanceInitialeM: 0 }, options());
      }
      await expect(ajouterChaussure(A, { nom: 'De trop', distanceInitialeM: 0 }, options())).rejects.toThrow('50');
    });

    it('le coach ne reçoit rien de l’équipement ; l’export le contient, la suppression du compte l’efface', async () => {
      const debut = '2026-12-10T10:00:00.000Z';
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: C, accordeLe: debut, accordeParId: C });
        await d.affectations.inserer({
          id: 'suivi-a',
          coachId: C,
          athleteId: A,
          statut: 'active',
          proposeeLe: debut,
          proposeeParId: C,
          repondueLe: debut,
          termineeLe: null,
        });
      });
      const x = await ajouterChaussure(A, { nom: 'Paire secrète', distanceInitialeM: 0 }, options());
      const sortie = await courir(A, '2026-12-20', 10_000);
      const avant = await journalPourCoach(C, A, options());
      expect(avant).toHaveLength(1);
      await attribuerChaussure(A, [sortie], x, options());
      expect(await journalPourCoach(C, A, options())).toEqual(avant);
      expect(JSON.stringify(await exporterDonnees(A, options()))).toContain('Paire secrète');
      expect(JSON.stringify(await exporterDonnees(C, options()))).not.toContain('Paire secrète');
      await supprimerCompte(A, options());
      expect(await stockage.lire((d) => d.chaussures.compter())).toBe(0);
      expect(await stockage.lire((d) => d.sortiesChaussures.compter())).toBe(0);
    });
  });
}
