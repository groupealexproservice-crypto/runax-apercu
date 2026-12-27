/**
 * Ce que l'ancien coach ne lit plus et ne rouvre plus (registre n° 46, AUDIT-CLAUDE-PRIVACY-02, points A et B). Données
 * fictives, services et stockages réels.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  changerStatutProgramme,
  coachingDeAthlete,
  enregistrerProgramme,
  espaceCoachPour,
  modifierProgramme,
  programmesPubliesPour,
  proposerAffectation,
  repondreAProposition,
  retirerRoleCoach,
  terminerAffectationParEquipe,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { accorderConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { deciderAlerte, posteDe } from '@/lib/serveur/pilotage';
import { enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { envoyerMessage, filPour } from '@/lib/serveur/suivi';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const ATHLETE = 'apres-athlete';
const COACH = 'apres-coach';
const EQUIPE = 'apres-equipe';
const SUIVI = 'apres-suivi';
const DEBUT = '2026-12-20T10:00:00.000Z';
const BILAN = { fatigue: 5, sommeilMin: 300, qualiteSommeil: 1, note: '' };
const MANUEL = 'Message fictif écrit à la main.';
const TEXTE = { titre: 'Brouillon fictif', contenu: 'Texte fictif, sans conseil réel.' };

export function suiteApresFinDeSuivi(fabrique: FabriqueStockage): void {
  describe('après la fin du suivi', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const vue = { usagerId: EQUIPE, estAdmin: true };
    const le = (jour: number, heure = 15) => ({
      stockage,
      maintenant: new Date(Date.UTC(2026, 11, jour, heure)),
    });
    const textesDuFil = async (lecteur: string, autre: string, quand: ReturnType<typeof le>) =>
      (await filPour(lecteur, autre, quand))?.messages.map((m) => m.texte) ?? [];
    const exporte = async (id: string, quand: ReturnType<typeof le>) =>
      JSON.stringify(await exporterDonnees(id, quand));

    const FINS = {
      'l’athlète y met fin': (quand: ReturnType<typeof le>) => terminerMonCoaching(ATHLETE, SUIVI, quand),
      'l’équipe y met fin': (quand: ReturnType<typeof le>) => terminerAffectationParEquipe(vue, SUIVI, quand),
      'le rôle coach est retiré': (quand: ReturnType<typeof le>) => retirerRoleCoach(vue, COACH, quand),
    };

    /** Nouveau suivi du même couple, accepté par l'athlète. Renvoie son identifiant. */
    const reprendre = async (quand: ReturnType<typeof le>): Promise<string> => {
      await stockage.transaction(async (d) => {
        if (!(await d.coachs.parUsager(COACH)))
          await d.coachs.inserer({ usagerId: COACH, accordeLe: DEBUT, accordeParId: EQUIPE });
      });
      await proposerAffectation(vue, { coachPseudo: `test-${COACH}`, athletePseudo: `test-${ATHLETE}` }, quand);
      const { propositions } = await coachingDeAthlete(ATHLETE, quand);
      const id = propositions[0]?.id ?? '';
      await repondreAProposition(ATHLETE, id, true, { ...quand, avertissementLu: true });
      return id;
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...[ATHLETE, COACH, EQUIPE].map((id) => usagerDeTest(id)));
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: COACH, accordeLe: DEBUT, accordeParId: EQUIPE });
        await d.affectations.inserer({
          id: SUIVI,
          coachId: COACH,
          athleteId: ATHLETE,
          statut: 'active',
          proposeeLe: DEBUT,
          proposeeParId: EQUIPE,
          repondueLe: DEBUT,
          termineeLe: null,
        });
      });
    });
    afterEach(() => base.fermer());

    describe('messages automatiques de santé', () => {
      let automatique: string;

      beforeEach(async () => {
        await accorderConsentement(ATHLETE, 'recuperation', 'fr', le(20, 11));
        for (const jour of [21, 22]) await enregistrerBilanDuJour(ATHLETE, BILAN, le(jour));
        const alerte = (await posteDe(ATHLETE, le(22))).alertes.find((a) => a.code === 'fatigue-elevee');
        await deciderAlerte(COACH, alerte?.id ?? '', 'validee', '', le(22, 16));
        await envoyerMessage(ATHLETE, COACH, MANUEL, le(22, 17));
        const messages = await stockage.lire((d) => d.messagesCoach.duFil(ATHLETE, COACH));
        automatique = messages.find((m) => m.alerteCode === 'fatigue-elevee')?.texte ?? '';
        expect(automatique).not.toBe('');
        // Pendant le suivi, l'accord en cours : le coach les lit.
        expect(await textesDuFil(COACH, ATHLETE, le(22, 18))).toEqual(expect.arrayContaining([automatique, MANUEL]));
        expect(await exporte(COACH, le(22, 18))).toContain(automatique);
      });

      for (const [nom, finir] of Object.entries(FINS)) {
        it(`${nom} : l’ancien coach ne les lit plus, ni dans le fil ni dans son export ; l’athlète garde tout`, async () => {
          const avant = await stockage.lire((d) => d.messagesCoach.duFil(ATHLETE, COACH));
          await finir(le(23));
          expect(await textesDuFil(COACH, ATHLETE, le(23, 16))).toEqual([MANUEL]);
          expect(await exporte(COACH, le(23, 16))).not.toContain(automatique);
          expect(await textesDuFil(ATHLETE, COACH, le(23, 16))).toEqual(expect.arrayContaining([automatique, MANUEL]));
          expect(await exporte(ATHLETE, le(23, 16))).toContain(automatique);
          expect(await stockage.lire((d) => d.messagesCoach.duFil(ATHLETE, COACH))).toEqual(avant);
        });
      }

      it('un nouveau suivi ne lui rend pas ceux du précédent, mais lui montre les nouveaux', async () => {
        await terminerMonCoaching(ATHLETE, SUIVI, le(23));
        await reprendre(le(24));
        expect(await textesDuFil(COACH, ATHLETE, le(24, 16))).toEqual([MANUEL]);
        expect(await exporte(COACH, le(24, 16))).not.toContain(automatique);
        await enregistrerBilanDuJour(ATHLETE, BILAN, le(25));
        await enregistrerBilanDuJour(ATHLETE, BILAN, le(26));
        const nouvelle = (await posteDe(ATHLETE, le(26))).alertes.find(
          (a) => a.code === 'fatigue-elevee' && a.decideeLe === null,
        );
        await deciderAlerte(COACH, nouvelle?.id ?? '', 'validee', '', le(26, 16));
        const lus = (await filPour(COACH, ATHLETE, le(26, 17)))?.messages ?? [];
        expect(lus.filter((m) => m.alerteCode === 'fatigue-elevee')).toHaveLength(1);
        expect(await textesDuFil(ATHLETE, COACH, le(26, 17))).toHaveLength(3);
      });
    });

    describe('programmes d’un suivi précédent', () => {
      it('un ancien brouillon ne revient pas avec un nouveau suivi : ni lu, ni modifié, ni publié ; le nouveau fonctionne', async () => {
        const ancien = await enregistrerProgramme(COACH, SUIVI, TEXTE, le(21));
        await terminerMonCoaching(ATHLETE, SUIVI, le(23));
        const suivi = await reprendre(le(24));
        const garde = await stockage.lire((d) => d.programmes.parId(ancien));
        const versionLue = garde?.modifieLe ?? '';
        expect((await espaceCoachPour(COACH, suivi, le(24, 16)))?.programmes).toEqual([]);
        await expect(
          changerStatutProgramme(COACH, ancien, { statut: 'publie', versionLue }, le(24, 16)),
        ).rejects.toMatchObject({ cle: 'coaching.program.ended' });
        await expect(modifierProgramme(COACH, ancien, { ...TEXTE, versionLue }, le(24, 16))).rejects.toMatchObject({
          cle: 'coaching.program.ended',
        });
        expect(await programmesPubliesPour(ATHLETE, le(24, 17))).toEqual([]);
        // Rien n'est effacé : le texte du coach reste en base et dans son export.
        expect(await stockage.lire((d) => d.programmes.parId(ancien))).toEqual(garde);
        expect(await exporte(COACH, le(24, 17))).toContain(TEXTE.titre);

        const nouveau = await enregistrerProgramme(COACH, suivi, { ...TEXTE, titre: 'Nouveau fictif' }, le(24, 18));
        const fiche = await espaceCoachPour(COACH, suivi, le(24, 18));
        expect(fiche?.programmes.map((p) => p.id)).toEqual([nouveau]);
        expect(fiche?.programmesPrecedents).toBe(1);
        const version = fiche?.programmes[0]?.modifieLe ?? '';
        await changerStatutProgramme(COACH, nouveau, { statut: 'publie', versionLue: version }, le(24, 19));
        expect((await programmesPubliesPour(ATHLETE, le(24, 20))).map((p) => p.id)).toEqual([nouveau]);
      });

      it('un programme publié puis archivé par la fin du suivi ne se republie pas non plus ; l’athlète garde son export', async () => {
        const id = await enregistrerProgramme(COACH, SUIVI, TEXTE, le(21));
        const lu = async () => (await stockage.lire((d) => d.programmes.parId(id)))?.modifieLe ?? '';
        await changerStatutProgramme(COACH, id, { statut: 'publie', versionLue: await lu() }, le(21, 16));
        await terminerMonCoaching(ATHLETE, SUIVI, le(23));
        await reprendre(le(24));
        for (const statut of ['brouillon', 'publie'] as const) {
          await expect(
            changerStatutProgramme(COACH, id, { statut, versionLue: await lu() }, le(24, 16)),
          ).rejects.toMatchObject({ cle: 'coaching.program.ended' });
        }
        expect(await programmesPubliesPour(ATHLETE, le(24, 17))).toEqual([]);
        expect(await exporte(ATHLETE, le(24, 17))).toContain(TEXTE.titre);
      });
    });
  });
}
