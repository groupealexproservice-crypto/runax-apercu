/**
 * Stages et demandes d'intérêt, joués sur les deux stockages : écriture, relecture, publication, fermeture, archivage ;
 * demande, retrait, dernière demande possible, double envoi, isolation, export, suppression du compte et conservation.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { ACCORD_INTERET, TEXTES_JOUR, type JourStage, type SaisieStage } from '@/lib/domain/stages';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  archiverStage,
  catalogueStages,
  creerStage,
  demandesDuStage,
  enregistrerProgramme,
  ErreurStage,
  fermerStage,
  mesDemandes,
  modifierStage,
  noterContact,
  publierStage,
  relireStage,
  retirerInteret,
  rouvrirStage,
  signalerInteret,
  stagePour,
  stagePourEquipe,
  stagesPourEquipe,
  supprimerBrouillonStage,
} from '@/lib/serveur/stages';
import { purgerDonneesExpirees } from '@/lib/serveur/taches';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const PUBLIC: Vue = { usagerId: null, estAdmin: false };
const membre = (usagerId: string): Vue => ({ usagerId, estAdmin: false });

const SAISIE: SaisieStage = {
  slug: 'stage-essai',
  titreFr: 'Stage d’essai',
  titreEn: 'Trial camp',
  resumeFr: 'Résumé fictif.',
  resumeEn: 'Fictional summary.',
  lieuFr: 'Lieu fictif',
  lieuEn: 'Fictional place',
  descriptionFr: 'Description fictive.',
  descriptionEn: 'Fictional description.',
  encadrementFr: 'Encadrement fictif.',
  encadrementEn: 'Fictional staff.',
  conditionsFr: 'Conditions fictives.',
  conditionsEn: 'Fictional conditions.',
  debut: '2027-05-14',
  fin: '2027-05-15',
  fuseau: 'America/Montreal',
  niveau: 'tous',
  places: '10',
  demandesMax: '',
  contact: 'stages@example.test',
};
const jour = (numero: number): JourStage => ({
  numero,
  ...(Object.fromEntries(TEXTES_JOUR.map((champ) => [champ, `${champ} ${numero}, fictif`])) as Omit<
    JourStage,
    'numero'
  >),
});

export function suiteStages(fabrique: FabriqueStockage): void {
  describe('stages de course', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    /** 1er mars 2027, à midi, puis une minute de plus à chaque lecture : chaque geste a son instant. */
    let minutes: number;
    const le = (jourIso?: string) => ({
      stockage,
      maintenant: jourIso ? new Date(`${jourIso}T17:00:00.000Z`) : new Date(Date.UTC(2027, 2, 1, 17, (minutes += 1))),
    });

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      minutes = 0;
      const sansAdresse = { ...usagerDeTest('sans-adresse'), courrielVerifieLe: null };
      await insererUsagers(stockage, ...['equipe', 'a', 'b', 'c'].map((id) => usagerDeTest(id)), sansAdresse);
    });
    afterEach(() => base.fermer());

    const refus = async (geste: Promise<unknown>): Promise<string> => {
      const erreur = await geste.then(
        () => null,
        (e: unknown) => e,
      );
      if (erreur === null) return 'aucun refus';
      if (!(erreur instanceof ErreurMetier)) throw erreur;
      return erreur instanceof ErreurStage ? erreur.raison : erreur.message;
    };
    const vu = async (id: string) => (await stagePourEquipe(EQUIPE, id, le()))?.modifieLe ?? '';
    const audit = async () => (await stockage.lire((d) => d.audit.recents(50))).map((e) => e.action).reverse();
    const brouillon = async (champs: Partial<SaisieStage> = {}) => {
      const id = await creerStage(EQUIPE, { ...SAISIE, ...champs }, le());
      await enregistrerProgramme(EQUIPE, id, [jour(1), jour(2)], await vu(id), le());
      return id;
    };
    const publie = async (champs: Partial<SaisieStage> = {}) => {
      const id = await brouillon(champs);
      await relireStage(EQUIPE, id, await vu(id), le());
      await publierStage(EQUIPE, id, await vu(id), le());
      return id;
    };
    const demander = (usagerId: string, stageId: string, version = 1, options = le()) =>
      signalerInteret(usagerId, { stageId, version, accordVersion: ACCORD_INTERET.version, langue: 'fr' }, options);
    const lignes = () => stockage.lire((d) => d.stageInterets.liste());

    it('rien n’est public avant d’être écrit en entier, relu, puis publié', async () => {
      expect(await catalogueStages(le())).toEqual([]);
      const id = await creerStage(EQUIPE, { ...SAISIE, resumeEn: '', places: '' }, le());
      expect(await stagePour('stage-essai', PUBLIC, le())).toBeNull();
      expect(await stagePour('stage-essai', membre('a'), le())).toBeNull();
      expect(await stagePour('stage-essai', EQUIPE, le())).toMatchObject({ phase: 'brouillon', jours: [] });
      expect(await stagePourEquipe(EQUIPE, id, le())).toMatchObject({
        manques: ['resumeEn', 'places', 'programme'],
        aEcrire: [1, 2],
        reluPar: null,
      });
      expect(await refus(relireStage(EQUIPE, id, await vu(id), le()))).toContain('le résumé anglais');

      await modifierStage(EQUIPE, id, SAISIE, await vu(id), le());
      await enregistrerProgramme(EQUIPE, id, [jour(1), jour(2)], await vu(id), le());
      expect(await refus(publierStage(EQUIPE, id, await vu(id), le()))).toContain('Relisez d’abord');
      await relireStage(EQUIPE, id, await vu(id), le());
      // Une correction après la relecture la retire.
      await modifierStage(EQUIPE, id, { ...SAISIE, resumeFr: 'Résumé corrigé.' }, await vu(id), le());
      expect(await refus(publierStage(EQUIPE, id, await vu(id), le()))).toContain('Relisez d’abord');
      await relireStage(EQUIPE, id, await vu(id), le());
      await publierStage(EQUIPE, id, await vu(id), le());

      expect(await catalogueStages(le())).toMatchObject([{ slug: 'stage-essai', phase: 'ouvert', places: 10 }]);
      const page = await stagePour('stage-essai', PUBLIC, le());
      expect(page).toMatchObject({ resumeFr: 'Résumé corrigé.', version: 1, jours: [jour(1), jour(2)], moi: null });
      // La page publique ne porte ni compte de l'équipe, ni nombre de demandes, ni limite.
      for (const champ of ['creeParId', 'reluParId', 'demandes', 'demandesMax', 'modifieLe'])
        expect(page).not.toHaveProperty(champ);
      expect(await stagePourEquipe(EQUIPE, id, le())).toMatchObject({ reluPar: 'test-equipe', manques: [] });
      expect(await audit()).toEqual(['stage.relire', 'stage.relire', 'stage.publier']);
      expect(await refus(publierStage(EQUIPE, id, await vu(id), le()))).toContain('déjà publié');
    });

    it('un geste d’équipe est refusé à toute autre personne, et un état périmé à l’équipe', async () => {
      const id = await publie();
      const vuLe = await vu(id);
      for (const vue of [PUBLIC, membre('a')]) {
        for (const geste of [
          () => stagesPourEquipe(vue, le()),
          () => stagePourEquipe(vue, id, le()),
          () => creerStage(vue, { ...SAISIE, slug: 'autre' }, le()),
          () => modifierStage(vue, id, SAISIE, vuLe, le()),
          () => enregistrerProgramme(vue, id, [], vuLe, le()),
          () => relireStage(vue, id, vuLe, le()),
          () => publierStage(vue, id, vuLe, le()),
          () => fermerStage(vue, id, 'closes', le()),
          () => rouvrirStage(vue, id, le()),
          () => archiverStage(vue, id, le()),
          () => supprimerBrouillonStage(vue, id, le()),
          () => demandesDuStage(vue, id, le()),
          () => noterContact(vue, id, 'a', true, le()),
        ])
          expect(await refus(geste())).toContain('Accès réservé');
      }
      await modifierStage(EQUIPE, id, { ...SAISIE, resumeFr: 'Autre.' }, vuLe, le());
      for (const geste of [
        () => modifierStage(EQUIPE, id, SAISIE, vuLe, le()),
        () => enregistrerProgramme(EQUIPE, id, [jour(1), jour(2)], vuLe, le()),
        () => relireStage(EQUIPE, id, vuLe, le()),
      ])
        expect(await refus(geste())).toContain('rechargez-la');
      expect(await refus(creerStage(EQUIPE, SAISIE, le()))).toContain('déjà prise');
      expect(await refus(fermerStage(EQUIPE, 'absent', 'closes', le()))).toContain('introuvable');
    });

    it('publié, un stage garde son adresse, ses textes et son programme ; l’allonger laisse une journée à écrire', async () => {
      const id = await publie();
      const corriger = async (champs: Partial<SaisieStage>) =>
        refus(modifierStage(EQUIPE, id, { ...SAISIE, ...champs }, await vu(id), le()));
      expect(await corriger({ slug: 'autre-adresse' })).toContain('l’adresse ne change plus');
      expect(await corriger({ conditionsEn: '' })).toContain('les conditions en anglais');
      expect(await corriger({ fin: '2027-05-14' })).toContain('videz d’abord');
      expect(await corriger({ fin: '2027-05-16' })).toBe('aucun refus');
      expect(await stagePourEquipe(EQUIPE, id, le())).toMatchObject({ aEcrire: [3], version: 2, reluLe: null });
      const programme = async (...jours: JourStage[]) =>
        refus(enregistrerProgramme(EQUIPE, id, jours, await vu(id), le()));
      expect(await programme(jour(1), jour(2))).toContain('le programme de chaque jour');
      expect(await programme(jour(1), jour(2), jour(3), jour(4))).toContain('n’en fait pas partie');
      expect(await programme(jour(1), jour(2), jour(3))).toBe('aucun refus');
      expect((await stagePour('stage-essai', PUBLIC, le()))?.jours).toHaveLength(3);
    });

    it('une personne signale son intérêt une seule fois, voit son état, et le retire', async () => {
      const id = await publie();
      expect(await refus(demander('sans-adresse', id))).toContain('Confirmez');
      expect(await refus(demander('a', 'absent'))).toBe('introuvable');
      expect(await refus(demander('a', id, 2))).toBe('change');
      const ancien = { stageId: id, version: 1, accordVersion: '2020-01-01', langue: 'fr' } as const;
      expect(await refus(signalerInteret('a', ancien, le()))).toBe('accord');

      expect(await demander('a', id)).toBe('enregistree');
      expect(await demander('a', id)).toBe('deja');
      expect(await lignes()).toHaveLength(1);
      expect((await stagePour('stage-essai', membre('a'), le()))?.moi).toMatchObject({ aJour: true, contacteLe: null });
      expect((await stagePour('stage-essai', membre('b'), le()))?.moi).toBeNull();
      expect(await mesDemandes('a', le())).toMatchObject([
        { stage: { slug: 'stage-essai' }, demande: { aJour: true } },
      ]);
      expect(await mesDemandes('b', le())).toEqual([]);

      // Le retrait d'une autre personne ne touche pas la sienne.
      expect(await retirerInteret('b', id, le())).toBe(false);
      expect(await lignes()).toHaveLength(1);
      expect(await retirerInteret('a', id, le())).toBe(true);
      expect(await retirerInteret('a', id, le())).toBe(false);
      expect(await lignes()).toEqual([]);
    });

    it('un brouillon ne reçoit rien et se comporte comme un stage inconnu', async () => {
      const id = await brouillon();
      expect(await refus(demander('a', id))).toBe('introuvable');
      expect(await demandesDuStage(EQUIPE, id, le())).toBeNull();
      await supprimerBrouillonStage(EQUIPE, id, le());
      expect(await stagesPourEquipe(EQUIPE, le())).toEqual([]);
      expect(await stockage.lire((d) => d.stageJours.compter())).toBe(0);
    });

    it('deux envois à la fois n’en font qu’un ; la dernière demande possible ne va qu’à une personne', async () => {
      const id = await publie({ demandesMax: '1' });
      const [premier, second] = await Promise.all([demander('a', id), demander('a', id)]);
      expect([premier, second].sort()).toEqual(['deja', 'enregistree']);
      expect(await lignes()).toHaveLength(1);
      expect(await catalogueStages(le())).toMatchObject([{ phase: 'limite' }]);
      expect(await refus(demander('b', id))).toBe('complete');

      await retirerInteret('a', id, le());
      const issues = await Promise.all(['a', 'b', 'c'].map((qui) => refus(demander(qui, id))));
      expect(issues.sort()).toEqual(['aucun refus', 'complete', 'complete']);
      expect(await lignes()).toHaveLength(1);
    });

    it('un changement de dates est dit, et se confirme sans se heurter à la limite', async () => {
      const id = await publie({ demandesMax: '1' });
      await demander('a', id);
      const avant = (await lignes())[0];
      await modifierStage(EQUIPE, id, { ...SAISIE, demandesMax: '1', resumeFr: 'Corrigé.' }, await vu(id), le());
      expect((await mesDemandes('a', le()))[0]?.demande.aJour).toBe(true);
      await modifierStage(
        EQUIPE,
        id,
        { ...SAISIE, demandesMax: '1', debut: '2027-05-21', fin: '2027-05-22' },
        await vu(id),
        le(),
      );
      expect((await mesDemandes('a', le()))[0]?.demande.aJour).toBe(false);
      // La page ouverte avant le changement ne confirme pas à la place de la personne.
      expect(await refus(demander('a', id, 1))).toBe('change');
      expect(await demander('a', id, 2)).toBe('enregistree');
      expect(await lignes()).toEqual([{ ...avant, versionLue: 2 }]);
    });

    it('suspendue par une reprise, une demande laisse sa place, se refait s’il en reste une, et se retire toujours', async () => {
      const id = await publie({ demandesMax: '1' });
      await demander('a', id);
      const [avant] = await lignes();
      const suspendueLe = le().maintenant.toISOString();
      await stockage.transaction((d) => d.stageInterets.modifier({ stageId: id }, { suspendueLe }));
      expect(await catalogueStages(le())).toMatchObject([{ phase: 'ouvert' }]);
      expect((await exporterDonnees('a', { stockage })).stages).toMatchObject([{ suspendueLe }]);

      // Une autre personne prend la place : la demande suspendue ne la reprend pas.
      expect(await demander('b', id)).toBe('enregistree');
      expect(await refus(demander('a', id))).toBe('complete');
      expect((await demandesDuStage(EQUIPE, id, le()))?.demandes.map((d) => d.usagerId)).toEqual(['b']);
      await retirerInteret('b', id, le());
      expect(await demander('a', id)).toBe('enregistree');
      expect(await lignes()).toEqual([avant]);
      expect(await catalogueStages(le())).toMatchObject([{ phase: 'limite' }]);

      await stockage.transaction((d) => d.stageInterets.modifier({ stageId: id }, { suspendueLe }));
      expect(await retirerInteret('a', id, le())).toBe(true);
      expect(await lignes()).toEqual([]);
    });

    it('fermer, rouvrir, annuler et archiver changent ce qui se lit et ce qui se demande ; retirer reste possible', async () => {
      const id = await publie();
      await demander('a', id);
      expect(await refus(archiverStage(EQUIPE, id, le()))).toContain('Fermez d’abord');
      expect(await refus(fermerStage(EQUIPE, id, 'autre', le()))).toContain('raison de la liste');
      await fermerStage(EQUIPE, id, 'complet', le());
      expect(await catalogueStages(le())).toMatchObject([{ phase: 'complet' }]);
      expect(await refus(demander('b', id))).toBe('inconnue');
      await rouvrirStage(EQUIPE, id, le());
      expect(await demander('b', id)).toBe('enregistree');
      await fermerStage(EQUIPE, id, 'closes', le());
      await fermerStage(EQUIPE, id, 'annule', le());
      expect(await refus(rouvrirStage(EQUIPE, id, le()))).toContain('ne rouvre pas');
      expect(await catalogueStages(le())).toEqual([]);
      expect(await stagePour('stage-essai', PUBLIC, le())).toMatchObject({ phase: 'annule' });

      await archiverStage(EQUIPE, id, le());
      expect(await stagePour('stage-essai', membre('a'), le())).toBeNull();
      expect(await refus(demander('c', id))).toBe('introuvable');
      expect(await refus(modifierStage(EQUIPE, id, SAISIE, await vu(id), le()))).toContain('ne change plus');
      expect(await mesDemandes('a', le())).toMatchObject([{ stage: { phase: 'archive' } }]);
      expect(await retirerInteret('a', id, le())).toBe(true);
      expect((await audit()).slice(2)).toEqual([
        'stage.fermer',
        'stage.rouvrir',
        'stage.fermer',
        'stage.fermer',
        'stage.archiver',
      ]);
    });

    it('le premier jour ferme les demandes ; un stage fini quitte le catalogue et s’archive sans être fermé', async () => {
      const id = await publie();
      expect(await refus(demander('a', id, 1, le('2027-05-14')))).toBe('periode');
      expect(await catalogueStages(le('2027-05-15'))).toMatchObject([{ phase: 'commence' }]);
      expect(await catalogueStages(le('2027-05-16'))).toEqual([]);
      const tard = await brouillon({ slug: 'trop-tard' });
      expect(await refus(relireStage(EQUIPE, tard, await vu(tard), le('2027-05-14')))).toContain('à venir');
      await archiverStage(EQUIPE, id, le('2027-05-16'));
    });

    it('l’équipe lit le nombre, puis une liste réduite à de quoi écrire, et chaque lecture est inscrite', async () => {
      const id = await publie();
      await demander('a', id);
      await demander('b', id);
      expect(await stagesPourEquipe(EQUIPE, le())).toMatchObject([{ demandes: 2, statut: 'publie' }]);
      const avant = (await audit()).length;
      const lu = await demandesDuStage(EQUIPE, id, le());
      expect(lu?.titreFr).toBe('Stage d’essai');
      expect(lu?.demandes.map(({ creeLe: _creeLe, ...reste }) => reste)).toEqual(
        ['a', 'b'].map((qui) => ({
          usagerId: qui,
          pseudo: `test-${qui}`,
          courriel: `${qui}@example.test`,
          langue: 'fr',
          aJour: true,
          contacteLe: null,
        })),
      );
      expect((await audit()).slice(avant)).toEqual(['stage.lire-demandes']);

      await noterContact(EQUIPE, id, 'a', true, le());
      expect((await mesDemandes('a', le()))[0]?.demande.contacteLe).not.toBeNull();
      expect((await mesDemandes('b', le()))[0]?.demande.contacteLe).toBeNull();
      await noterContact(EQUIPE, id, 'a', false, le());
      expect((await mesDemandes('a', le()))[0]?.demande.contacteLe).toBeNull();
      expect(await refus(noterContact(EQUIPE, id, 'c', true, le()))).toContain('n’existe plus');
    });

    it('l’export dit ses demandes ; supprimer un compte efface les siennes et laisse le stage', async () => {
      const id = await publie();
      await demander('a', id);
      await demander('b', id);
      expect((await exporterDonnees('a', { stockage })).stages).toMatchObject([
        { stage: 'Stage d’essai', debut: '2027-05-14', langue: 'fr', accordVersion: ACCORD_INTERET.version },
      ]);
      expect((await exporterDonnees('c', { stockage })).stages).toEqual([]);
      await supprimerCompte('a', le());
      expect((await lignes()).map((ligne) => ligne.usagerId)).toEqual(['b']);
      // La personne qui l'a écrit et relu part : le stage reste public, sans la nommer.
      await supprimerCompte('equipe', le());
      expect(await stagePour('stage-essai', PUBLIC, le())).toMatchObject({ phase: 'ouvert' });
      expect(await stockage.lire((d) => d.stages.trouver({ id }))).toMatchObject({ creeParId: null, reluParId: null });
    });

    it('les demandes s’effacent 90 jours après le stage, son annulation ou son archivage', async () => {
      const fini = await publie();
      const annule = await publie({ slug: 'annule' });
      await demander('a', fini);
      await demander('a', annule);
      await fermerStage(EQUIPE, annule, 'annule', le('2027-03-02'));
      const purger = async (jourIso: string) => (await purgerDonneesExpirees(le(jourIso))).demandesStage;
      expect(await purger('2027-05-30')).toBe(0);
      expect(await purger('2027-05-31')).toBe(1);
      expect(await purger('2027-08-13')).toBe(0);
      expect(await purger('2027-08-14')).toBe(1);
      expect(await stockage.lire((d) => d.stages.compter())).toBe(2);
    });
  });
}
