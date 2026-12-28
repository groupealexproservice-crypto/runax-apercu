/** Calendrier de l'athlète et profil lu par les moteurs, sur les deux stockages. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ChampsObjectif } from '@/lib/domain/objectifs';
import type { Stockage } from '@/lib/serveur/depots';
import { calendrierDe } from '@/lib/serveur/calendrier';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import {
  enregistrerCourseLab,
  enregistrerPrevuLab,
  enregistrerProfilLab,
  lireMoteursDe,
} from '@/lib/serveur/performance-lab';
import { ajouterObjectif, modifierObjectif, objectifsDe } from '@/lib/serveur/objectifs';
import {
  ajouterSeanceStructuree,
  dupliquerPlanDe,
  enregistrerPlanPour,
  modifierPlanDe,
  placerPlanDe,
  planDe,
  plansPourCoach,
} from '@/lib/serveur/plans-enregistres';
import { creerEvenement, rejoindreEvenement } from '@/lib/serveur/social';
import { PARAMETRES } from './plans-enregistres';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

export function suiteCalendrier(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (jour: string) => ({ stockage, maintenant: new Date(`${jour}T15:00:00.000Z`) });

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('ana'), usagerDeTest('ben'));
  });
  afterEach(() => base.fermer());

  const evenement = (titre: string, debutLe: string) =>
    creerEvenement('ben', { titre, lieu: 'Parc fictif', debutLe, description: '' }, le('2026-12-01'));

  it('réunit course visée, séances et événements à venir, dans l’ordre, et rien du passé ni d’une autre personne', async () => {
    const demain = await evenement('Demain', '2026-12-21');
    const passe = await evenement('Passé', '2026-12-19');
    await evenement('Sans moi', '2026-12-22');
    await rejoindreEvenement('ana', demain, le('2026-12-02'));
    await rejoindreEvenement('ana', passe, le('2026-12-02'));
    await enregistrerCourseLab(
      'ana',
      { date: '2026-12-21', distanceM: 10_000, objectifS: 3000, resultatS: null },
      le('2026-12-02'),
    );
    await enregistrerPrevuLab('ana', { date: '2026-12-20', dureeS: 1800, distanceM: null }, le('2026-12-02'));
    await enregistrerPrevuLab('ana', { date: '2026-12-10', dureeS: 1800, distanceM: null }, le('2026-12-02'));
    await enregistrerPrevuLab('ben', { date: '2026-12-20', dureeS: 9999, distanceM: null }, le('2026-12-02'));
    expect(await calendrierDe('ana', le('2026-12-20'))).toMatchObject([
      { type: 'seance', date: '2026-12-20', dureeS: 1800 },
      { type: 'course', date: '2026-12-21', objectifS: 3000 },
      { type: 'evenement', date: '2026-12-21', titre: 'Demain', annule: false, club: null },
    ]);
    expect(await calendrierDe('ana', le('2026-12-22'))).toEqual([]);
  });

  it('un événement masqué par l’équipe disparaît, un événement annulé le dit, une réponse « non » n’y est pas', async () => {
    const id = await evenement('Sortie', '2026-12-21');
    await rejoindreEvenement('ana', id, le('2026-12-02'));
    await stockage.transaction((d) => d.social.modifierEvenement(id, { annuleLe: '2026-12-03T00:00:00.000Z' }));
    expect(await calendrierDe('ana', le('2026-12-20'))).toMatchObject([{ titre: 'Sortie', annule: true }]);
    await stockage.transaction((d) => d.social.modifierReponse(id, 'ana', 'non'));
    expect(await calendrierDe('ana', le('2026-12-20'))).toEqual([]);
    await stockage.transaction((d) => d.social.modifierReponse(id, 'ana', 'peut-etre'));
    expect(await calendrierDe('ana', le('2026-12-20'))).toMatchObject([{ peutEtre: true }]);
    await stockage.transaction((d) => d.social.masquerEvenement(id, true));
    expect(await calendrierDe('ana', le('2026-12-20'))).toEqual([]);
  });

  it('les deux moteurs lisent le profil de coureur ; sans lui, celui du laboratoire', async () => {
    const lus = async () => {
      const ia = (await lireIntelligenceDe('ana', le('2026-12-20'))).athlete;
      const lab = (await lireMoteursDe('ana', le('2026-12-20'))).athlete;
      expect([lab.discipline, lab.objectif]).toEqual([ia.discipline, ia.objectif]);
      return [ia.discipline, ia.objectif];
    };
    expect(await lus()).toEqual([null, null]);
    await enregistrerProfilLab('ana', { discipline: 'route', objectif: '10 km' }, le('2026-12-02'));
    expect(await lus()).toEqual(['route', '10 km']);
    await stockage.transaction((d) =>
      d.profils.enregistrer({
        usagerId: 'ana',
        discipline: 'trail',
        objectif: 'Une course fictive',
        niveau: 'debutant',
        volumeHebdoMin: 60,
        disponibilites: '',
        historique: '',
        misAJourLe: '2026-12-03T00:00:00.000Z',
        modulesTermines: '',
      }),
    );
    expect(await lus()).toEqual(['trail', 'Une course fictive']);
  });

  describe('saison', () => {
    const course = (champs: Partial<ChampsObjectif> = {}): ChampsObjectif => ({
      ...{ nature: 'course', titre: '', date: '2027-01-24', fuseau: 'America/Montreal', distanceM: 10_000 },
      ...{ priorite: 'A', objectifS: 2700, terrain: null, note: 'note privée' },
      ...champs,
    });
    let ce: ReturnType<typeof le>;
    beforeEach(() => void (ce = le('2027-01-06')));
    const plansDe = async (jour = '2027-01-06', langue: 'fr' | 'en' = 'fr') =>
      (await calendrierDe('ana', le(jour), langue)).filter((e) => e.type === 'plan');

    it('chaque course une seule fois, même celle que le laboratoire suit, avec sa priorité', async () => {
      const visee = { date: '2027-02-14', distanceM: 21_097.5, objectifS: 6000, resultatS: null };
      await enregistrerCourseLab('ana', visee, ce);
      expect(await calendrierDe('ana', ce)).toMatchObject([{ type: 'course', ...visee, priorite: 'A' }]);
      await ajouterObjectif('ana', course({ priorite: 'B' }), ce);
      await ajouterObjectif('ana', course({ nature: 'personnel', titre: 'But X', date: '2027-02-14' }), ce);
      await ajouterObjectif('ben', course({ date: '2027-01-10' }), ce);
      expect((await calendrierDe('ana', ce)).map((e) => [e.type, e.date, 'priorite' in e ? e.priorite : null])).toEqual(
        [
          ['course', '2027-01-24', 'B'],
          ['course', '2027-02-14', 'A'],
          ['but', '2027-02-14', 'A'],
        ],
      );
    });

    it('le même jour, les courses se lisent par priorité, pas dans un ordre de hasard', async () => {
      const jours = ['2027-01-24', '2027-02-14', '2027-03-07'];
      for (const date of jours) {
        for (const priorite of ['C', 'A', 'B'] as const) {
          await ajouterObjectif('ana', course({ date, priorite, titre: `Course ${priorite}` }), ce);
        }
      }
      expect((await calendrierDe('ana', ce)).map((e) => [e.date, e.type === 'course' && e.priorite])).toEqual(
        jours.flatMap((date) => ['A', 'B', 'C'].map((priorite) => [date, priorite])),
      );
    });

    it('un objectif quitte le calendrier quand son jour est passé là où il se court', async () => {
      await ajouterObjectif('ana', course({ date: '2027-01-10', fuseau: 'Pacific/Auckland' }), ce);
      const a = async (instant: string) =>
        (await calendrierDe('ana', { stockage, maintenant: new Date(instant) })).map((e) => e.date);
      // Minuit à Auckland, le 11 janvier : encore le 10 au matin à Montréal.
      expect(await a('2027-01-10T10:59:00.000Z')).toEqual(['2027-01-10']);
      expect(await a('2027-01-10T11:00:00.000Z')).toEqual([]);
    });

    it('un plan placé montre ses séances à venir, sans jour de repos, et dit lesquelles sont dures', async () => {
      const { id } = await enregistrerPlanPour('ana', PARAMETRES, ce);
      expect(await plansDe()).toEqual([]);
      // Un jeudi : la première semaine commence au lundi d'avant.
      expect((await placerPlanDe('ana', id, '2027-01-07', ce)).plan.debut).toBe('2027-01-04');
      const premieres = (await plansDe()).slice(0, 5).map((e) => [e.date, e.titre, e.dure]);
      expect(premieres).toEqual([
        ['2027-01-07', 'Footing facile', false],
        ['2027-01-09', 'Footing facile', false],
        ['2027-01-10', 'Sortie longue', true],
        ['2027-01-12', 'Seuil', true],
        ['2027-01-14', 'Footing facile', false],
      ]);
      expect(await plansDe('2027-02-28')).toMatchObject([{ date: '2027-02-28', plan: { id } }]);
      expect(await plansDe('2027-03-01')).toEqual([]);
      const anglais = (await plansDe('2027-01-06', 'en'))[2];
      expect(anglais).toMatchObject({ titre: 'Long run', plan: { langue: 'en' } });
    });

    it('déplacé, il suit ; modifié, il garde sa date ; copié, la copie n’y est pas ; retiré, il en sort', async () => {
      const { id } = await enregistrerPlanPour('ana', PARAMETRES, ce);
      await placerPlanDe('ana', id, '2027-01-04', ce);
      await placerPlanDe('ana', id, '2027-01-18', ce);
      expect((await plansDe())[0]?.date).toBe('2027-01-19');
      const change = await modifierPlanDe('ana', id, { ...PARAMETRES, semaines: 4 }, ce);
      expect(change.plan).toMatchObject({ debut: '2027-01-18', version: 2 });
      expect((await plansDe()).at(-1)?.date).toBe('2027-02-14');
      const avant = await plansDe();
      const copie = await dupliquerPlanDe('ana', id, ce);
      expect(copie.plan.debut).toBeUndefined();
      expect(await plansDe()).toEqual(avant);
      const retire = await placerPlanDe('ana', id, null, ce);
      expect(retire.plan).not.toHaveProperty('debut');
      expect(retire.plan.version).toBe(2);
      expect(await plansDe()).toEqual([]);
    });

    it('refuse une date qui n’existe pas ou trop lointaine, et le plan d’une autre personne', async () => {
      const { id } = await enregistrerPlanPour('ana', PARAMETRES, ce);
      await placerPlanDe('ana', id, '2027-01-04', ce);
      for (const date of ['', '2027-02-29', '4 janvier', '2033-01-03']) {
        await expect(placerPlanDe('ana', id, date, ce), date).rejects.toThrow('Date invalide');
      }
      const inconnu = await placerPlanDe('ana', 'inconnu', null, ce).catch((e: Error) => e.message);
      await expect(placerPlanDe('ben', id, null, ce)).rejects.toThrow(inconnu as string);
      expect((await planDe('ana', id, { stockage }))?.plan.debut).toBe('2027-01-04');
    });

    it('une séance à répétitions datée y est, celle ajoutée pendant qu’on place le plan aussi', async () => {
      const { id } = await enregistrerPlanPour('ana', PARAMETRES, ce);
      const repetitions = { count: '4', metres: '1000', recoverySeconds: '90', target: '4:30' };
      await Promise.all([
        ajouterSeanceStructuree('ana', id, { ...repetitions, localDay: '2027-01-23' }, ce),
        placerPlanDe('ana', id, '2027-01-04', ce),
        ajouterSeanceStructuree('ana', id, { ...repetitions, localDay: '2027-01-08' }, ce),
      ]);
      const lues = (await calendrierDe('ana', le('2027-01-09'))).filter((e) => e.type === 'repetitions');
      expect(lues).toMatchObject([
        { date: '2027-01-23', nombre: 4, metres: 1000, allureSecKm: 270, dure: true, plan: { id } },
      ]);
      expect((await planDe('ana', id, { stockage }))?.plan).toMatchObject({ debut: '2027-01-04', version: 3 });
    });

    it('la date où un plan est placé reste à la personne : son coach ne la reçoit pas, son export la donne', async () => {
      const debut = '2027-01-02T10:00:00.000Z';
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: 'ben', accordeLe: debut, accordeParId: 'ben' });
        await d.affectations.inserer({
          ...{ id: 'suivi', coachId: 'ben', athleteId: 'ana', statut: 'active' },
          ...{ proposeeLe: debut, proposeeParId: 'ben', repondueLe: debut, termineeLe: null },
        });
      });
      const { id } = await enregistrerPlanPour('ana', PARAMETRES, ce);
      await placerPlanDe('ana', id, '2027-01-04', ce);
      const recus = await plansPourCoach('ben', 'suivi', ce);
      expect(recus.map((plan) => plan.id)).toEqual([id]);
      expect(recus[0]?.plan).not.toHaveProperty('debut');
      expect(await exporterDonnees('ana', ce)).toMatchObject({ plansEnregistres: [{ plan: { debut: '2027-01-04' } }] });
    });

    it('lire le calendrier n’écrit rien : ni objectif repris du laboratoire, ni plan', async () => {
      const visee = { date: '2027-02-14', distanceM: 10_000, objectifS: null, resultatS: null };
      await enregistrerCourseLab('ana', visee, ce);
      await calendrierDe('ana', ce);
      expect(await stockage.lire((d) => d.objectifsCourse.liste({ usagerId: 'ana' }))).toEqual([]);
      const [{ id, version } = { id: '', version: '' }] = (await objectifsDe('ana', ce)).objectifs;
      await modifierObjectif('ana', id, version, course({ date: '2027-02-21' }), ce);
      expect(await calendrierDe('ana', ce)).toMatchObject([{ id, date: '2027-02-21' }]);
    });
  });
}
