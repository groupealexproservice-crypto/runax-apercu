/**
 * Plans enregistrés (lib/serveur/plans-enregistres.ts), joués sur chaque adaptateur de stockage :
 * fichier JSON dans tests/unit, PostgreSQL dans tests/postgres.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ParametresPlan } from '@/lib/domain/plan';
import { LIMITE_PLANS_PAR_COMPTE } from '@/lib/domain/plans-enregistres';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  ajouterSeanceStructuree,
  deciderAllure,
  dupliquerPlanDe,
  enregistrerPlanPour,
  modifierPlanDe,
  planDe,
  plansDe,
  proposerAllure,
  retirerPlansDe,
  supprimerPlanDe,
} from '@/lib/serveur/plans-enregistres';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

export const PARAMETRES: ParametresPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: 8,
  joursDisponibles: [1, 3, 5, 6],
  sortieLongueJour: 6,
  dureeDepartMin: 60,
};

export const LUNDI = '2026-01-12T09:00:00Z';

export function suitePlansEnregistres(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('a'), usagerDeTest('b'));
  });

  afterEach(async () => {
    await base.fermer();
  });

  const options = (maintenant: string) => ({ stockage, maintenant: new Date(maintenant) });

  describe('Plans enregistrés', () => {
    it('enregistre un plan généré par le serveur, avec son titre et sa date', async () => {
      const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      expect(enregistre.titre).toBe('10 km · 8 semaines · 4 jours par semaine');
      expect(enregistre.plan.exemple).toBe(true);
      expect(enregistre.plan.semaines).toHaveLength(8);
      expect(enregistre.creeLe).toBe('2026-01-12T09:00:00.000Z');
      expect(await planDe('a', enregistre.id, { stockage })).toEqual(enregistre);
    });

    it('liste les plans de la personne, du plus récent au plus ancien, sans ceux des autres', async () => {
      const ancien = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      const recent = await enregistrerPlanPour('a', { ...PARAMETRES, semaines: 12 }, options('2026-02-12T09:00:00Z'));
      await enregistrerPlanPour('b', PARAMETRES, options('2026-03-12T09:00:00Z'));
      const plans = await plansDe('a', { stockage });
      expect(plans.map((p) => p.id)).toEqual([recent.id, ancien.id]);
    });

    it("ne donne pas accès au plan d'une autre personne", async () => {
      const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      expect(await planDe('b', enregistre.id, { stockage })).toBeNull();
      await expect(supprimerPlanDe('b', enregistre.id, { stockage })).rejects.toBeInstanceOf(ErreurMetier);
      expect(await plansDe('a', { stockage })).toHaveLength(1);
    });

    it('supprime un plan de la personne', async () => {
      const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      await supprimerPlanDe('a', enregistre.id, { stockage });
      expect(await plansDe('a', { stockage })).toEqual([]);
    });

    it(`refuse un ${LIMITE_PLANS_PAR_COMPTE + 1}e plan et ne touche pas aux plans des autres`, async () => {
      for (let i = 0; i < LIMITE_PLANS_PAR_COMPTE; i++) {
        await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      }
      await expect(enregistrerPlanPour('a', PARAMETRES, options(LUNDI))).rejects.toBeInstanceOf(ErreurMetier);
      expect(await plansDe('a', { stockage })).toHaveLength(LIMITE_PLANS_PAR_COMPTE);
      await enregistrerPlanPour('b', PARAMETRES, options(LUNDI));
      expect(await plansDe('b', { stockage })).toHaveLength(1);
    });

    it('refuse des paramètres hors bornes sans rien écrire', async () => {
      await expect(enregistrerPlanPour('a', { ...PARAMETRES, semaines: 2 }, { stockage })).rejects.toThrow(
        /entre 4 et 24/,
      );
      expect(await plansDe('a', { stockage })).toEqual([]);
    });

    it("retire les plans d'un compte supprimé et garde ceux des autres", async () => {
      await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      await enregistrerPlanPour('b', PARAMETRES, options(LUNDI));
      await stockage.transaction((d) => retirerPlansDe(d, 'a'));
      expect(await plansDe('a', { stockage })).toEqual([]);
      expect(await plansDe('b', { stockage })).toHaveLength(1);
    });
  });

  describe('Modifier et copier un plan', () => {
    it('modifie les paramètres : le titre et le contenu changent, l’identifiant et la date de création restent', async () => {
      const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      const modifie = await modifierPlanDe('a', enregistre.id, { ...PARAMETRES, semaines: 12 }, { stockage });
      expect(modifie.id).toBe(enregistre.id);
      expect(modifie.creeLe).toBe(enregistre.creeLe);
      expect(modifie.titre).toBe('10 km · 12 semaines · 4 jours par semaine');
      expect(modifie.plan.semaines).toHaveLength(12);
      expect(await planDe('a', enregistre.id, { stockage })).toEqual(modifie);
      expect(await plansDe('a', { stockage })).toHaveLength(1);
    });

    it('refuse une modification hors bornes et garde le plan tel qu’il était', async () => {
      const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      await expect(modifierPlanDe('a', enregistre.id, { ...PARAMETRES, semaines: 2 }, { stockage })).rejects.toThrow(
        /entre 4 et 24/,
      );
      expect(await planDe('a', enregistre.id, { stockage })).toEqual(enregistre);
    });

    it('applique un écart seulement après acceptation, et seulement aux séances futures', async () => {
      await insererUsagers(stockage, usagerDeTest('coach'));
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: 'coach', accordeLe: LUNDI, accordeParId: 'equipe' });
        await d.affectations.inserer({
          id: 'aff-allure',
          coachId: 'coach',
          athleteId: 'a',
          statut: 'active',
          proposeeLe: LUNDI,
          proposeeParId: 'equipe',
          repondueLe: LUNDI,
          termineeLe: null,
        });
      });
      const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      await ajouterSeanceStructuree(
        'a',
        enregistre.id,
        { localDay: '2026-01-10', count: '2', metres: '1000', recoverySeconds: '90', target: '5:00' },
        options('2026-01-12T15:00:00Z'),
      );
      await ajouterSeanceStructuree(
        'a',
        enregistre.id,
        { localDay: '2026-01-20', count: '2', metres: '1000', recoverySeconds: '90', target: '5:00' },
        options('2026-01-12T15:00:00Z'),
      );
      await proposerAllure('coach', 'aff-allure', enregistre.id, 3, options('2026-01-12T15:00:00Z'));
      const refuse = await deciderAllure('a', enregistre.id, false, options('2026-01-12T15:00:00Z'));
      const cibleRefuse = refuse.plan.seancesStructurees?.[1]?.blocks[0];
      expect(cibleRefuse?.phase === 'work' ? cibleRefuse.targetSecKm : null).toBe(300);
      await proposerAllure('coach', 'aff-allure', enregistre.id, 3, options('2026-01-12T15:00:00Z'));
      const accepte = await deciderAllure('a', enregistre.id, true, options('2026-01-12T15:00:00Z'));
      const passee = accepte.plan.seancesStructurees?.[0]?.blocks[0];
      const future = accepte.plan.seancesStructurees?.[1]?.blocks[0];
      expect(passee?.phase === 'work' ? passee.targetSecKm : null).toBe(300);
      expect(future?.phase === 'work' ? future.targetSecKm : null).toBe(303);
      await expect(deciderAllure('b', enregistre.id, true, options('2026-01-12T15:00:00Z'))).rejects.toBeInstanceOf(
        ErreurMetier,
      );
    });

    it('ne modifie pas le plan d’une autre personne', async () => {
      const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      await expect(
        modifierPlanDe('b', enregistre.id, { ...PARAMETRES, semaines: 12 }, { stockage }),
      ).rejects.toBeInstanceOf(ErreurMetier);
      expect(await planDe('a', enregistre.id, { stockage })).toEqual(enregistre);
    });

    it('copie un plan : même contenu, nouvel identifiant, titre marqué comme copie', async () => {
      const original = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      const copie = await dupliquerPlanDe('a', original.id, options('2026-02-12T09:00:00Z'));
      expect(copie.id).not.toBe(original.id);
      expect(copie.creeLe).toBe('2026-02-12T09:00:00.000Z');
      expect(copie.titre).toBe(`${original.titre} (copie)`);
      expect(copie.plan).toEqual({ ...original.plan, proposition: null });
      expect(await plansDe('a', { stockage })).toHaveLength(2);
    });

    it('ne copie pas une proposition d’allure encore en attente', async () => {
      await insererUsagers(stockage, usagerDeTest('coach'));
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: 'coach', accordeLe: LUNDI, accordeParId: 'equipe' });
        await d.affectations.inserer({
          id: 'aff-copie',
          coachId: 'coach',
          athleteId: 'a',
          statut: 'active',
          proposeeLe: LUNDI,
          proposeeParId: 'equipe',
          repondueLe: LUNDI,
          termineeLe: null,
        });
      });
      const original = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      await ajouterSeanceStructuree(
        'a',
        original.id,
        { localDay: '2026-01-20', count: '2', metres: '1000', recoverySeconds: '90', target: '5:00' },
        options('2026-01-12T15:00:00Z'),
      );
      await proposerAllure('coach', 'aff-copie', original.id, 3, options('2026-01-12T15:00:00Z'));
      const copie = await dupliquerPlanDe('a', original.id, { stockage });
      expect(copie.plan.proposition).toBeNull();
      expect((await planDe('a', original.id, { stockage }))?.plan.proposition?.deltaSecKm).toBe(3);
    });

    it('une copie se modifie sans toucher à l’original', async () => {
      const original = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      const copie = await dupliquerPlanDe('a', original.id, { stockage });
      await modifierPlanDe('a', copie.id, { ...PARAMETRES, semaines: 12 }, { stockage });
      expect(await planDe('a', original.id, { stockage })).toEqual(original);
    });

    it(`ne copie pas un ${LIMITE_PLANS_PAR_COMPTE + 1}e plan et ne copie pas le plan d’une autre personne`, async () => {
      const premier = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      for (let i = 1; i < LIMITE_PLANS_PAR_COMPTE; i++) {
        await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      }
      await expect(dupliquerPlanDe('a', premier.id, { stockage })).rejects.toBeInstanceOf(ErreurMetier);
      expect(await plansDe('a', { stockage })).toHaveLength(LIMITE_PLANS_PAR_COMPTE);
      await expect(dupliquerPlanDe('b', premier.id, { stockage })).rejects.toBeInstanceOf(ErreurMetier);
      expect(await plansDe('b', { stockage })).toEqual([]);
    });
  });
}
