/**
 * Performance Lab sur les deux stockages : recette, dédoublonnage, coach, export, suppression.
 */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { SortieValidee } from '@/lib/domain/sorties';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import type { Stockage } from '@/lib/serveur/depots';
import { retirerRoleCoach } from '@/lib/serveur/coaching';
import { creerSortie, supprimerSortie } from '@/lib/serveur/journal';
import {
  definirSelectionLab,
  enregistrerCourseLab,
  enregistrerPrevuLab,
  enregistrerProfilLab,
  enregistrerTestLab,
  lireLabDe,
  lireMoteursDe,
  proposerAvisLab,
  publierAvisLab,
  selectionPourCoach,
  coursePourCoach,
  courseViseeDe,
  testsPourCoach,
  validerTestLab,
} from '@/lib/serveur/performance-lab';
import { ajouterSeuilsLab, corrigerSeuilsLab, mesuresLabDe, supprimerMesureLab } from '@/lib/serveur/mesures-lab';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const COURSE: SortieValidee = {
  date: '2026-12-21',
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  titre: 'Sortie fictive',
  distanceM: 10_000,
  dureeS: 2400,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 4,
};

export function suitePerformanceLabServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (jour: string) => ({ stockage, maintenant: new Date(`${jour}T15:00:00.000Z`) });

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, ...['ana', 'coach', 'tiers'].map((id) => usagerDeTest(id)));
    await stockage.transaction(async (d) => {
      await d.coachs.inserer({ usagerId: 'coach', accordeLe: '2026-12-01T00:00:00.000Z', accordeParId: 'tiers' });
      await d.affectations.inserer({
        id: 'aff-1',
        coachId: 'coach',
        athleteId: 'ana',
        statut: 'active',
        proposeeLe: '2026-12-01T00:00:00.000Z',
        proposeeParId: 'tiers',
        repondueLe: '2026-12-02T00:00:00.000Z',
        termineeLe: null,
      });
    });
  });
  afterEach(() => base.fermer());

  it('compte une sortie reçue deux fois une seule fois, selon la recette du 25 décembre', async () => {
    await creerSortie('ana', COURSE, 'fichier', le('2026-12-21'));
    await creerSortie('ana', COURSE, 'saisie', { ...le('2026-12-21'), refuserDoublon: false });
    await creerSortie(
      'ana',
      { ...COURSE, date: '2026-12-23', distanceM: 5000, dureeS: 1200 },
      'saisie',
      le('2026-12-23'),
    );
    await creerSortie(
      'ana',
      { ...COURSE, date: '2026-12-16', distanceM: 12_000, dureeS: 3000 },
      'saisie',
      le('2026-12-16'),
    );
    await enregistrerPrevuLab('ana', { date: '2026-12-21', dureeS: 2460, distanceM: 10_000 }, le('2026-12-20'));
    const lab = await lireLabDe('ana', le('2026-12-25'));
    expect(lab.semaine.metres).toBe(15_000);
    expect(lab.semaine.precedentMetres).toBe(12_000);
    expect(lab.seances).toHaveLength(2);
    expect(lab.seances.find((s) => s.metres === 10_000)?.prevuS).toBe(2460);
    expect(lab.avisCoach).toBeNull();
    const moteurs = await lireMoteursDe('ana', le('2026-12-25'));
    expect(moteurs.hub.doublons).toBe(1);
    expect(moteurs.athlete.seancesJournal).toBe(3);
    expect(moteurs.prediction.nature).toBe('estimation');
    expect(moteurs.signaux.every((s) => s.diagnostic === false)).toBe(true);
  });

  it('laisse la cible indisponible si aucune course Lab n’est enregistrée', async () => {
    await creerSortie('ana', COURSE, 'saisie', le('2026-12-21'));
    const moteurs = await lireMoteursDe('ana', le('2026-12-25'));
    expect(moteurs.prediction.distanceCibleM).toBeNull();
    expect(moteurs.prediction.estimeS).toBeNull();
    expect(moteurs.prediction.basS).toBeNull();
    expect(moteurs.prediction.hautS).toBeNull();
  });

  it('retire le volume après suppression, sans doubler au réimport logique', async () => {
    const id = await creerSortie('ana', COURSE, 'saisie', le('2026-12-21'));
    expect((await lireLabDe('ana', le('2026-12-25'))).semaine.metres).toBe(10_000);
    await supprimerSortie('ana', id, le('2026-12-22'));
    expect((await lireLabDe('ana', le('2026-12-25'))).semaine.metres).toBe(0);
    expect((await lireLabDe('ana', le('2026-12-25'))).etat).toBe('vide');
  });

  it('un réimport du même fichier ne double ni le volume ni les séances', async () => {
    const empreinte = 'a'.repeat(64);
    const details = { cadenceMoyenne: null, empreinteFichier: empreinte, tours: null };
    await creerSortie(
      'ana',
      COURSE,
      'fichier',
      { ...le('2026-12-21'), refuserDoublon: true },
      undefined,
      undefined,
      details,
    );
    await expect(
      creerSortie(
        'ana',
        COURSE,
        'fichier',
        { ...le('2026-12-21'), refuserDoublon: true },
        undefined,
        undefined,
        details,
      ),
    ).rejects.toBeInstanceOf(ErreurMetier);
    await creerSortie('ana', COURSE, 'saisie', { ...le('2026-12-21'), refuserDoublon: false });
    const lab = await lireLabDe('ana', le('2026-12-25'));
    expect(lab.semaine.metres).toBe(10_000);
    expect(lab.seances).toHaveLength(1);
  });

  it('range dimanche et lundi selon le jour civil déjà gardé, y compris après un passage de fuseau', async () => {
    await creerSortie('ana', { ...COURSE, date: '2026-12-20', distanceM: 8000 }, 'saisie', le('2026-12-20'));
    await creerSortie(
      'ana',
      { ...COURSE, date: '2026-12-21', distanceM: 5000, dureeS: 1500 },
      'saisie',
      le('2026-12-21'),
    );
    const lundi = await lireLabDe('ana', le('2026-12-21'));
    expect(lundi.semaine.debut).toBe('2026-12-21');
    expect(lundi.semaine.metres).toBe(5000);
    expect(lundi.semaine.precedentMetres).toBe(0);
    const dimanche = await lireLabDe('ana', le('2026-12-27'));
    expect(dimanche.semaine.metres).toBe(5000);
    expect(dimanche.semaine.precedentMetres).toBe(8000);
  });

  it('refuse un autre compte, la fin du lien, et ne montre que l’avis publié', async () => {
    const brouillon = await proposerAvisLab('coach', 'ana', 'Tenir l’allure prévue.', '2026-12-22', le('2026-12-22'));
    expect((await lireLabDe('ana', le('2026-12-25'))).avisCoach).toBeNull();
    await expect(proposerAvisLab('tiers', 'ana', 'Non.', '2026-12-22', le('2026-12-22'))).rejects.toBeInstanceOf(
      ErreurMetier,
    );
    const publie = await publierAvisLab('coach', brouillon.id, le('2026-12-22'));
    expect(publie.statut).toBe('publie');
    expect(await publierAvisLab('coach', brouillon.id, le('2026-12-23'))).toMatchObject({ statut: 'publie' });
    expect((await lireLabDe('ana', le('2026-12-25'))).avisCoach).toEqual({
      texte: 'Tenir l’allure prévue.',
      date: '2026-12-22',
    });
    await stockage.transaction((d) =>
      d.affectations.modifier('aff-1', { statut: 'terminee', termineeLe: '2026-12-24T00:00:00.000Z' }),
    );
    await expect(proposerAvisLab('coach', 'ana', 'Trop tard.', '2026-12-24', le('2026-12-24'))).rejects.toBeInstanceOf(
      ErreurMetier,
    );
    expect(await selectionPourCoach('coach', 'ana', le('2026-12-25'))).toBeNull();
  });

  it('la révocation du rôle coach coupe la sélection et les avis, dès la lecture suivante', async () => {
    const id = await creerSortie('ana', COURSE, 'saisie', le('2026-12-21'));
    await definirSelectionLab('ana', [id], 'aff-1', le('2026-12-21'));
    expect(await selectionPourCoach('coach', 'ana', le('2026-12-22'))).toHaveLength(1);
    await retirerRoleCoach({ usagerId: 'tiers', estAdmin: true }, 'coach', le('2026-12-22'));
    expect(await selectionPourCoach('coach', 'ana', le('2026-12-22'))).toBeNull();
    await expect(
      proposerAvisLab('coach', 'ana', 'Après retrait.', '2026-12-22', le('2026-12-22')),
    ).rejects.toBeInstanceOf(ErreurMetier);
    const encore = await publierAvisLab('coach', 'avis-absent', le('2026-12-22')).catch((erreur: unknown) => erreur);
    expect(encore).toBeInstanceOf(ErreurMetier);
  });

  it('refuse une mesure datée dans le futur, pour qu’une correction reste possible', async () => {
    await expect(
      ajouterSeuilsLab('ana', { date: '2026-12-30', seuil1KmH: 12, seuil2KmH: 15 }, le('2026-12-21')),
    ).rejects.toBeInstanceOf(ErreurMetier);
  });

  it('le coach d’un suivi actif valide un test ; un autre compte et l’athlète sont refusés', async () => {
    const test = await enregistrerTestLab(
      'ana',
      {
        protocole: '10km',
        contexte: 'Piste fictive',
        date: '2026-12-14',
        distanceM: 10_000,
        dureeS: 2520,
        valideHumain: false,
      },
      le('2026-12-14'),
    );
    expect(test.valideHumain).toBe(false);
    expect(await testsPourCoach('coach', 'ana', le('2026-12-15'))).toEqual([
      expect.objectContaining({ id: test.id, valideHumain: false }),
    ]);
    await expect(validerTestLab('ana', 'ana', test.id, le('2026-12-15'))).rejects.toBeInstanceOf(ErreurMetier);
    await expect(validerTestLab('tiers', 'ana', test.id, le('2026-12-15'))).rejects.toBeInstanceOf(ErreurMetier);
    const valide = await validerTestLab('coach', 'ana', test.id, le('2026-12-15'));
    expect(valide.valideHumain).toBe(true);
    expect(await validerTestLab('coach', 'ana', test.id, le('2026-12-16'))).toMatchObject({ valideHumain: true });
    expect((await testsPourCoach('coach', 'ana', le('2026-12-16')))[0]?.valideHumain).toBe(true);
  });

  it('le coach d’un suivi actif lit la course visée ; un autre compte ne la voit pas', async () => {
    await enregistrerCourseLab(
      'ana',
      { date: '2026-12-28', distanceM: 10_000, objectifS: 3000, resultatS: null },
      le('2026-12-20'),
    );
    const course = await coursePourCoach('coach', 'ana', le('2026-12-21'));
    expect(course).toMatchObject({ usagerId: 'ana', distanceM: 10_000, objectifS: 3000 });
    expect(course?.passages).toMatchObject({ nature: 'estimation' });
    expect(await courseViseeDe('ana', le('2026-12-21'))).toEqual(course);
    expect(await courseViseeDe('coach', le('2026-12-21'))).toBeNull();
    expect(await coursePourCoach('tiers', 'ana', le('2026-12-21'))).toBeNull();
    expect(await coursePourCoach('ana', 'ana', le('2026-12-21'))).toBeNull();
  });

  it('partage seulement la sélection, et suit correction, export et suppression du compte', async () => {
    const id = await creerSortie('ana', COURSE, 'saisie', le('2026-12-21'));
    await definirSelectionLab('ana', [id], 'aff-1', le('2026-12-21'));
    expect(await selectionPourCoach('coach', 'ana', le('2026-12-22'))).toEqual([
      { id, date: '2026-12-21', metres: 10_000, dureeS: 2400 },
    ]);
    await enregistrerProfilLab('ana', { discipline: 'route', objectif: '10 km' }, le('2026-12-20'));
    await ajouterSeuilsLab('ana', { date: '2026-12-21', seuil1KmH: 12, seuil2KmH: 15 }, le('2026-12-21'));
    const mesure = (await mesuresLabDe('ana', le('2026-12-21'))).seuils[0]!;
    await corrigerSeuilsLab('ana', mesure.id, { date: '2026-12-21', seuil1KmH: 12.5, seuil2KmH: 15 }, le('2026-12-22'));
    await enregistrerCourseLab(
      'ana',
      { date: '2026-12-28', distanceM: 21_097.5, objectifS: 5400, resultatS: null },
      le('2026-12-20'),
    );
    await enregistrerTestLab(
      'ana',
      {
        protocole: '10km',
        contexte: 'Piste fictive',
        date: '2026-12-14',
        distanceM: 10_000,
        dureeS: 2520,
        valideHumain: true,
      },
      le('2026-12-14'),
    );
    const exporte = await exporterDonnees('ana', le('2026-12-25'));
    expect(exporte.performanceLab).toMatchObject({
      profil: { version: 1, objectif: '10 km' },
      course: { distanceM: 21_097.5 },
    });
    await supprimerMesureLab('ana', mesure.id, le('2026-12-23'));
    await supprimerCompte('ana', le('2026-12-26'));
    await expect(lireLabDe('ana', le('2026-12-26'))).rejects.toBeInstanceOf(ErreurMetier);
  });
}
