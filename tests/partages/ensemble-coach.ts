/**
 * Vue d'ensemble des athlètes d'un coach (ensemblePourCoach), sur chaque stockage : mêmes règles que le journal et la course
 * visée lus un à un, et rien pour qui ne suit pas la personne. Données fictives.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { semainesDe } from '@/lib/domain/fenetres';
import { dateDuJour } from '@/lib/domain/validation';
import {
  accorderRoleCoach,
  definirPartagesSuivi,
  proposerAffectation,
  repondreAProposition,
  retirerRoleCoach,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, ensemblePourCoach, journalPourCoach } from '@/lib/serveur/journal';
import { coursePourCoach, enregistrerCourseLab } from '@/lib/serveur/performance-lab';
import { COURSE, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const [C, A, B, T] = ['coach', 'lea', 'max', 'tiers'] as const;

export function suiteEnsembleCoach(fabrique: FabriqueStockage): void {
  describe('vue d’ensemble du coach', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    /** Le suivi commence le 1er mars 2027, à midi à Montréal. */
    const DEBUT = new Date('2027-03-01T17:00:00.000Z');
    const le = (jours: number) => ({ stockage, maintenant: new Date(DEBUT.getTime() + jours * 86_400_000) });

    const courir = (qui: string, jours: number, km: number, change: { origine?: 'strava'; ecritLe?: number } = {}) =>
      creerSortie(
        qui,
        {
          ...{ date: dateDuJour(le(jours).maintenant), type: 'facile', titre: `Sortie de ${qui}`, ...COURSE },
          ...{ distanceM: km * 1000, dureeS: km * 360, rpe: 5, deniveleM: null, ressenti: '', notes: '' },
        },
        change.origine ?? 'saisie',
        le(change.ecritLe ?? jours),
      );
    const suivre = async (athlete: string): Promise<string> => {
      const pseudos = { coachPseudo: `test-${C}`, athletePseudo: `test-${athlete}` };
      await proposerAffectation(EQUIPE, pseudos, le(0));
      const [suivi] = await stockage.lire((d) => d.affectations.deAthlete(athlete));
      await repondreAProposition(athlete, suivi!.id, true, { ...le(0), avertissementLu: true });
      return suivi!.id;
    };
    const ligne = async (suivi: string, jours: number, coach: string = C) =>
      (await ensemblePourCoach(coach, le(jours))).get(suivi);

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...['equipe', C, A, B, T].map((id) => usagerDeTest(id)));
      await accorderRoleCoach(EQUIPE, `test-${C}`, le(0));
    });
    afterEach(() => base.fermer());

    it('donne à chaque athlète les totaux de son propre journal, tels que le coach les lit un à un', async () => {
      const [lea, max] = [await suivre(A), await suivre(B)];
      await courir(A, 9, 10);
      await courir(A, 13, 6);
      await courir(A, 14, 5, { origine: 'strava' });
      await courir(B, 3, 8);
      const quand = le(14);
      const lues = await ensemblePourCoach(C, quand);
      expect([...lues.keys()].sort()).toEqual([lea, max].sort());
      for (const [suivi, qui] of [
        [lea, A],
        [max, B],
      ] as const) {
        const journal = (await journalPourCoach(C, qui, quand)) ?? [];
        const [avant, sept] = semainesDe(journal, dateDuJour(quand.maintenant), 2);
        expect(lues.get(suivi)).toMatchObject({ recente: sept, precedente: avant, incomplete: false });
      }
      expect([lues.get(lea)?.pseudo, lues.get(max)?.pseudo]).toEqual([`test-${A}`, `test-${B}`]);
      expect(lues.get(lea)).toMatchObject({ recente: { distanceM: 16_000, seances: 2 }, derniere: '2027-03-14' });
      expect(lues.get(max)).toMatchObject({ recente: { distanceM: 0, seances: 0 }, derniere: '2027-03-04' });
      expect(lues.get(max)?.precedente).toMatchObject({ distanceM: 8000, seances: 1 });
      // Un pseudo et des totaux : aucun titre de sortie.
      expect(JSON.stringify([...lues])).not.toContain('Sortie de');
    });

    it('ne compte rien d’avant le suivi, et le dit, sauf si l’athlète partage son journal', async () => {
      await courir(A, -3, 12);
      const lea = await suivre(A);
      await courir(A, 2, 5);
      expect(await ligne(lea, 3)).toMatchObject({ recente: { distanceM: 5000 }, incomplete: true, precedente: null });
      expect(await ligne(lea, 7)).toMatchObject({ incomplete: false, precedente: null });
      await definirPartagesSuivi(A, lea, ['journal'], le(3));
      expect(await ligne(lea, 3)).toMatchObject({ recente: { distanceM: 17_000 }, incomplete: false });
      expect((await ligne(lea, 3))?.precedente).toMatchObject({ distanceM: 0 });
      await definirPartagesSuivi(A, lea, [], le(4));
      expect(await ligne(lea, 4)).toMatchObject({ recente: { distanceM: 5000 }, incomplete: true, precedente: null });
    });

    it('montre la course visée comme la page du suivi : à venir, et lisible par ce coach', async () => {
      const visee = { date: '2027-03-20', distanceM: 10_000, objectifS: 2900, resultatS: null };
      await enregistrerCourseLab(A, visee, le(-2));
      const lea = await suivre(A);
      expect((await ligne(lea, 1))?.course).toBeNull();
      expect(await coursePourCoach(C, A, le(1))).toBeNull();
      await definirPartagesSuivi(A, lea, ['objectif'], le(1));
      expect((await ligne(lea, 1))?.course).toEqual({ date: '2027-03-20', distanceM: 10_000 });
      expect((await ligne(lea, 19))?.course).toEqual({ date: '2027-03-20', distanceM: 10_000 });
      expect((await ligne(lea, 20))?.course).toBeNull();
    });

    it('se referme avec le suivi et avec le rôle ; personne d’autre n’y lit rien', async () => {
      const [lea, max] = [await suivre(A), await suivre(B)];
      await courir(A, 1, 5);
      for (const autre of [A, B, T, 'equipe']) expect((await ensemblePourCoach(autre, le(2))).size).toBe(0);
      await terminerMonCoaching(A, lea, le(2));
      expect([...(await ensemblePourCoach(C, le(2))).keys()]).toEqual([max]);
      // Rôle retiré alors qu'un suivi est resté actif, comme une copie restaurée pourrait le rendre.
      const role = await stockage.lire((d) => d.coachs.parUsager(C));
      await stockage.transaction((d) => d.coachs.supprimer(C));
      expect((await ensemblePourCoach(C, le(3))).size).toBe(0);
      await stockage.transaction((d) => d.coachs.inserer(role!));
      expect((await ensemblePourCoach(C, le(3))).size).toBe(1);
      await retirerRoleCoach(EQUIPE, C, le(3));
      expect((await ensemblePourCoach(C, le(3))).size).toBe(0);
    });
  });
}
