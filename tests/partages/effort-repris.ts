/**
 * Effort ressenti écrit sur la saisie à la main, puis fichier de montre importé pour la même sortie : l'import passe
 * devant, et l'effort de la personne ne se perd pas. Chaque écran lit alors la même charge. Données fictives, services et
 * stockage réels.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { uneFois } from '@/lib/domain/comptage';
import type { OrigineSortie, SortieValidee } from '@/lib/domain/sorties';
import { definirPartagesSuivi } from '@/lib/serveur/coaching';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import {
  creerSortie,
  definirSortieDistincte,
  journalDe,
  journalEtActivitesChargeDe,
  journalPourCoach,
  sortieDeJournal,
  sortiePourLecteur,
  versJournalPourIa,
} from '@/lib/serveur/journal';
import { lireMoteursDe } from '@/lib/serveur/performance-lab';
import { posteDe } from '@/lib/serveur/pilotage';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, COACH] = ['effort-a', 'effort-coach'] as const;
const somme = (valeurs: readonly (number | null)[]) => valeurs.reduce<number>((total, v) => total + (v ?? 0), 0);

export function suiteEffortRepris(fabrique: FabriqueStockage): void {
  describe('effort ressenti écrit avant un import', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    let instant: Date;
    /** Chaque écriture une minute après la précédente : l'ordre d'enregistrement est sûr. */
    const options = () => ({ stockage, maintenant: instant });
    const creer = async (origine: OrigineSortie, champs: Partial<SortieValidee> = {}) => {
      instant = new Date(instant.getTime() + 60_000);
      const valeur: SortieValidee = {
        ...{ date: '2027-03-10', type: 'facile', sport: 'course', terrain: null, titre: `Origine ${origine}` },
        ...{ distanceM: 10_000, dureeS: 3000, deniveleM: null, notes: '', ressenti: '', rpe: null },
        ...champs,
      };
      return creerSortie(A, valeur, origine, options());
    };
    const dansLeJournal = async (id: string) => (await journalDe(A, options())).find((s) => s.id === id);

    beforeEach(async () => {
      instant = new Date('2027-03-10T15:00:00.000Z');
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(COACH));
    });
    afterEach(() => base.fermer());

    it('la sortie importée le reprend en lecture, dit d’où il vient, et rien ne change en base', async () => {
      const saisie = await creer('saisie', { rpe: 7 });
      const fichier = await creer('fichier', { distanceM: 10_020, dureeS: 3005 });
      const reprise = { rpe: 7, charge: Math.round((7 * 3005) / 60), effortDe: saisie, doublonDe: null };
      expect(await dansLeJournal(fichier)).toMatchObject(reprise);
      expect(await dansLeJournal(saisie)).toMatchObject({ rpe: 7, effortDe: null, doublonDe: fichier });
      const lue = await sortiePourLecteur({ id: A, estAdmin: false }, fichier, options());
      expect(lue?.sortie).toMatchObject({ rpe: 7, charge: reprise.charge, effortDe: saisie });
      // Le formulaire de modification et la base gardent ce qui est écrit : l'enregistrer ne recopie pas l'effort.
      expect(await sortieDeJournal(A, fichier, options())).toMatchObject({ rpe: null, charge: null, effortDe: null });
      expect((await stockage.lire((d) => d.sorties.parId(fichier)))?.rpe).toBeNull();
    });

    it('le journal, le résumé de charge, l’intelligence, le laboratoire et le pilotage lisent la même charge', async () => {
      for (const date of ['2027-03-08', '2027-03-10']) {
        await creer('saisie', { date, rpe: 8 });
        await creer('fichier', { date });
      }
      const attendue = 2 * 8 * 50;
      expect(somme(uneFois(await journalDe(A, options())).map((s) => s.charge))).toBe(attendue);
      const { activitesCharge } = await journalEtActivitesChargeDe(A, options());
      expect(somme(uneFois(activitesCharge).map((s) => (s.rpe === null ? null : (s.rpe * s.dureeS) / 60)))).toBe(
        attendue,
      );
      const intelligence = await lireIntelligenceDe(A, options());
      expect(intelligence).toMatchObject({ charge7: attendue, charge7Etat: 'complete', seances7: 2 });
      // Deux efforts de 8 dans la semaine : chaque moteur le signale, comme si le fichier portait la note.
      for (const { signaux } of [intelligence, await lireMoteursDe(A, options())]) {
        expect(signaux.map((s) => s.code)).toContain('rpe-eleve');
      }
      expect((await posteDe(A, options())).synthese).toMatchObject({
        charge: attendue,
        seancesRpe: 2,
        suffisant: true,
      });
    });

    it('deux efforts différents : celui de la sortie gardée fait foi', async () => {
      await creer('saisie', { rpe: 8 });
      const fichier = await creer('fichier', { rpe: 4 });
      expect(await dansLeJournal(fichier)).toMatchObject({ rpe: 4, effortDe: null });
    });

    it('sans effort écrit nulle part, ou entre deux sorties dites distinctes, rien ne se reprend', async () => {
      const seule = await creer('fichier', { date: '2027-03-09' });
      const saisie = await creer('saisie', { rpe: 7 });
      const fichier = await creer('fichier');
      expect(await dansLeJournal(seule)).toMatchObject({ rpe: null, charge: null, effortDe: null });
      await definirSortieDistincte(A, saisie, true, options());
      expect(await dansLeJournal(fichier)).toMatchObject({ rpe: null, charge: null, effortDe: null });
    });

    it('rien ne passe entre une sortie Strava et une autre, dans aucun sens', async () => {
      // Strava gardée, saisie répétée : chaque journal les tient à part.
      await creer('saisie', { rpe: 7 });
      const strava = await creer('strava');
      expect(await dansLeJournal(strava)).toMatchObject({ rpe: null, effortDe: null });
      // Fichier gardé dans le journal personnel, Strava répétée avec un effort.
      const fichier = await creer('fichier', { date: '2027-03-09' });
      const stravaNotee = await creer('strava', { date: '2027-03-09', rpe: 9 });
      expect(await dansLeJournal(stravaNotee)).toMatchObject({ doublonDe: fichier });
      expect(await dansLeJournal(fichier)).toMatchObject({ rpe: null, effortDe: null });
      const pourIa = versJournalPourIa(await stockage.lire((d) => d.sorties.deAuteur(A)));
      expect(pourIa.find((s) => s.id === fichier)).toMatchObject({ rpe: null, effortDe: null });
    });

    it('un coach ne lit l’effort que si la sortie où il est écrit lui est montrée', async () => {
      // Écrite avant le suivi, sans accord : cette saisie n'est qu'à la personne.
      const saisie = await creer('saisie', { rpe: 7 });
      await stockage.transaction(async (d) => {
        const debut = instant.toISOString();
        await d.coachs.inserer({ usagerId: COACH, accordeLe: debut, accordeParId: COACH });
        await d.affectations.inserer({
          ...{ id: 'suivi-effort', coachId: COACH, athleteId: A, statut: 'active' },
          ...{ proposeeLe: debut, proposeeParId: COACH, repondueLe: debut, termineeLe: null },
        });
      });
      const fichier = await creer('fichier');
      const coach = async () => {
        const journal = await journalPourCoach(COACH, A, options());
        const lue = await sortiePourLecteur({ id: COACH, estAdmin: false }, fichier, options());
        const vu = { rpe: lue?.sortie.rpe, effortDe: lue?.sortie.effortDe };
        // La liste et la page disent la même chose.
        expect(journal?.find((s) => s.id === fichier)).toMatchObject(vu);
        return { ...vu, sorties: journal?.length };
      };
      expect(await coach()).toEqual({ rpe: null, effortDe: null, sorties: 1 });
      await definirPartagesSuivi(A, 'suivi-effort', ['journal'], options());
      expect(await coach()).toEqual({ rpe: 7, effortDe: saisie, sorties: 2 });
      instant = new Date(instant.getTime() + 60_000);
      await definirPartagesSuivi(A, 'suivi-effort', [], options());
      expect(await coach()).toEqual({ rpe: null, effortDe: null, sorties: 1 });
      expect(await dansLeJournal(fichier)).toMatchObject({ rpe: 7 });
    });
  });
}
