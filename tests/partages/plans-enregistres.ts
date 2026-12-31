/**
 * Plans enregistrés (lib/serveur/plans-enregistres.ts), joués sur chaque adaptateur de stockage :
 * fichier JSON dans tests/unit, PostgreSQL dans tests/postgres.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { genererPlan, type ParametresPlan } from '@/lib/domain/plan';
import {
  lireJournalSeanceRepetitions,
  seancesRepetitionsPourCalendrier,
} from '@/lib/domain/lecture-seance-repetitions';
import { LIMITE_PLANS_PAR_COMPTE, planDansLaLangue, repereDuPlan } from '@/lib/domain/plans-enregistres';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie, journalDe } from '@/lib/serveur/journal';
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

/** Ce que la page montrait d'un plan, renvoyé avec chaque geste sur ses allures. Vide si le plan est introuvable. */
export async function repereLu(usagerId: string, planId: string, stockage: Stockage): Promise<string> {
  const lu = await planDe(usagerId, planId, { stockage });
  return lu ? repereDuPlan(lu.plan) : '';
}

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

    it('un plan introuvable est refusé avec un message traduit, pour chaque action', async () => {
      const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      const appels = [
        () => modifierPlanDe('b', enregistre.id, PARAMETRES, { stockage }),
        () => dupliquerPlanDe('b', enregistre.id, { stockage }),
        () => supprimerPlanDe('b', enregistre.id, { stockage }),
      ];
      for (const appel of appels) {
        const refus = await appel().catch((erreur: unknown) => erreur);
        if (!(refus instanceof ErreurMetier)) throw new Error('Un refus était attendu.');
        expect(refus.message).toBe('Ce plan est introuvable.');
        expect(refus.dans('en')).toBe('This plan cannot be found.');
      }
      expect(await planDe('a', enregistre.id, { stockage })).toEqual(enregistre);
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
      const refus = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI)).catch((erreur: unknown) => erreur);
      if (!(refus instanceof ErreurMetier)) throw new Error('Plan de trop accepté');
      // Message en français (journaux, Mon espace) ; le générateur anglais l'affiche dans sa langue.
      expect(refus.message).toBe(
        `Vous avez déjà ${LIMITE_PLANS_PAR_COMPTE} plans enregistrés. Supprimez-en un pour en ajouter un autre.`,
      );
      expect(refus.dans('en')).toBe(
        `You already have ${LIMITE_PLANS_PAR_COMPTE} saved plans. Delete one to add another.`,
      );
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
      const vu = () => repereLu('a', enregistre.id, stockage);
      const proposer = async () =>
        proposerAllure(
          'coach',
          'aff-allure',
          enregistre.id,
          { deltaSecKm: 3, raison: 'Raison fictive.', vu: await vu() },
          options('2026-01-12T15:00:00Z'),
        );
      const decider = async (usagerId: string, accepter: boolean) =>
        deciderAllure(usagerId, enregistre.id, { accepter, vu: await vu() }, options('2026-01-12T15:00:00Z'));
      await proposer();
      const refuse = await decider('a', false);
      const cibleRefuse = refuse.plan.seancesStructurees?.[1]?.blocks[0];
      expect(cibleRefuse?.phase === 'work' ? cibleRefuse.targetSecKm : null).toBe(300);
      await proposer();
      const accepte = await decider('a', true);
      const passee = accepte.plan.seancesStructurees?.[0]?.blocks[0];
      const future = accepte.plan.seancesStructurees?.[1]?.blocks[0];
      expect(passee?.phase === 'work' ? passee.targetSecKm : null).toBe(300);
      expect(future?.phase === 'work' ? future.targetSecKm : null).toBe(303);
      await expect(decider('b', true)).rejects.toBeInstanceOf(ErreurMetier);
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

    it('ce qui est enregistré se relit en anglais : contenu, titre et mention de copie, sans rien récrire', async () => {
      const original = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      const copie = await dupliquerPlanDe('a', original.id, options('2026-02-12T09:00:00Z'));
      const seconde = await dupliquerPlanDe('a', copie.id, options('2026-02-13T09:00:00Z'));
      const montres = (await plansDe('a', { stockage })).map((p) => planDansLaLangue(p, 'en'));
      expect(montres.map((m) => [m.titre, m.langue])).toEqual([
        ['10 km · 8 weeks · 4 days per week (copy) (copy)', 'en'],
        ['10 km · 8 weeks · 4 days per week (copy)', 'en'],
        ['10 km · 8 weeks · 4 days per week', 'en'],
      ]);
      // Relu depuis le stockage, l'instantané français suffit à retrouver le même plan en anglais.
      for (const montre of montres) {
        const { version, proposition, ...contenu } = montre.plan;
        expect(version).toBe(1);
        expect(proposition ?? null).toBeNull();
        expect(contenu).toEqual(genererPlan(PARAMETRES, 'en'));
      }
      expect(await planDe('a', seconde.id, { stockage })).toEqual(seconde);
      expect(seconde.titre).toBe(`${original.titre} (copie) (copie)`);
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
      const vu = await repereLu('a', original.id, stockage);
      await proposerAllure(
        'coach',
        'aff-copie',
        original.id,
        { deltaSecKm: 3, raison: 'Raison fictive.', vu },
        options('2026-01-12T15:00:00Z'),
      );
      const copie = await dupliquerPlanDe('a', original.id, { stockage });
      expect(copie.plan.proposition).toBeNull();
      expect((await planDe('a', original.id, { stockage }))?.plan.proposition?.deltaSecKm).toBe(3);
    });

    it('refuse une séance dont la distance ou la récupération n’est pas un entier, et n’écrit rien', async () => {
      const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      const base = { localDay: '2026-01-15', count: '4', target: '5:00' };
      for (const champs of [
        { ...base, metres: '1000.5', recoverySeconds: '90' },
        { ...base, metres: '1000', recoverySeconds: '90.5' },
        { ...base, metres: '1e3', recoverySeconds: '90' },
        { ...base, metres: '1000', recoverySeconds: '9e1' },
        { ...base, count: '4.0', metres: '1000', recoverySeconds: '90' },
      ]) {
        const refus = await ajouterSeanceStructuree('a', enregistre.id, champs, options(LUNDI)).catch(
          (erreur: unknown) => erreur,
        );
        expect(refus, JSON.stringify(champs)).toBeInstanceOf(ErreurMetier);
        expect((refus as ErreurMetier).cle).toBe('plan.sessions.blocks');
      }
      const apresRefus = await planDe('a', enregistre.id, { stockage });
      expect(apresRefus?.plan.seancesStructurees ?? []).toEqual([]);
      expect(apresRefus?.plan.version ?? 1).toBe(1);

      await ajouterSeanceStructuree(
        'a',
        enregistre.id,
        { ...base, metres: '1000', recoverySeconds: '90' },
        options(LUNDI),
      );
      const relu = await planDe('a', enregistre.id, { stockage });
      expect(relu?.plan.version).toBe(2);
      expect(relu?.plan.seancesStructurees).toHaveLength(1);
      const travail = relu?.plan.seancesStructurees?.[0]?.blocks.find((bloc) => bloc.phase === 'work');
      expect(travail?.phase === 'work' ? travail.metres : null).toBe(1000);
    });

    it('une course le jour d’une séance à répétitions reste partielle et ne change pas le plan', async () => {
      const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
      await ajouterSeanceStructuree(
        'a',
        enregistre.id,
        {
          localDay: '2026-01-12',
          count: '4',
          metres: '400',
          recoverySeconds: '90',
          target: '5:00',
        },
        options(LUNDI),
      );
      await creerSortie(
        'a',
        {
          type: 'facile',
          sport: 'course',
          terrain: null,
          deniveleM: null,
          notes: '',
          ressenti: '',
          date: '2026-01-12',
          titre: 'Footing autre',
          distanceM: 3000,
          dureeS: 1080,
          rpe: 4,
        },
        'saisie',
        options(LUNDI),
      );
      const plan = await planDe('a', enregistre.id, { stockage });
      const seance = plan?.plan.seancesStructurees?.[0];
      expect(seance?.status).toBe('planned');
      const journal = await journalDe('a', { stockage });
      expect(lireJournalSeanceRepetitions(seance!, journal)).toEqual({
        etat: 'partielle',
        distanceM: 3000,
        dureeS: 1080,
        titres: ['Footing autre'],
      });
      expect(seancesRepetitionsPourCalendrier(plan?.plan.seancesStructurees ?? [], journal)).toMatchObject([
        { status: 'planned', localDay: '2026-01-12', journal: { etat: 'partielle', distanceM: 3000 } },
      ]);
      const relu = await planDe('a', enregistre.id, { stockage });
      expect(relu?.plan.seancesStructurees?.[0]?.status).toBe('planned');
      expect(relu?.plan.version).toBe(2);
    });

    it('une panne de lecture du journal ne se lit pas comme une absence de course', async () => {
      const casse: Stockage = {
        ...stockage,
        lire: async () => {
          throw new Error('panne de lecture');
        },
      };
      await expect(journalDe('a', { stockage: casse })).rejects.toThrow('panne de lecture');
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
