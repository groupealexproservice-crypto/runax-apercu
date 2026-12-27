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
import { creerSortie } from '@/lib/serveur/journal';
import { actualiserPilotage, alertesDesAthletes, deciderAlerte, posteDe, postePourCoach } from '@/lib/serveur/pilotage';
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

export function suiteApresFinDeSuivi(fabrique: FabriqueStockage, coursesReelles = false): void {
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
    const noter = (ressenti: string, quand: ReturnType<typeof le>, distanceM = 5000) =>
      creerSortie(
        ATHLETE,
        {
          date: '2026-12-22',
          type: 'facile',
          sport: 'course',
          terrain: null,
          titre: 'Sortie fictive',
          distanceM,
          dureeS: 1500,
          deniveleM: null,
          notes: '',
          ressenti,
          rpe: null,
        },
        'saisie',
        quand,
      );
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
        const alerte = (await posteDe(ATHLETE, le(22))).alertes.find(
          (a) => a.affectationId && a.code === 'fatigue-elevee',
        );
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
          (a) => a.affectationId && a.code === 'fatigue-elevee' && a.decideeLe === null,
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

    describe('alertes d’un suivi précédent (AUDIT-CLAUDE-PRIVACY-06)', () => {
      const ouvertesDuPoste = async (quand: ReturnType<typeof le>) =>
        (await postePourCoach(COACH, ATHLETE, quand))?.alertes.map((a) => a.id) ?? [];
      let ancienne: string;

      beforeEach(async () => {
        await accorderConsentement(ATHLETE, 'recuperation', 'fr', le(20, 11));
        for (const jour of [21, 22]) await enregistrerBilanDuJour(ATHLETE, BILAN, le(jour));
        ancienne =
          (await posteDe(ATHLETE, le(22))).alertes.find((a) => a.affectationId && a.code === 'fatigue-elevee')?.id ??
          '';
        expect(await ouvertesDuPoste(le(22, 16))).toContain(ancienne);
      });

      for (const [nom, finir] of Object.entries(FINS)) {
        it(`${nom}, puis nouveau suivi : l’ancienne alerte ne revient ni au poste, ni dans la liste, ni par son identifiant`, async () => {
          await finir(le(22, 17));
          const suivi = await reprendre(le(23, 10));
          // La tâche planifiée passe aussi avant le coach : elle ne remet pas l'ancienne alerte « à valider ».
          await actualiserPilotage(le(23, 11));
          expect(await ouvertesDuPoste(le(23, 12))).not.toContain(ancienne);
          const liste = (await alertesDesAthletes(COACH, le(23, 12))).get(suivi) ?? [];
          expect(liste.map((a) => a.id)).not.toContain(ancienne);
          for (const decision of ['validee', 'ajustee'] as const) {
            await expect(deciderAlerte(COACH, ancienne, decision, '', le(23, 12))).rejects.toMatchObject({
              cle: 'coaching.alert.notFound',
            });
          }
          expect(await stockage.lire((d) => d.messagesCoach.duFil(ATHLETE, COACH))).toEqual([]);
          // L'athlète la garde, sans la mention « à valider par le coach ».
          const gardee = (await posteDe(ATHLETE, le(23, 13))).alertes.find((a) => a.id === ancienne);
          expect(gardee).toMatchObject({ statut: 'detectee', decideeLe: null });
        });
      }

      it('l’ancienne alerte encore ouverte n’empêche pas un nouveau signal, que le coach décide', async () => {
        await terminerMonCoaching(ATHLETE, SUIVI, le(22, 17));
        await reprendre(le(23, 10));
        for (const jour of [23, 24]) await enregistrerBilanDuJour(ATHLETE, BILAN, le(jour, 11));
        const nouvelles = (await postePourCoach(COACH, ATHLETE, le(24, 12)))?.alertes ?? [];
        const nouvelle = nouvelles.find((a) => a.affectationId && a.code === 'fatigue-elevee');
        expect(nouvelle?.id).toBeDefined();
        expect(nouvelle?.id).not.toBe(ancienne);
        await deciderAlerte(COACH, nouvelle?.id ?? '', 'validee', '', le(24, 13));
        const lus = (await filPour(COACH, ATHLETE, le(24, 14)))?.messages ?? [];
        expect(lus.map((m) => m.alerteCode)).toEqual(['fatigue-elevee']);
      });
    });

    describe('tout dans la même milliseconde, ou une horloge en retard', () => {
      for (const [nom, reprise] of [
        ['même milliseconde', 15],
        ['horloge en retard d’une heure', 14],
      ] as const) {
        it(`${nom} : ni ancien brouillon, ni ancienne alerte, ni ancien message ; les nouveaux fonctionnent`, async () => {
          await accorderConsentement(ATHLETE, 'recuperation', 'fr', le(20, 11));
          for (const jour of [21, 22]) await enregistrerBilanDuJour(ATHLETE, BILAN, le(jour, 9));
          const alertes = (await posteDe(ATHLETE, le(22))).alertes;
          const [validee, ouverte] = [
            alertes.find((a) => a.affectationId && a.code === 'fatigue-elevee')?.id ?? '',
            alertes.find((a) => a.affectationId && a.code !== 'fatigue-elevee')?.id ?? '',
          ];
          expect(ouverte).not.toBe('');
          await deciderAlerte(COACH, validee, 'validee', '', le(22));
          const ancien = await enregistrerProgramme(COACH, SUIVI, TEXTE, le(22));
          await terminerMonCoaching(ATHLETE, SUIVI, le(22));
          const suivi = await reprendre(le(22, reprise));

          const quand = le(22, reprise);
          expect((await espaceCoachPour(COACH, suivi, quand))?.programmesPrecedents).toBe(1);
          const versionLue = (await stockage.lire((d) => d.programmes.parId(ancien)))?.modifieLe ?? '';
          await expect(
            changerStatutProgramme(COACH, ancien, { statut: 'publie', versionLue }, quand),
          ).rejects.toMatchObject({ cle: 'coaching.program.ended' });
          // Rien d'ancien ne rouvre une alerte ; une donnée du nouveau suivi, au même instant, en ouvre une.
          expect((await postePourCoach(COACH, ATHLETE, quand))?.alertes).toEqual([]);
          await noter('Une douleur au mollet.', quand);
          const poste = (await postePourCoach(COACH, ATHLETE, quand))?.alertes ?? [];
          expect(poste.map((a) => a.id)).not.toContain(ouverte);
          expect(poste.map((a) => a.id)).not.toContain(validee);
          expect(poste.map((a) => [a.code, a.statut])).toEqual([['mots-cles', 'a_valider_coach']]);
          expect((await alertesDesAthletes(COACH, quand)).get(suivi)).toEqual(poste);
          await expect(deciderAlerte(COACH, validee, 'validee', '', quand)).rejects.toMatchObject({
            cle: 'coaching.alert.notFound',
          });
          await expect(deciderAlerte(COACH, ouverte, 'validee', '', quand)).rejects.toMatchObject({
            cle: 'coaching.alert.notFound',
          });
          expect(await textesDuFil(COACH, ATHLETE, quand)).toEqual([]);
          expect(await textesDuFil(ATHLETE, COACH, quand)).toHaveLength(1);

          const nouveau = await enregistrerProgramme(COACH, suivi, TEXTE, quand);
          const fiche = await espaceCoachPour(COACH, suivi, quand);
          expect(fiche?.programmes.map((p) => p.id)).toEqual([nouveau]);
          const version = fiche?.programmes[0]?.modifieLe ?? '';
          await changerStatutProgramme(COACH, nouveau, { statut: 'publie', versionLue: version }, quand);
          expect((await programmesPubliesPour(ATHLETE, quand)).map((p) => p.id)).toEqual([nouveau]);

          await deciderAlerte(COACH, poste[0]?.id ?? '', 'validee', '', quand);
          const lus = (await filPour(COACH, ATHLETE, quand))?.messages ?? [];
          expect(lus.map((m) => m.alerteCode)).toEqual(['mots-cles']);
          expect(await exporte(COACH, quand)).toContain(lus[0]?.texte);
          // L'athlète garde les deux messages, les alertes des deux suivis et l'ancien texte intact.
          expect(await textesDuFil(ATHLETE, COACH, quand)).toHaveLength(2);
          const siennes = (await posteDe(ATHLETE, quand)).alertes.map((a) => a.id);
          expect(siennes).toEqual(expect.arrayContaining([validee, ouverte, poste[0]?.id]));
          expect((await stockage.lire((d) => d.programmes.parId(ancien)))?.statut).toBe('brouillon');
        });
      }

      it('nouvelle version de l’accord sans que l’horloge ait avancé : acceptée, et rien d’ancien ne revient', async () => {
        await accorderConsentement(ATHLETE, 'recuperation', 'fr', le(20, 11));
        await terminerMonCoaching(ATHLETE, SUIVI, le(22));
        const suivi = await reprendre(le(22));
        for (const jour of [21, 22]) await enregistrerBilanDuJour(ATHLETE, BILAN, le(jour, 9));
        const alerte = (await postePourCoach(COACH, ATHLETE, le(22)))?.alertes[0]?.id ?? '';
        await deciderAlerte(COACH, alerte, 'validee', '', le(22));
        expect(await textesDuFil(COACH, ATHLETE, le(22))).toHaveLength(1);

        // Le texte de l'accord change : l'accord en cours porte alors une version ancienne.
        await stockage.transaction(async (d) => {
          await d.consentements.retirer(ATHLETE, 'recuperation', le(22).maintenant.toISOString());
          await d.consentements.inserer({
            id: 'accord-version-ancienne',
            usagerId: ATHLETE,
            type: 'recuperation',
            version: '2026-01-01',
            langue: 'fr',
            accordeLe: le(20, 11).maintenant.toISOString(),
            retireLe: null,
          });
        });
        const rienAncien = async (quand: ReturnType<typeof le>) => {
          expect((await postePourCoach(COACH, ATHLETE, quand))?.alertes.map((a) => a.id)).not.toContain(alerte);
          expect((await alertesDesAthletes(COACH, quand)).get(suivi)?.map((a) => a.id) ?? []).not.toContain(alerte);
          expect(await textesDuFil(COACH, ATHLETE, quand)).toEqual([]);
          expect(await exporte(COACH, quand)).not.toContain('Le coach confirme l’alerte');
        };
        await rienAncien(le(22));
        // Une horloge figée ne change rien : l'accord passe à cette date, et rien d'ancien ne se lit.
        await accorderConsentement(ATHLETE, 'recuperation', 'fr', le(22));
        const accords = await stockage.lire((d) => d.consentements.de(ATHLETE));
        expect(accords.find((a) => a.type === 'recuperation' && a.retireLe === null)?.accordeLe).toBe(
          le(22).maintenant.toISOString(),
        );
        await rienAncien(le(22));
        for (const jour of [23, 24]) await enregistrerBilanDuJour(ATHLETE, BILAN, le(jour, 9));
        const ensuite = (await postePourCoach(COACH, ATHLETE, le(24, 10)))?.alertes ?? [];
        expect(ensuite.some((a) => a.code === 'fatigue-elevee' && a.id !== alerte)).toBe(true);
        expect((await posteDe(ATHLETE, le(24, 10))).alertes.map((a) => a.id)).not.toEqual([]);
        expect(await textesDuFil(ATHLETE, COACH, le(24, 10))).toHaveLength(1);
      });

      it('une ancienne alerte encore ouverte ne retient plus le même code, même le jour même', async () => {
        await accorderConsentement(ATHLETE, 'recuperation', 'fr', le(20, 11));
        await noter('Une douleur au mollet.', le(22, 9));
        const ancienne = (await posteDe(ATHLETE, le(22))).alertes.find(
          (a) => a.affectationId && a.code === 'mots-cles',
        );
        await terminerMonCoaching(ATHLETE, SUIVI, le(22, 16));
        await reprendre(le(22, 17));
        expect((await postePourCoach(COACH, ATHLETE, le(22, 18)))?.alertes).toEqual([]);
        await noter('Une autre douleur.', le(22, 19), 7000);
        const nouvelles = (await postePourCoach(COACH, ATHLETE, le(22, 20)))?.alertes ?? [];
        expect(nouvelles.map((a) => a.code)).toEqual(['mots-cles']);
        expect(nouvelles[0]?.id).not.toBe(ancienne?.id);
      });
    });

    // Le fichier JSON traite une transaction à la fois : seule une vraie base laisse une écriture passer entre deux lectures.
    if (coursesReelles) {
      describe('fin et reprise du suivi pendant une action du coach', () => {
        /** Exécute `faire` juste après la première lecture du suivi par l'action, dans d'autres transactions. */
        const intercaler = (faire: () => Promise<unknown>): Stockage => {
          let fait = false;
          return {
            ...stockage,
            transaction: (travail) =>
              stockage.transaction((d) =>
                travail({
                  ...d,
                  affectations: {
                    ...d.affectations,
                    deAthlete: async (id) => {
                      const lues = await d.affectations.deAthlete(id);
                      if (!fait) {
                        fait = true;
                        await faire();
                      }
                      return lues;
                    },
                  },
                }),
              ),
          };
        };

        it('fin puis nouvel accord pendant la publication d’un ancien brouillon : refusée, rien n’est publié', async () => {
          const ancien = await enregistrerProgramme(COACH, SUIVI, TEXTE, le(22));
          const avant = await stockage.lire((d) => d.programmes.parId(ancien));
          const autre = intercaler(async () => {
            await terminerMonCoaching(ATHLETE, SUIVI, le(22, 16));
            await reprendre(le(22, 16));
          });
          await expect(
            changerStatutProgramme(
              COACH,
              ancien,
              { statut: 'publie', versionLue: avant?.modifieLe ?? '' },
              { ...le(22, 17), stockage: autre },
            ),
          ).rejects.toMatchObject({ cle: 'coaching.program.ended' });
          expect(await stockage.lire((d) => d.programmes.parId(ancien))).toEqual(avant);
          expect(await programmesPubliesPour(ATHLETE, le(22, 18))).toEqual([]);
        });

        it('fin du suivi pendant la décision d’une alerte : refusée, aucun message, l’alerte reste ouverte', async () => {
          await accorderConsentement(ATHLETE, 'recuperation', 'fr', le(20, 11));
          for (const jour of [21, 22]) await enregistrerBilanDuJour(ATHLETE, BILAN, le(jour, 9));
          const alerte = (await posteDe(ATHLETE, le(22))).alertes.find(
            (a) => a.affectationId && a.code === 'fatigue-elevee',
          );
          const autre = intercaler(() => terminerMonCoaching(ATHLETE, SUIVI, le(22, 16)));
          await expect(
            deciderAlerte(COACH, alerte?.id ?? '', 'validee', '', { ...le(22, 17), stockage: autre }),
          ).rejects.toMatchObject({ cle: 'coaching.alert.notYours' });
          expect(await stockage.lire((d) => d.alertesSuivi.de(alerte?.id ?? ''))).toEqual(alerte);
          expect(await stockage.lire((d) => d.messagesCoach.duFil(ATHLETE, COACH))).toEqual([]);
        });

        it('décision et fin de suivi lancées ensemble, puis reprise : l’ancienne alerte ne parle plus au coach', async () => {
          await accorderConsentement(ATHLETE, 'recuperation', 'fr', le(20, 11));
          for (const jour of [21, 22]) await enregistrerBilanDuJour(ATHLETE, BILAN, le(jour, 9));
          const alerte = (await posteDe(ATHLETE, le(22))).alertes.find(
            (a) => a.affectationId && a.code === 'fatigue-elevee',
          );
          const [, fin] = await Promise.allSettled([
            deciderAlerte(COACH, alerte?.id ?? '', 'validee', '', le(22, 16)),
            terminerMonCoaching(ATHLETE, SUIVI, le(22, 16)),
          ]);
          expect(fin.status).toBe('fulfilled');
          await reprendre(le(22, 16));
          expect(await textesDuFil(COACH, ATHLETE, le(22, 17))).toEqual([]);
          await expect(deciderAlerte(COACH, alerte?.id ?? '', 'validee', '', le(22, 17))).rejects.toMatchObject({
            cle: 'coaching.alert.notFound',
          });
        });
      });
    }
  });
}
