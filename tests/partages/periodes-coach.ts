/**
 * Deux périodes d'un athlète comparées par son coach (periodesPourCoach), sur chaque stockage : des sommes tirées de ce que le
 * coach peut lire, et rien pour qui ne suit pas la personne. Données fictives.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { dateDuJour } from '@/lib/domain/validation';
import { comparerBlocs, type ChoixPeriodes } from '@/lib/performance-lab/blocs';
import {
  accorderRoleCoach,
  definirPartagesSuivi,
  proposerAffectation,
  repondreAProposition,
  retirerRoleCoach,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, journalPourCoach, periodesPourCoach } from '@/lib/serveur/journal';
import { COURSE, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const [C, D, A] = ['coach', 'autre', 'lea'] as const;

export function suitePeriodesCoach(fabrique: FabriqueStockage): void {
  describe('périodes d’un athlète, pour son coach', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    /** Le suivi commence le lundi 1er mars 2027, à midi à Montréal ; on lit le 30 mars. */
    const DEBUT = new Date('2027-03-01T17:00:00.000Z');
    const le = (jours: number) => ({ stockage, maintenant: new Date(DEBUT.getTime() + jours * 86_400_000) });
    const LU = 29;
    const MARS: ChoixPeriodes = { debutA: '2027-03-01', debutB: '2027-03-15', semaines: 2 };
    const FEVRIER: ChoixPeriodes = { debutA: '2027-02-15', debutB: '2027-03-01', semaines: 2 };

    const courir = (jours: number, km: number, origine: 'saisie' | 'strava' = 'saisie') =>
      creerSortie(
        A,
        {
          ...{ date: dateDuJour(le(jours).maintenant), type: 'facile', titre: 'TITRE-PRIVE', ...COURSE },
          ...{ distanceM: km * 1000, dureeS: km * 360, rpe: 5, deniveleM: null, ressenti: '', notes: 'NOTE-PRIVEE' },
        },
        origine,
        le(jours),
      );
    const suiviEn = async (statut: 'proposee' | 'active') =>
      (await stockage.lire((d) => d.affectations.deAthlete(A))).find((a) => a.statut === statut);
    const suivre = async (jours = 0): Promise<string> => {
      await proposerAffectation(EQUIPE, { coachPseudo: `test-${C}`, athletePseudo: `test-${A}` }, le(jours));
      const { id } = (await suiviEn('proposee'))!;
      await repondreAProposition(A, id, true, { ...le(jours), avertissementLu: true });
      return id;
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...['equipe', C, D, A].map((id) => usagerDeTest(id)));
      for (const coach of [C, D]) await accorderRoleCoach(EQUIPE, `test-${coach}`, le(0));
    });
    afterEach(() => base.fermer());

    it('compare ce que le journal du coach contient, et ne rend que des sommes', async () => {
      const suivi = await suivre();
      await courir(2, 10);
      await courir(9, 6);
      await courir(16, 12);
      await courir(17, 30, 'strava');
      const lues = await periodesPourCoach(C, suivi, MARS, le(LU));
      const journal = (await journalPourCoach(C, A, le(LU))) ?? [];
      expect(lues).toEqual({ pseudo: `test-${A}`, blocs: comparerBlocs(journal, MARS, '2027-03-30') });
      expect(lues?.blocs).toMatchObject({
        avant: { distanceM: 16_000, courses: 2, charge: 480 },
        apres: { distanceM: 12_000, courses: 1, plusLongueM: 12_000 },
        reserves: [],
      });
      expect(JSON.stringify(lues)).not.toMatch(/PRIVE|fcMoyenne|sortieId|"id"/);
      // Sans choix valide, la page a le pseudo et aucun chiffre.
      expect(await periodesPourCoach(C, suivi, null, le(LU))).toEqual({ pseudo: `test-${A}`, blocs: null });
    });

    it('dit quand une période commence avant le suivi, sauf si l’athlète montre son journal', async () => {
      await courir(-6, 20);
      const suivi = await suivre();
      await courir(2, 10);
      const lire = async () => (await periodesPourCoach(C, suivi, FEVRIER, le(LU)))!.blocs!;
      expect(await lire()).toMatchObject({ avant: { distanceM: 0 }, reserves: ['periode-vide', 'avant-suivi'] });
      await definirPartagesSuivi(A, suivi, ['journal'], le(3));
      expect(await lire()).toMatchObject({ avant: { distanceM: 20_000 }, reserves: [] });
      await definirPartagesSuivi(A, suivi, [], le(4));
      expect(await lire()).toMatchObject({ avant: { distanceM: 0 }, reserves: ['periode-vide', 'avant-suivi'] });
    });

    it('n’existe que pour le coach de ce suivi, tant qu’il dure et qu’il est coach', async () => {
      const suivi = await suivre();
      await courir(2, 10);
      const lire = (qui: string, id = suivi) => periodesPourCoach(qui, id, MARS, le(LU));
      for (const qui of [D, A, 'equipe', 'inconnu', '']) expect(await lire(qui)).toBeNull();
      expect(await lire(C, 'inconnu')).toBeNull();
      await retirerRoleCoach(EQUIPE, C, le(5));
      expect(await lire(C)).toBeNull();
      await accorderRoleCoach(EQUIPE, `test-${C}`, le(6));
      const actif = await suiviEn('active');
      if (actif) await terminerMonCoaching(A, actif.id, le(7));
      expect(await lire(C)).toBeNull();
      // Un nouveau suivi du même couple ne rouvre pas l'adresse de l'ancien.
      const nouveau = await suivre(8);
      expect(await lire(C)).toBeNull();
      expect(await lire(C, nouveau)).not.toBeNull();
    });
  });
}
