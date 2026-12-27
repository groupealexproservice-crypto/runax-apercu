/** SEC-P0-A : fixtures synthétiques, services et deux stockages réels. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { accordEnCours } from '@/lib/domain/consentements';
import { CODES_ALERTE_SANTE } from '@/lib/domain/pilotage';
import type { SortieValidee } from '@/lib/domain/sorties';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import { alertesDesAthletes, deciderAlerte, posteDe, postePourCoach } from '@/lib/serveur/pilotage';
import { bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { envoyerMessage, filPour, filPourEquipe } from '@/lib/serveur/suivi';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const A = 'sec-a';
const C = 'sec-coach';
const B = 'sec-b';
const E = 'sec-equipe';
const AFF = 'sec-aff';
const BILAN = { fatigue: 5, sommeilMin: 300, qualiteSommeil: 1, note: 'Note synthétique.' };
const MANUEL = 'Message synthétique manuel.';
const COURSE: SortieValidee = {
  date: '2026-12-25',
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  titre: 'Course synthétique',
  distanceM: 5000,
  dureeS: 1800,
  deniveleM: null,
  notes: 'Douleur synthétique.',
  ressenti: '',
  rpe: 8,
};

export function suiteSecP0aConsentementAlertes(fabrique: FabriqueStockage): void {
  describe('SEC-P0-A — alertes de santé et période de consentement', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    let ouverte: string;
    let validee: string;
    let nonSante: string;
    let texteAuto: string;
    const le = (jour = 26, heure = 15) => ({ stockage, maintenant: new Date(`2026-12-${jour}T${heure}:00:00.000Z`) });
    const codesSante = <T extends { code: (typeof CODES_ALERTE_SANTE)[number] }>(lignes: readonly T[]): T[] =>
      lignes.filter((a) => CODES_ALERTE_SANTE.includes(a.code));
    const alertes = (id = A) => stockage.lire((d) => d.alertesSuivi.deAthlete(id));
    const messages = () => stockage.lire((d) => d.messagesCoach.duFil(A, C));
    const exporte = async (id: string) => JSON.stringify(await exporterDonnees(id, le(27)));
    const perimer = async () => {
      // Fixture de changement de version : la ligne de l'accord ancien demeure active, sans la purge d'un retrait.
      await stockage.transaction(async (d) => {
        await d.consentements.retirer(A, 'recuperation', le(26, 16).maintenant.toISOString());
        await d.consentements.inserer({
          id: 'sec-ancien',
          usagerId: A,
          type: 'recuperation',
          version: '2026-01-01',
          langue: 'fr',
          accordeLe: le(20).maintenant.toISOString(),
          retireLe: null,
        });
      });
      expect(await stockage.lire(async (d) => accordEnCours(await d.consentements.de(A), 'recuperation'))).toBeNull();
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...[A, C, B, E].map((id) => usagerDeTest(id)));
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: C, accordeLe: le(20).maintenant.toISOString(), accordeParId: E });
        await d.affectations.inserer({
          id: AFF,
          coachId: C,
          athleteId: A,
          statut: 'active',
          proposeeLe: le(20).maintenant.toISOString(),
          proposeeParId: E,
          repondueLe: le(20).maintenant.toISOString(),
          termineeLe: null,
        });
      });
      for (const id of [A, B]) {
        await accorderConsentement(id, 'recuperation', 'fr', le(20));
        for (const jour of [25, 26]) await enregistrerBilanDuJour(id, BILAN, le(jour));
      }
      await creerSortie(A, COURSE, 'saisie', le(25));
      await creerSortie(A, { ...COURSE, date: '2026-12-26', notes: '', distanceM: 7000 }, 'saisie', le());
      const poste = await posteDe(A, le());
      ouverte = poste.alertes.find((a) => a.affectationId && a.code === 'mots-cles')?.id ?? '';
      validee = poste.alertes.find((a) => a.affectationId && a.code === 'fatigue-elevee')?.id ?? '';
      nonSante = poste.alertes.find((a) => a.affectationId && a.code === 'rpe-eleve')?.id ?? '';
      expect([ouverte, validee, nonSante].every(Boolean)).toBe(true);
      expect((await alertesDesAthletes(C, le())).get(AFF)?.map((a) => a.id)).toContain(ouverte);
      await deciderAlerte(C, validee, 'validee', '', le());
      texteAuto = (await messages()).find((m) => m.alerteCode === 'fatigue-elevee')?.texte ?? '';
      expect(texteAuto).not.toBe('');
      await envoyerMessage(A, C, MANUEL, le());
      expect((await filPour(C, A, le()))?.messages.map((m) => m.texte)).toContain(texteAuto);
    });
    afterEach(() => base.fermer());

    it('version ancienne : lectures actuelles cachent les alertes santé, mais pas le non-santé ni historique propriétaire', async () => {
      await perimer();
      expect((await lireIntelligenceDe(A, le(27))).recuperation.valeur).toBeNull();
      expect(await bilansPourCoach(C, A, le(27))).toEqual([]);
      const brut = await alertes();
      expect(codesSante(brut).length).toBeGreaterThan(0);
      const dashboard = (await alertesDesAthletes(C, le(27))).get(AFF) ?? [];
      const poste = await posteDe(A, le(27)); // même service que détail coach
      expect.soft(codesSante(dashboard)).toEqual([]);
      expect.soft(codesSante(poste.alertes)).toEqual([]);
      expect(dashboard.map((a) => a.id)).toContain(nonSante);
      expect(poste.alertes.map((a) => a.id)).toContain(nonSante);
      expect((await alertesDesAthletes(B, le(27))).size).toBe(0);
      expect(await alertes()).toEqual(brut);
      expect(await exporte(A)).toContain(texteAuto);
      expect((await lireIntelligenceDe(B, le(26))).recuperation.valeur).not.toBeNull();
    });

    it('version ancienne : décision directe santé refusée sans nouvelle écriture, non-santé autorisée', async () => {
      await perimer();
      const avant = await alertes();
      const messagesAvant = await messages();
      await expect(deciderAlerte(B, ouverte, 'validee', '', le(27))).rejects.toMatchObject({
        cle: 'coaching.alert.notYours',
      });
      const refus = await deciderAlerte(C, ouverte, 'validee', '', le(27)).then(
        () => null,
        (erreur: unknown) => erreur,
      );
      expect.soft(refus).toMatchObject({ name: 'ErreurMetier' });
      expect.soft(await alertes()).toEqual(avant);
      expect.soft(await messages()).toEqual(messagesAvant);
      await deciderAlerte(C, nonSante, 'validee', '', le(27));
      expect((await messages()).filter((m) => m.alerteCode === 'rpe-eleve')).toHaveLength(1);
    });

    it('version ancienne puis nouvel accord : anciens messages automatiques santé invisibles au coach/équipe, historique du sujet conservé', async () => {
      await perimer();
      const verifier = async () => {
        const coach = await filPour(C, A, le(27, 16));
        const equipe = await filPourEquipe(E, A, C, true, le(27, 16));
        for (const fil of [coach, equipe]) {
          expect(fil?.messages.map((m) => m.texte)).toContain(MANUEL);
          expect.soft(fil?.messages.map((m) => m.texte)).not.toContain(texteAuto);
        }
        expect.soft(await exporte(C)).not.toContain(texteAuto);
        expect(await exporte(A)).toContain(texteAuto);
        expect(await filPour(B, A, le(27, 16))).toBeNull();
      };
      const avant = await messages();
      await verifier();
      await accorderConsentement(A, 'recuperation', 'fr', le(27));
      await verifier();
      expect(await messages()).toEqual(avant);
      expect((await alertesDesAthletes(C, le(27, 16))).get(AFF)?.map((a) => a.id)).not.toContain(ouverte);
      await expect(deciderAlerte(C, ouverte, 'validee', '', le(27, 16))).rejects.toMatchObject({
        name: 'ErreurMetier',
      });
    });

    it('un réaccord le même jour ne réveille pas les anciens identifiants ni ne heurte l’unicité', async () => {
      await perimer();
      await accorderConsentement(A, 'recuperation', 'fr', le(26, 17));
      expect(codesSante((await posteDe(A, le(26, 18))).alertes)).toEqual([]);
      expect((await alertesDesAthletes(C, le(26, 18))).get(AFF)?.map((a) => a.id)).not.toContain(ouverte);
      await expect(deciderAlerte(C, ouverte, 'validee', '', le(26, 18))).rejects.toMatchObject({
        cle: 'coaching.alert.notFound',
      });
      // Un seul bilan de la nouvelle période ne suffit pas : ceux d'avant ne le complètent plus (CLAUDE-P0-04).
      await enregistrerBilanDuJour(A, BILAN, le(27));
      expect(codesSante((await posteDe(A, le(27, 16))).alertes)).toEqual([]);
      // Avec un second, la nouvelle alerte ne réutilise pas les anciens identifiants.
      await enregistrerBilanDuJour(A, BILAN, le(28));
      const nouveau = await posteDe(A, le(28, 16));
      const nouvelles = codesSante(nouveau.alertes);
      expect(nouvelles.length).toBeGreaterThan(0);
      expect(
        nouvelles.every(
          (a) => a.id !== ouverte && a.id !== validee && a.detecteeLe >= le(26, 17).maintenant.toISOString(),
        ),
      ).toBe(true);
      expect((await messages()).map((m) => m.texte)).toContain(texteAuto); // propriété historique, non effacée
      expect((await filPour(C, A, le(28, 16)))?.messages.map((m) => m.texte)).not.toContain(texteAuto);
    });

    it('une minute suffit : alerte à 15 h, nouvel accord à 15 h 01, l’ancienne alerte reste fermée au coach', async () => {
      await perimer();
      const a15h01 = { stockage, maintenant: new Date('2026-12-26T15:01:00.000Z') };
      const apres = { stockage, maintenant: new Date('2026-12-26T15:02:00.000Z') };
      expect((await alertes()).find((a) => a.id === ouverte)?.detecteeLe).toBe('2026-12-26T15:00:00.000Z');
      await accorderConsentement(A, 'recuperation', 'fr', a15h01);
      const liste = (await alertesDesAthletes(C, apres)).get(AFF) ?? [];
      const fiche = (await postePourCoach(C, A, apres))?.alertes ?? [];
      for (const lues of [liste, fiche]) {
        expect(codesSante(lues)).toEqual([]);
        expect(lues.map((a) => a.id)).toContain(nonSante);
      }
      await expect(deciderAlerte(C, ouverte, 'validee', '', apres)).rejects.toMatchObject({
        cle: 'coaching.alert.notFound',
      });
      expect((await filPour(C, A, apres))?.messages.map((m) => m.texte)).toEqual([MANUEL]);
      expect(JSON.stringify(await exporterDonnees(C, apres))).not.toContain(texteAuto);
      // Rien n'est effacé pour la personne : son fil et son export gardent son historique.
      expect((await alertes()).map((a) => a.id)).toContain(ouverte);
      expect((await filPour(A, C, apres))?.messages.map((m) => m.texte)).toContain(texteAuto);
    });

    it('décision et retrait concurrents ne laissent aucune alerte ni notification santé', async () => {
      const [decision, retrait] = await Promise.allSettled([
        deciderAlerte(C, ouverte, 'validee', '', le(26, 16)),
        retirerConsentement(A, 'recuperation', le(26, 16)),
      ]);
      expect(retrait).toMatchObject({ status: 'fulfilled', value: true });
      if (decision.status === 'rejected') expect(decision.reason).toMatchObject({ name: 'ErreurMetier' });
      expect(codesSante(await alertes())).toEqual([]);
      expect((await messages()).map((m) => m.texte)).toEqual([MANUEL]);
      expect((await alertes()).map((a) => a.id)).toContain(nonSante);
      expect((await lireIntelligenceDe(B, le(26))).recuperation.valeur).not.toBeNull();
    });

    it('retrait explicite puis réaccord : les anciennes alertes/messages restent effacés, autres données intactes', async () => {
      await retirerConsentement(A, 'recuperation', le(26, 16));
      expect(codesSante(await alertes())).toEqual([]);
      expect((await messages()).map((m) => m.texte)).toEqual([MANUEL]);
      await expect(deciderAlerte(C, ouverte, 'validee', '', le(27))).rejects.toMatchObject({
        cle: 'coaching.alert.notFound',
      });
      await accorderConsentement(A, 'recuperation', 'fr', le(27));
      expect((await alertesDesAthletes(C, le(27, 16))).get(AFF)?.map((a) => a.id)).not.toContain(ouverte);
      expect((await messages()).map((m) => m.texte)).toEqual([MANUEL]);
      expect((await alertes()).map((a) => a.id)).toContain(nonSante);
      expect((await lireIntelligenceDe(B, le(26))).recuperation.valeur).not.toBeNull();
      await expect(deciderAlerte(C, ouverte, 'validee', '', le(27, 16))).rejects.toMatchObject({
        cle: 'coaching.alert.notFound',
      });
    });
  });
}
