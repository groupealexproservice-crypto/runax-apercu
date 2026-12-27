/**
 * Renouvellement de l'accord « recuperation » après un changement de texte (registre n° 46, CLAUDE-P0-04) : rien de ce
 * qui a été saisi, calculé ou envoyé sous l'ancienne version ne revient au coach. Données fictives, stockages réels.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { alertesDesAthletes, deciderAlerte, posteDe, postePourCoach } from '@/lib/serveur/pilotage';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { envoyerMessage, filPour } from '@/lib/serveur/suivi';
import { insererUsagers, SAISIE_MAIN, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const ATHLETE = 'version-athlete';
const COACH = 'version-coach';
const SUIVI = 'version-suivi';
const DEBUT = '2026-12-20T10:00:00.000Z';
const BILAN = { fatigue: 5, sommeilMin: 300, qualiteSommeil: 1, note: '' };
const MANUEL = 'Message fictif écrit à la main.';

export function suiteVersionsAccord(fabrique: FabriqueStockage): void {
  describe('nouvelle version de l’accord de récupération', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = (jour: number, heure = 15, minute = 0) => ({
      stockage,
      maintenant: new Date(Date.UTC(2026, 11, jour, heure, minute)),
    });
    type Quand = ReturnType<typeof le>;
    const courir = (id: string, jour: number, ressenti: string, quand: Quand, distanceM = 5000) =>
      stockage.transaction((d) =>
        d.sorties.inserer({
          id,
          auteurId: ATHLETE,
          date: `2026-12-${jour}`,
          type: 'course',
          ...SAISIE_MAIN,
          titre: 'Sortie fictive',
          distanceM,
          dureeS: 1500,
          deniveleM: null,
          notes: '',
          ressenti,
          rpe: null,
          fcMoyenne: null,
          fcMax: null,
          origine: 'saisie',
          partage: 'prive',
          partageLe: null,
          bravos: [],
          commentaires: [],
          masquee: false,
          creeLe: quand.maintenant.toISOString(),
          modifieLe: quand.maintenant.toISOString(),
        }),
      );
    const accorder = (quand: Quand) => accorderConsentement(ATHLETE, 'recuperation', 'fr', quand);
    /** Le texte change : l'accord donné le 20 porte désormais une version ancienne. */
    const changerLeTexte = () =>
      stockage.transaction(async (d) => {
        await d.consentements.supprimerDe(ATHLETE);
        await d.consentements.inserer({
          id: 'accord-ancien',
          usagerId: ATHLETE,
          type: 'recuperation',
          version: '2026-01-01',
          langue: 'fr',
          accordeLe: le(20, 11).maintenant.toISOString(),
          retireLe: null,
        });
      });
    const accordActif = async () =>
      (await stockage.lire((d) => d.consentements.de(ATHLETE))).find((c) => c.retireLe === null);
    /** Tout ce que le coach lit de la santé, d'où qu'il le lise. */
    const santeLue = async (quand: Quand) => ({
      poste: (await postePourCoach(COACH, ATHLETE, quand))?.alertes.map((a) => a.code),
      liste: (await alertesDesAthletes(COACH, quand)).get(SUIVI)?.map((a) => a.code),
      sommeil: (await bilansPourCoach(COACH, ATHLETE, quand)).map((b) => b.date),
      fil: (await filPour(COACH, ATHLETE, quand))?.messages.map((m) => m.texte),
      export: JSON.stringify(await exporterDonnees(COACH, quand)).includes('Le coach confirme l’alerte'),
    });
    const RIEN = { poste: [], liste: [], sommeil: [], fil: [MANUEL], export: false };

    let decidee: string;
    let ouverte: string;

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...[ATHLETE, COACH].map((id) => usagerDeTest(id)));
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: COACH, accordeLe: DEBUT, accordeParId: COACH });
        await d.affectations.inserer({
          id: SUIVI,
          coachId: COACH,
          athleteId: ATHLETE,
          statut: 'active',
          proposeeLe: DEBUT,
          proposeeParId: COACH,
          repondueLe: DEBUT,
          termineeLe: null,
        });
      });
      // Sous l'ancienne version : deux bilans, une note, une alerte décidée avec son message, une alerte ouverte.
      await accorder(le(20, 11));
      for (const jour of [21, 22]) await enregistrerBilanDuJour(ATHLETE, BILAN, le(jour, 9));
      await courir('ancienne-note', 22, 'Une douleur au mollet.', le(22, 10));
      await envoyerMessage(ATHLETE, COACH, MANUEL, le(22, 11));
      const alertes = (await postePourCoach(COACH, ATHLETE, le(22)))?.alertes ?? [];
      const id = (code: string) => alertes.find((a) => a.code === code)?.id ?? '';
      [decidee, ouverte] = [id('fatigue-elevee'), id('mots-cles')];
      expect([decidee, ouverte]).not.toContain('');
      await deciderAlerte(COACH, decidee, 'validee', '', le(22));
      expect(await santeLue(le(22))).toMatchObject({ sommeil: ['2026-12-21', '2026-12-22'], export: true });
      await changerLeTexte();
    });
    afterEach(() => base.fermer());

    it('texte changé, accord pas encore renouvelé : le coach ne lit plus rien de la santé', async () => {
      expect(await santeLue(le(22, 16))).toEqual(RIEN);
    });

    for (const [nom, quand] of [
      ['horloge fixe', () => le(22)],
      ['horloge reculée d’une heure', () => le(22, 14)],
    ] as const) {
      it(`${nom} : le renouvellement est refusé, l’ancien accord reste tel quel, rien ne revient`, async () => {
        await expect(accorder(quand())).rejects.toMatchObject({ cle: 'recovery.consentTooSoon' });
        expect(await accordActif()).toMatchObject({ id: 'accord-ancien', retireLe: null });
        expect(await santeLue(quand())).toEqual(RIEN);
      });
    }

    for (const [nom, quand] of [
      ['le jour même', () => le(22, 15, 1)],
      ['le lendemain', () => le(23, 8)],
    ] as const) {
      it(`renouvelé ${nom}, à sa date réelle : ni ancien bilan, ni ancienne alerte, ni alerte recalculée`, async () => {
        await accorder(quand());
        expect((await accordActif())?.accordeLe).toBe(quand().maintenant.toISOString());
        expect(await santeLue(quand())).toEqual(RIEN);
        for (const id of [decidee, ouverte]) {
          await expect(deciderAlerte(COACH, id, 'validee', '', quand())).rejects.toMatchObject({
            cle: 'coaching.alert.notFound',
          });
        }
      });
    }

    it('l’athlète garde ses bilans, ses alertes, ses messages et son accord précédent', async () => {
      await accorder(le(23, 8));
      expect((await bilansDe(ATHLETE, le(23))).map((b) => b.date)).toEqual(['2026-12-21', '2026-12-22']);
      expect((await filPour(ATHLETE, COACH, le(23)))?.messages).toHaveLength(2);
      const alertes = await stockage.lire((d) => d.alertesSuivi.deAthlete(ATHLETE));
      expect(alertes.map((a) => a.id)).toEqual(expect.arrayContaining([decidee, ouverte]));
      const exporte = JSON.stringify(await exporterDonnees(ATHLETE, le(23)));
      for (const attendu of ['Une douleur au mollet.', 'Fatigue élevée sur les bilans saisis.', '2026-01-01']) {
        expect(exporte).toContain(attendu);
      }
    });

    it('de nouvelles données, saisies sous le nouvel accord, ouvrent une alerte que le coach lit et décide', async () => {
      await accorder(le(23, 8));
      await enregistrerBilanDuJour(ATHLETE, BILAN, le(23, 9));
      // Un seul nouveau bilan : la règle en demande deux. Les anciens ne complètent pas le compte.
      expect(await santeLue(le(23))).toEqual({ ...RIEN, sommeil: ['2026-12-23'] });
      await enregistrerBilanDuJour(ATHLETE, BILAN, le(24, 9));
      await courir('nouvelle-note', 24, 'Encore une douleur.', le(24, 10));
      const alertes = (await postePourCoach(COACH, ATHLETE, le(24)))?.alertes ?? [];
      expect(alertes.map((a) => a.code).sort()).toEqual(expect.arrayContaining(['fatigue-elevee', 'mots-cles']));
      const nouvelle = alertes.find((a) => a.code === 'fatigue-elevee')?.id ?? '';
      expect(nouvelle).not.toBe(decidee);
      await deciderAlerte(COACH, nouvelle, 'validee', '', le(24, 16));
      const lue = await santeLue(le(24, 17));
      expect(lue).toMatchObject({ sommeil: ['2026-12-23', '2026-12-24'], export: true });
      expect(lue.fil).toHaveLength(2);
    });

    it('même jour, même code encore ouvert : l’index retient le nouveau signal, sans montrer l’ancien', async () => {
      await accorder(le(22, 16));
      await courir('note-du-jour', 22, 'Une autre douleur.', le(22, 17), 7000);
      expect(await santeLue(le(22, 18))).toEqual(RIEN);
      const demain = (await postePourCoach(COACH, ATHLETE, le(23)))?.alertes ?? [];
      expect(demain.map((a) => a.code)).toEqual(['mots-cles']);
      expect(demain[0]?.id).not.toBe(ouverte);
    });

    it('retrait explicite puis nouvel accord : tout est effacé, et une ancienne note n’ouvre pas d’alerte', async () => {
      await retirerConsentement(ATHLETE, 'recuperation', le(22, 16));
      expect(await bilansDe(ATHLETE, le(22, 16))).toEqual([]);
      await accorder(le(22, 17));
      expect(await santeLue(le(22, 18))).toEqual(RIEN);
      expect((await posteDe(ATHLETE, le(22, 18))).alertes).toEqual([]);
      expect(await stockage.lire((d) => d.alertesSuivi.deAthlete(ATHLETE))).toEqual([]);
    });
  });
}
