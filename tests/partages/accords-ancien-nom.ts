/**
 * Une personne qui avait tout accepté quand la plateforme s'appelait encore BENEX ATHLETIC (MARQUE-RUNAX-01). Le nom fait
 * partie du texte lu : aucun de ses accords n'est présumé donné sous le nouveau. Rien de ce qu'elle avait confié n'est
 * perdu pour autant, et son export lui rend chaque texte tel qu'elle l'a lu. Données fictives, stockages réels.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { politiqueAAccepter, POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { accordEnCours, TEXTES_CONSENTEMENT, type TypeConsentement } from '@/lib/domain/consentements';
import { ANCIENNE_MARQUE, MARQUE } from '@/lib/ecosysteme/marque';
import type { Locale } from '@/lib/i18n/locales';
import { coachingDeAthlete } from '@/lib/serveur/coaching';
import { accepterPolitique, exporterDonnees, politiqueAcceptee } from '@/lib/serveur/comptes';
import { accorderConsentement, consentementsDe, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, journalDe } from '@/lib/serveur/journal';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { COURSE, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const ATHLETE = 'ancien-nom-athlete';
const COACH = 'ancien-nom-coach';
const SUIVI = 'ancien-nom-suivi';
const AVANT = '2026-12-24T10:00:00.000Z';
const LE_24 = new Date(AVANT);
const LE_28 = new Date('2026-12-28T15:00:00Z');
const LE_29 = new Date('2026-12-29T15:00:00Z');
const FC = { fcMoyenne: 163, fcMax: 191 } as const;
const BILAN = { fatigue: 3, sommeilMin: 420, qualiteSommeil: 4, note: 'Note fictive.' };

/** Les textes acceptés, dans deux langues : la personne avait changé de langue entre deux accords. */
const ANCIENS: readonly { type: TypeConsentement; version: string; langue: Locale }[] = [
  { type: 'sante', version: '2026-12-22', langue: 'fr' },
  { type: 'avertissement-coaching', version: '2026-12-22', langue: 'fr' },
  { type: 'recuperation', version: '2026-12-24', langue: 'en' },
];

