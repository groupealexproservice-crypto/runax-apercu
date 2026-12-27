/** Calendrier de l'athlète et profil lu par les moteurs, sur les deux stockages. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { Stockage } from '@/lib/serveur/depots';
import { calendrierDe } from '@/lib/serveur/calendrier';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import {
  enregistrerCourseLab,
  enregistrerPrevuLab,
  enregistrerProfilLab,
  lireMoteursDe,
} from '@/lib/serveur/performance-lab';
import { creerEvenement, rejoindreEvenement } from '@/lib/serveur/social';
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
}
