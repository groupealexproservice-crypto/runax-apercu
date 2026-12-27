/**
 * Reprise d'une sauvegarde antérieure à des retraits, sans aucune preuve de ces retraits (SEC-P0-B). A les a faits après
 * la sauvegarde, B non : la copie ne permet pas de les distinguer, elle doit donc les fermer tous les deux.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { definirPartagesSuivi, espaceCoachPour, programmesPubliesPour } from '@/lib/serveur/coaching';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, journalDe, journalPourCoach } from '@/lib/serveur/journal';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { fermerAcces } from '@/lib/serveur/sauvegarde/fermeture';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B, C, P] = ['reprise-a', 'reprise-b', 'reprise-coach', 'reprise-propose'] as const;

export function suiteFermetureReprise(fabrique: FabriqueStockage): void {
  describe('reprise sans preuve des retraits : tout accès est fermé', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = (jour: number, heure = 15) => ({ stockage, maintenant: new Date(Date.UTC(2026, 11, jour, heure)) });
    const course = {
      date: '2026-12-21',
      type: 'facile' as const,
      sport: 'course' as const,
      terrain: null,
      titre: 'Sortie fictive',
      distanceM: 5000,
      dureeS: 1500,
      deniveleM: null,
      rpe: 5,
      notes: 'Note personnelle.',
      ressenti: '',
    };
    /** Ce qui serait exposé d'une personne. */
    const expose = async (id: string) => ({
      accords: (await stockage.lire((d) => d.consentements.de(id))).filter((c) => c.retireLe === null).length,
      fc: (await journalDe(id, le(26))).map((s) => s.fcMoyenne ?? null),
      bilans: (await bilansDe(id, le(26))).length,
      coach: await espaceCoachPour(C, `suivi-${id}`, le(26)),
      journalCoach: await journalPourCoach(C, id, le(26)),
      sommeilCoach: await bilansPourCoach(C, id, le(26)),
      programmes: (await programmesPubliesPour(id, le(26))).length,
    });
    const FERME = {
      accords: 0,
      fc: [null],
      bilans: 0,
      coach: null,
      journalCoach: null,
      sommeilCoach: [],
      programmes: 0,
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...[A, B, C, P].map((id) => usagerDeTest(id)));
      const debut = le(20, 10).maintenant.toISOString();
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: C, accordeLe: debut, accordeParId: C });
        for (const athleteId of [A, B, P]) {
          await d.affectations.inserer({
            id: `suivi-${athleteId}`,
            coachId: C,
            athleteId,
            statut: athleteId === P ? 'proposee' : 'active',
            proposeeLe: debut,
            proposeeParId: C,
            repondueLe: athleteId === P ? null : debut,
            termineeLe: null,
          });
        }
      });
      for (const id of [A, B]) {
        await accorderConsentement(id, 'sante', 'fr', le(20, 11));
        await accorderConsentement(id, 'recuperation', 'fr', le(20, 11));
        const bilan = { fatigue: 2, sommeilMin: 450, qualiteSommeil: 4, note: '' };
        await enregistrerBilanDuJour(id, bilan, le(21));
        await creerSortie(id, course, 'fichier', le(21), { fcMoyenne: 150, fcMax: 170 });
        await definirPartagesSuivi(id, `suivi-${id}`, ['journal'], le(21));
      }
    });
    afterEach(() => base.fermer());

    it('l’essai compte sans écrire ; pour de bon, plus aucun accord, donnée de santé ni accès de coach', async () => {
      const avant = [await expose(A), await expose(B)];
      expect(avant[0]).toMatchObject({ accords: 2, fc: [150], bilans: 1 });
      expect(avant[0]?.journalCoach).toHaveLength(1);
      const attendu = { comptes: 4, accords: 4, suivis: 3 };
      expect(await fermerAcces(stockage, { ...le(26), essai: true })).toEqual(attendu);
      expect([await expose(A), await expose(B)]).toEqual(avant);

      expect(await fermerAcces(stockage, le(26))).toEqual(attendu);
      expect([await expose(A), await expose(B)]).toEqual([FERME, FERME]);
      const proposition = await stockage.lire((d) => d.affectations.parId(`suivi-${P}`));
      expect(proposition?.statut).toBe('terminee');
      // Le journal, lui, revient entier : seule la fréquence cardiaque en est partie.
      expect(await journalDe(B, le(26))).toMatchObject([{ titre: 'Sortie fictive', distanceM: 5000, rpe: 5 }]);
      expect((await stockage.lire((d) => d.sorties.deAuteur(B)))[0]?.notes).toBe('Note personnelle.');
      // Relancée, elle ne trouve plus rien et ne change aucune date de retrait.
      const dates = await stockage.lire((d) => d.consentements.de(A));
      expect(await fermerAcces(stockage, le(27))).toEqual({ comptes: 4, accords: 0, suivis: 0 });
      expect(await stockage.lire((d) => d.consentements.de(A))).toEqual(dates);
    });

    it('un retrait déjà fait avant la sauvegarde garde sa date', async () => {
      await retirerConsentement(A, 'sante', le(22));
      const retire = () => stockage.lire(async (d) => (await d.consentements.de(A)).find((c) => c.type === 'sante'));
      const avant = await retire();
      expect((await fermerAcces(stockage, le(26))).accords).toBe(3);
      expect(await retire()).toEqual(avant);
    });

    it('l’accord redonné ensuite ne ramène aucune donnée d’avant', async () => {
      await fermerAcces(stockage, le(26));
      await accorderConsentement(B, 'sante', 'fr', le(27));
      await accorderConsentement(B, 'recuperation', 'fr', le(27));
      expect(await expose(B)).toEqual({ ...FERME, accords: 2 });
    });
  });
}