export function suiteAccordsAncienNom(fabrique: FabriqueStockage): void {
  describe('accords donnés sous l’ancien nom de la plateforme', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = (maintenant: Date) => ({ stockage, maintenant });
    const importer = (date: string, quand: Date) =>
      creerSortie(
        ATHLETE,
        {
          date,
          type: 'facile',
          ...COURSE,
          titre: 'Sortie fictive',
          distanceM: 8000,
          dureeS: 2400,
          deniveleM: null,
          notes: '',
          ressenti: '',
          rpe: null,
        },
        'fichier',
        le(quand),
        FC,
      );
    const accordsExportes = async (quand: Date) =>
      (await exporterDonnees(ATHLETE, le(quand))).consentements as {
        type: TypeConsentement;
        titre: string;
        version: string;
        langue: Locale;
        accordeLe: string;
        retireLe: string | null;
        texteLu: string | null;
      }[];
    const frequences = async () => (await journalDe(ATHLETE, le(LE_28))).map((s) => s.fcMoyenne);

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(
        stockage,
        { ...usagerDeTest(ATHLETE, 'test-ancien-nom'), politiqueVersion: '2026-12-24' },
        usagerDeTest(COACH, 'test-ancien-nom-coach'),
      );
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: COACH, accordeLe: AVANT, accordeParId: COACH });
        await d.affectations.inserer({
          id: SUIVI,
          coachId: COACH,
          athleteId: ATHLETE,
          statut: 'active',
          proposeeLe: AVANT,
          proposeeParId: COACH,
          repondueLe: AVANT,
          termineeLe: null,
        });
      });
      // Ce que la personne avait confié sous ses anciens accords : une sortie avec sa fréquence cardiaque, un bilan.
      for (const { type, langue } of ANCIENS) await accorderConsentement(ATHLETE, type, langue, le(LE_24));
      await importer('2026-12-24', LE_24);
      await enregistrerBilanDuJour(ATHLETE, BILAN, le(LE_24));
      await stockage.transaction(async (d) => {
        const accords = await d.consentements.de(ATHLETE);
        await d.consentements.supprimerDe(ATHLETE);
        for (const { type, version } of ANCIENS) {
          const accord = accords.find((donne) => donne.type === type);
          if (accord) await d.consentements.inserer({ ...accord, version });
        }
      });
    });
    afterEach(() => base.fermer());

    it('aucun accord n’est présumé : la politique et chaque texte sont redemandés, et rien de neuf n’est gardé', async () => {
      expect(politiqueAAccepter(await politiqueAcceptee(ATHLETE, le(LE_28)))).toBe(true);
      const accords = await consentementsDe(ATHLETE, le(LE_28));
      for (const { type } of ANCIENS) expect(accordEnCours(accords, type), type).toBeNull();
      await importer('2026-12-28', LE_28);
      expect((await frequences()).filter((fc) => fc !== null)).toEqual([FC.fcMoyenne]);
      await expect(enregistrerBilanDuJour(ATHLETE, BILAN, le(LE_28))).rejects.toMatchObject({
        cle: 'recovery.consentRequired',
      });
      expect(await bilansPourCoach(COACH, ATHLETE, le(LE_28))).toEqual([]);
    });

    it('rien n’est perdu sans un geste : fréquences, bilans, suivi et accords passés restent', async () => {
      expect(await frequences()).toEqual([FC.fcMoyenne]);
      expect(await bilansDe(ATHLETE, le(LE_28))).toEqual([{ date: '2026-12-24', ...BILAN }]);
      expect((await coachingDeAthlete(ATHLETE, le(LE_28))).actifs).toHaveLength(1);
      expect((await consentementsDe(ATHLETE, le(LE_28))).map(({ version, retireLe }) => [version, retireLe])).toEqual(
        ANCIENS.map(({ version }) => [version, null]),
      );
    });

    it('l’export rend chaque texte tel qu’il a été lu, sous l’ancien nom, puis le nouveau à côté', async () => {
      const avant = await accordsExportes(LE_28);
      expect(avant.map(({ type, version, langue }) => ({ type, version, langue }))).toEqual(ANCIENS);
      for (const { type, titre, langue, texteLu } of avant) {
        const actuel = TEXTES_CONSENTEMENT[type].textes[langue];
        expect(texteLu, type).toContain(ANCIENNE_MARQUE);
        expect(texteLu?.replaceAll(ANCIENNE_MARQUE, MARQUE), type).toBe(actuel.texte);
        expect(titre, type).toBe(actuel.titre);
      }

      await accorderConsentement(ATHLETE, 'sante', 'fr', le(LE_28));
      const sante = (await accordsExportes(LE_29)).filter(({ type }) => type === 'sante');
      expect(sante.map(({ version, accordeLe, retireLe }) => ({ version, accordeLe, retireLe }))).toEqual([
        { version: '2026-12-22', accordeLe: AVANT, retireLe: LE_28.toISOString() },
        { version: TEXTES_CONSENTEMENT.sante.version, accordeLe: LE_28.toISOString(), retireLe: null },
      ]);
      expect(sante[0]?.texteLu).toContain(ANCIENNE_MARQUE);
      expect(sante[1]?.texteLu).not.toContain(ANCIENNE_MARQUE);
      expect(sante[1]?.texteLu).toContain(MARQUE);
    });

    it('après un nouvel accord, tout reprend ; celui de la politique ne vaut pas pour la santé', async () => {
      await accepterPolitique(ATHLETE, le(LE_28));
      expect(await politiqueAcceptee(ATHLETE, le(LE_28))).toBe(POLITIQUE_VERSION);
      expect(accordEnCours(await consentementsDe(ATHLETE, le(LE_28)), 'sante')).toBeNull();

      await accorderConsentement(ATHLETE, 'sante', 'fr', le(LE_28));
      await accorderConsentement(ATHLETE, 'recuperation', 'fr', le(LE_28));
      await importer('2026-12-29', LE_29);
      expect((await frequences()).filter((fc) => fc !== null)).toEqual([FC.fcMoyenne, FC.fcMoyenne]);
      await enregistrerBilanDuJour(ATHLETE, BILAN, le(LE_29));
      expect((await bilansDe(ATHLETE, le(LE_29))).map(({ date }) => date)).toEqual(['2026-12-24', '2026-12-29']);
      // Le coach ne lit que ce qui est saisi sous le nouvel accord.
      expect((await bilansPourCoach(COACH, ATHLETE, le(LE_29))).map(({ date }) => date)).toEqual(['2026-12-29']);
    });

    it('retirer un ancien accord, sans accepter le nouveau, efface comme avant', async () => {
      expect(await retirerConsentement(ATHLETE, 'sante', le(LE_28))).toBe(true);
      expect(await frequences()).toEqual([null]);
      expect(await retirerConsentement(ATHLETE, 'recuperation', le(LE_28))).toBe(true);
      expect(await bilansDe(ATHLETE, le(LE_28))).toEqual([]);
    });
  });
}
