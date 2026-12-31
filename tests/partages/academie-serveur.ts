/**
 * Académie, jouée sur les deux stockages : quiz commencé, gardé, repris, corrigé et effacé ; envois simultanés, isolation entre
 * deux personnes, quiz qui change, limite, export et suppression du compte ; modules lus gardés dans le profil de coureur.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ESSAIS_QUIZ_MAX } from '@/lib/domain/academie';
import type { OnboardingValide } from '@/lib/domain/onboarding';
import {
  bilansDesQuiz,
  effacerEssais,
  envoyerEssai,
  ErreurQuiz,
  garderReponses,
  quizPour,
  type SaisieEssai,
} from '@/lib/serveur/academie';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import type { SortieStockee } from '@/lib/serveur/modele';
import type { EssaiQuizStocke } from '@/lib/serveur/modele-decrit';
import { enregistrerOnboarding, enregistrerProgressionAcademie, profilCoureurDe } from '@/lib/serveur/suivi';
import { insererUsagers, SAISIE_MAIN, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EFFORT = 'lire-leffort';
const JUSTES = { 'calcul-charge': '200', 'effort-facile': 'de-1-a-4', 'sans-effort': 'gardee' };
const PISTE = { 'distance-piste': '5-2-km', 'duree-piste': 'seance', 'effort-piste': 'repetitions' };
const PROFIL: OnboardingValide = {
  discipline: 'piste',
  objectif: 'Objectif fictif',
  niveau: 'confirme',
  volumeHebdoMin: 180,
  disponibilites: '',
  historique: '',
};

/** Une séance de « a » dont l'effort est noté. */
const SORTIE_NOTEE: SortieStockee = {
  ...SAISIE_MAIN,
  id: 'sortie-a',
  auteurId: 'a',
  date: '2027-02-28',
  type: 'course',
  titre: 'Sortie fictive',
  distanceM: 5000,
  dureeS: 1800,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 4,
  fcMoyenne: null,
  fcMax: null,
  origine: 'saisie',
  partage: 'prive',
  partageLe: null,
  bravos: [],
  commentaires: [],
  masquee: false,
  creeLe: '2027-02-28T12:00:00.000Z',
  modifieLe: '2027-02-28T12:00:00.000Z',
};

export function suiteAcademie(fabrique: FabriqueStockage): void {
  describe('Académie', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    /** 1er mars 2027, puis une minute de plus à chaque geste. */
    let minutes: number;
    const le = () => ({ stockage, maintenant: new Date(Date.UTC(2027, 2, 1, 17, (minutes += 1))) });

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      minutes = 0;
      await insererUsagers(stockage, ...['a', 'b', 'c', 'coach', 'equipe'].map((id) => usagerDeTest(id)));
    });
    afterEach(() => base.fermer());

    const refus = async (geste: Promise<unknown>): Promise<string> => {
      const erreur = await geste.then(
        () => null,
        (e: unknown) => e,
      );
      if (erreur === null) return 'aucun refus';
      if (!(erreur instanceof ErreurMetier)) throw erreur;
      return erreur instanceof ErreurQuiz ? erreur.raison : erreur.message;
    };
    const saisie = (reponses: SaisieEssai['reponses'], champs: Partial<SaisieEssai> = {}): SaisieEssai => ({
      moduleId: EFFORT,
      numero: 1,
      version: '1',
      reponses,
      ...champs,
    });
    const page = async (usagerId: string, moduleId = EFFORT) => {
      const lue = await quizPour(usagerId, moduleId, 'fr', le());
      if (!lue) throw new Error('Quiz introuvable');
      return lue;
    };
    const lignes = (filtre: Partial<EssaiQuizStocke> = {}) => stockage.lire((d) => d.academieEssais.liste(filtre));
    const inserer = (essais: readonly Partial<EssaiQuizStocke>[]) =>
      stockage.transaction(async (d) => {
        for (const essai of essais) {
          await d.academieEssais.inserer({
            usagerId: 'a',
            moduleId: EFFORT,
            numero: 1,
            version: '1',
            reponses: JUSTES,
            commenceLe: '2027-02-01T12:00:00.000Z',
            corrigeLe: '2027-02-01T12:05:00.000Z',
            correctes: 3,
            total: 3,
            ...essai,
          });
        }
      });

    it('un quiz se commence, se garde, se reprend, puis se corrige avec ses explications', async () => {
      expect(await page('a')).toMatchObject({
        propose: true,
        enCours: null,
        essai: { numero: 1, reponses: {} },
        corriges: [],
        detail: [],
      });
      expect((await bilansDesQuiz('a', le()))(EFFORT)).toEqual({
        questions: 3,
        gardees: null,
        dernier: null,
        sansErreur: false,
      });

      await garderReponses('a', saisie({ 'calcul-charge': '45' }), le());
      const repris = await page('a');
      expect(repris).toMatchObject({
        enCours: { numero: 1, commenceLe: '2027-03-01T17:03:00.000Z', change: false },
        essai: { numero: 1, reponses: { 'calcul-charge': '45' } },
        detail: [],
      });
      // Garder ne dit pas si la réponse est juste, et la page ne porte aucune explication.
      expect(JSON.stringify(repris)).not.toMatch(/5 × 40|juste|bonne/);
      expect((await bilansDesQuiz('a', le()))(EFFORT)).toMatchObject({ gardees: 1, dernier: null });

      // Une réponse manque : elle est nommée, et l'essai gardé ne change pas.
      const incomplet = saisie({ 'calcul-charge': '200', 'effort-facile': 'de-1-a-4' });
      expect(await envoyerEssai('a', incomplet, le())).toEqual({ manquantes: ['sans-effort'] });
      expect((await page('a')).essai?.reponses).toEqual({ 'calcul-charge': '45' });

      const essai = saisie({ ...JUSTES, 'effort-facile': 'de-5-a-7' });
      expect(await envoyerEssai('a', essai, le())).toEqual({ correctes: 2, total: 3 });
      const corrige = await page('a');
      expect(corrige).toMatchObject({
        enCours: null,
        essai: { numero: 2, reponses: {} },
        corriges: [{ numero: 1, correctes: 2, total: 3 }],
      });
      expect(corrige.detail.map(({ id, juste, reponse, bonne }) => [id, juste, reponse, bonne])).toEqual([
        ['calcul-charge', true, '200', '200'],
        ['effort-facile', false, 'De 5 à 7', 'De 1 à 4'],
        ['sans-effort', true, 'Elle reste au journal, sans charge.', 'Elle reste au journal, sans charge.'],
      ]);
      expect(corrige.detail[0]?.explication).toContain('5 × 40 = 200');
      expect(corrige.detail[0]?.source).toBe(corrige.lecon.etapes[3]);
      expect((await quizPour('a', EFFORT, 'en', le()))?.detail[1]).toMatchObject({ reponse: 'From 5 to 7' });
      expect(await lignes()).toMatchObject([{ commenceLe: '2027-03-01T17:03:00.000Z', correctes: 2 }]);

      // Un second essai sans erreur : le bilan le dit, et le premier reste.
      expect(await envoyerEssai('a', saisie(JUSTES, { numero: 2 }), le())).toEqual({ correctes: 3, total: 3 });
      expect((await page('a')).corriges.map(({ numero, correctes }) => [numero, correctes])).toEqual([
        [2, 3],
        [1, 2],
      ]);
      expect((await bilansDesQuiz('a', le()))(EFFORT)).toMatchObject({
        gardees: null,
        dernier: { correctes: 3, total: 3 },
        sansErreur: true,
      });
    });

    it('un essai corrigé ne se rejoue pas : un second envoi rend le premier résultat', async () => {
      const faux = saisie({ ...JUSTES, 'calcul-charge': '8' });
      expect(await envoyerEssai('a', faux, le())).toEqual({ correctes: 2, total: 3 });
      expect(await envoyerEssai('a', saisie(JUSTES), le())).toEqual({ correctes: 2, total: 3 });
      expect(await envoyerEssai('a', saisie({}), le())).toEqual({ correctes: 2, total: 3 });
      expect(await refus(garderReponses('a', saisie(JUSTES), le()))).toBe('corrige');
      expect(await lignes()).toMatchObject([{ numero: 1, correctes: 2, reponses: faux.reponses }]);
    });

    it('des envois simultanés font un seul essai ; garder au même moment ne le rouvre jamais', async () => {
      const faux = { ...JUSTES, 'calcul-charge': '8' };
      const issues = await Promise.all(
        [JUSTES, faux, JUSTES, faux].map((reponses) => envoyerEssai('a', saisie(reponses), le())),
      );
      const [seule] = await lignes();
      expect(await lignes()).toHaveLength(1);
      for (const issue of issues) expect(issue).toEqual({ correctes: seule?.correctes, total: 3 });

      const [garde, envoi] = await Promise.allSettled([
        garderReponses('b', saisie({ 'calcul-charge': '45' }), le()),
        envoyerEssai('b', saisie(JUSTES), le()),
      ]);
      expect(envoi).toMatchObject({ status: 'fulfilled', value: { correctes: 3, total: 3 } });
      if (garde.status === 'rejected') expect(garde.reason).toMatchObject({ raison: 'corrige' });
      expect(await lignes({ usagerId: 'b' })).toMatchObject([{ correctes: 3, reponses: JUSTES }]);
    });

    it('refuse un module inconnu, une autre version, un numéro périmé et des réponses vides ; écarte le reste', async () => {
      for (const moduleId of ['absent', 'constructor', '__proto__', '']) {
        expect(await quizPour('a', moduleId, 'fr', le())).toBeNull();
        expect(await refus(envoyerEssai('a', saisie(JUSTES, { moduleId }), le())), moduleId).toBe('inconnu');
      }
      expect(await refus(envoyerEssai('a', saisie(JUSTES, { version: '0' }), le()))).toBe('change');
      for (const numero of [0, 2, 1.5, Number.NaN])
        expect(await refus(envoyerEssai('a', saisie(JUSTES, { numero }), le())), String(numero)).toBe('perime');
      const inconnues: SaisieEssai['reponses'][] = [{}, { 'calcul-charge': '201' }, { ailleurs: '200' }];
      for (const reponses of inconnues) expect(await refus(garderReponses('a', saisie(reponses), le()))).toBe('vide');
      expect(await refus(garderReponses('absente', saisie(JUSTES), le()))).toBe('compte');
      expect(await envoyerEssai('a', saisie({ ...JUSTES, 'sans-effort': 'autre' }), le())).toEqual({
        manquantes: ['sans-effort'],
      });
      expect(await lignes()).toEqual([]);

      await garderReponses('a', saisie({ 'calcul-charge': '45', ailleurs: 'x', 'sans-effort': 'autre' }), le());
      expect(await lignes()).toMatchObject([{ reponses: { 'calcul-charge': '45' } }]);
    });

    it('chaque personne ne lit, ne corrige et n’efface que ses essais', async () => {
      await envoyerEssai('a', saisie(JUSTES), le());
      await garderReponses('a', saisie({ 'calcul-charge': '45' }, { numero: 2 }), le());
      // Le numéro d'un essai de « a » ne désigne rien chez « b ».
      expect(await refus(envoyerEssai('b', saisie(JUSTES, { numero: 2 }), le()))).toBe('perime');
      expect(await page('b')).toMatchObject({
        enCours: null,
        essai: { numero: 1, reponses: {} },
        corriges: [],
        detail: [],
      });
      expect((await bilansDesQuiz('b', le()))(EFFORT)).toMatchObject({ gardees: null, dernier: null });
      expect((await exporterDonnees('b', { stockage })).academieQuiz).toEqual([]);
      expect(await effacerEssais('b', EFFORT, le())).toBe(false);

      await envoyerEssai('b', saisie({ ...JUSTES, 'sans-effort': 'estimee' }), le());
      expect((await page('a')).corriges).toMatchObject([{ numero: 1, correctes: 3 }]);
      expect((await page('b')).corriges).toMatchObject([{ numero: 1, correctes: 2 }]);
      expect(await effacerEssais('b', EFFORT, le())).toBe(true);
      expect(await page('b')).toMatchObject({ essai: { numero: 1, reponses: {} }, corriges: [] });
      expect(await lignes()).toHaveLength(2);
      expect(new Set((await lignes()).map(({ usagerId }) => usagerId))).toEqual(new Set(['a']));
    });

    it('un coach ou l’équipe ne lit ni n’efface les quiz d’une autre personne', async () => {
      await envoyerEssai('a', saisie(JUSTES), le());
      await garderReponses('a', saisie({ 'calcul-charge': '45' }, { numero: 2 }), le());
      for (const lecteur of ['coach', 'equipe'] as const) {
        expect(await page(lecteur)).toMatchObject({
          enCours: null,
          essai: { numero: 1, reponses: {} },
          corriges: [],
          detail: [],
        });
        expect((await bilansDesQuiz(lecteur, le()))(EFFORT)).toMatchObject({ gardees: null, dernier: null });
        expect((await exporterDonnees(lecteur, { stockage })).academieQuiz).toEqual([]);
        expect(await effacerEssais(lecteur, EFFORT, le())).toBe(false);
      }
      expect((await page('a')).corriges).toMatchObject([{ numero: 1, correctes: 3 }]);
      expect(await lignes({ usagerId: 'a' })).toHaveLength(2);
    });

    it('un module sorti du profil ne s’essaie plus ; ses essais se lisent et s’effacent encore', async () => {
      const piste = { moduleId: 'seance-piste' };
      expect(await refus(envoyerEssai('a', saisie(PISTE, piste), le()))).toBe('horsProfil');
      expect(await page('a', 'seance-piste')).toMatchObject({ propose: false, essai: null });
      await enregistrerOnboarding('a', PROFIL, le());
      expect(await envoyerEssai('a', saisie(PISTE, piste), le())).toEqual({ correctes: 3, total: 3 });
      await garderReponses('a', saisie({ 'duree-piste': 'moyenne' }, { ...piste, numero: 2 }), le());

      await enregistrerOnboarding('a', { ...PROFIL, discipline: 'route' }, le());
      expect(await page('a', 'seance-piste')).toMatchObject({
        propose: false,
        essai: null,
        enCours: { numero: 2 },
        corriges: [{ numero: 1, correctes: 3 }],
        detail: [{ juste: true }, { juste: true }, { juste: true }],
      });
      expect(await refus(envoyerEssai('a', saisie(PISTE, { ...piste, numero: 2 }), le()))).toBe('horsProfil');
      expect(await effacerEssais('a', 'seance-piste', le())).toBe(true);
      expect(await lignes()).toEqual([]);
    });

    it('un quiz qui a changé ne reprend pas d’anciennes réponses, et garde les anciens résultats', async () => {
      await inserer([
        { version: '0', correctes: 1, reponses: { ancienne: 'x' } },
        { numero: 2, version: '0', reponses: { ancienne: 'y' }, corrigeLe: null, correctes: null, total: null },
      ]);
      expect(await page('a')).toMatchObject({
        enCours: { numero: 2, change: true },
        essai: { numero: 2, reponses: {} },
        corriges: [{ numero: 1, correctes: 1, total: 3 }],
        detail: [],
      });
      expect((await bilansDesQuiz('a', le()))(EFFORT)).toMatchObject({ gardees: null, dernier: { correctes: 1 } });
      expect((await exporterDonnees('a', { stockage })).academieQuiz).toMatchObject([
        { module: 'Lire l’effort ressenti', essai: 1, reponses: [{ question: 'ancienne', reponse: 'x' }] },
        { essai: 2, corrigeLe: null, bonnesReponses: null, questions: null },
      ]);
      const options = le();
      await garderReponses('a', saisie({ 'calcul-charge': '45' }, { numero: 2 }), options);
      expect(await lignes({ numero: 2 })).toMatchObject([
        { version: '1', commenceLe: options.maintenant.toISOString(), reponses: { 'calcul-charge': '45' } },
      ]);
    });

    it(`garde ${ESSAIS_QUIZ_MAX} essais au plus ; les effacer permet de recommencer`, async () => {
      await inserer(Array.from({ length: ESSAIS_QUIZ_MAX }, (_, i) => ({ numero: i + 1 })));
      expect(await page('a')).toMatchObject({ propose: true, essai: null });
      const suivant = saisie(JUSTES, { numero: ESSAIS_QUIZ_MAX + 1 });
      expect(await refus(envoyerEssai('a', suivant, le()))).toBe('limite');
      expect(await refus(garderReponses('a', suivant, le()))).toBe('limite');
      expect(await effacerEssais('a', EFFORT, le())).toBe(true);
      expect((await page('a')).essai).toEqual({ numero: 1, reponses: {} });
    });

    it('l’export dit chaque essai en clair ; supprimer le compte efface les siens et laisse les autres', async () => {
      await envoyerEssai('a', saisie({ ...JUSTES, 'effort-facile': 'de-5-a-7' }), le());
      await envoyerEssai('b', saisie(JUSTES), le());
      expect((await exporterDonnees('a', { stockage })).academieQuiz).toMatchObject([
        {
          module: 'Lire l’effort ressenti',
          essai: 1,
          bonnesReponses: 2,
          questions: 3,
          reponses: [
            { question: expect.stringContaining('40 minutes'), reponse: '200' },
            { reponse: 'De 5 à 7' },
            { reponse: 'Elle reste au journal, sans charge.' },
          ],
        },
      ]);
      await supprimerCompte('a', le());
      expect((await lignes()).map(({ usagerId }) => usagerId)).toEqual(['b']);
    });

    it('un module lu se garde dans le profil de la personne seule, même à deux gestes en même temps', async () => {
      const marquer = (usagerId: string, moduleId: string) => enregistrerProgressionAcademie(usagerId, moduleId, le());
      const lus = async (usagerId: string) => (await profilCoureurDe(usagerId, { stockage }))?.modulesTermines;
      expect(await refus(marquer('a', 'volume-declare'))).toContain('profil de coureur');
      await enregistrerOnboarding('a', PROFIL, le());
      await enregistrerOnboarding('b', PROFIL, le());
      expect(await refus(marquer('a', 'absent'))).toContain('n’existe pas');
      expect(await refus(marquer('a', 'seance-trail'))).toContain('n’est pas proposé');
      expect(await refus(marquer('a', EFFORT))).toContain('effort ressenti est noté');

      await Promise.all(['volume-declare', 'alerte-charge', 'seance-piste'].map((id) => marquer('a', id)));
      expect((await lus('a'))?.split(' ').sort()).toEqual(['alerte-charge', 'seance-piste', 'volume-declare']);
      expect(await lus('b')).toBe('');
      await stockage.transaction((d) => d.sorties.inserer(SORTIE_NOTEE));
      await marquer('a', EFFORT);
      expect(await lus('a')).toContain(EFFORT);
      expect((await exporterDonnees('a', { stockage })).profilCoureur).toMatchObject({
        modulesTermines: await lus('a'),
      });
      await supprimerCompte('a', le());
      expect(await lus('a')).toBeUndefined();
      expect(await lus('b')).toBe('');
    });
  });
}
