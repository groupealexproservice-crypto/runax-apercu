/**
 * Récap lu sur les deux stockages : ce qu'une correction y change, ce qui peut en paraître dans une image, et les
 * semaines validées dans un challenge collectif.
 */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import type { SortieValidee } from '@/lib/domain/sorties';
import { creerCampagne, publierCampagne, rejoindreCampagne } from '@/lib/serveur/campagnes';
import { cloreSemainesEchues } from '@/lib/serveur/contributions';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, modifierSortie, supprimerSortie } from '@/lib/serveur/journal';
import { lirePeriodes, lireRecap, lireRecapPropose } from '@/lib/serveur/recap';
import { SAISIE } from './campagnes-serveur';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const COURSE: SortieValidee = {
  date: '2026-12-02',
  type: 'facile',
  sport: 'course',
  terrain: null,
  titre: 'Sortie d’essai',
  distanceM: 5000,
  dureeS: 1800,
  deniveleM: null,
  notes: 'Note privée.',
  ressenti: '',
  rpe: 4,
};

export function suiteRecapServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (jour: string) => ({ stockage, maintenant: new Date(`${jour}T15:00:00Z`) });
  const courir = (
    usagerId: string,
    champs: Partial<SortieValidee> = {},
    origine: Parameters<typeof creerSortie>[2] = 'saisie',
  ) => {
    const sortie = { ...COURSE, ...champs };
    return creerSortie(usagerId, sortie, origine, le(sortie.date));
  };
  const totaux = async (usagerId: string, cle = '2026-12') => {
    const lu = await lireRecap(usagerId, cle, le('2026-12-20'));
    return [lu?.recap.totaux.sorties, lu?.recap.totaux.metres];
  };

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, ...['equipe', 'ana', 'bo'].map((id) => usagerDeTest(id)));
  });
  afterEach(() => base.fermer());

  it('ne lit que le journal de la personne, et suit chaque correction', async () => {
    const id = await courir('ana');
    await courir('ana', { date: '2026-12-08', distanceM: 7000 });
    await courir('bo', { distanceM: 21_000 });
    expect(await totaux('ana')).toEqual([2, 12_000]);
    await modifierSortie('ana', id, { ...COURSE, distanceM: 6000 }, le('2026-12-09'));
    expect(await totaux('ana')).toEqual([2, 13_000]);
    await supprimerSortie('ana', id, le('2026-12-10'));
    expect(await totaux('ana')).toEqual([1, 7000]);
    expect(await totaux('bo')).toEqual([1, 21_000]);
    expect(await totaux('equipe')).toEqual([0, 0]);
    // Il part au navigateur : ni titre, ni note, ni effort.
    const envoye = JSON.stringify(await lireRecap('ana', '2026-12', le('2026-12-20')));
    for (const prive of ['Note privée', 'Sortie d’essai', 'rpe']) expect(envoye).not.toContain(prive);
  });

  it('une adresse inconnue ou une période à venir n’a pas de récap', async () => {
    await courir('ana');
    for (const cle of ['2027-01', '2027', '2026-13', 'decembre', '']) {
      expect(await lireRecap('ana', cle, le('2026-12-20')), cle).toBeNull();
    }
    // Le jour de Montréal : à 2 h UTC, le 1er janvier n'y a pas commencé.
    const nuit = { stockage, maintenant: new Date('2027-01-01T02:00:00Z') };
    expect(await lireRecap('ana', '2027-01', nuit)).toBeNull();
    expect((await lireRecap('ana', '2026-12', nuit))?.recap.enCours).toBe(true);
  });

  it('une image ne reprend rien de Strava ; la même course, écrite à la main, y compte à sa place', async () => {
    await courir('ana', { distanceM: 5010 }, 'strava');
    await courir('ana');
    await courir('ana', { date: '2026-12-09', distanceM: 12_000, dureeS: 4500 }, 'strava');
    const lu = await lireRecap('ana', '2026-12', le('2026-12-20'));
    expect(lu?.recap.totaux).toMatchObject({ sorties: 2, metres: 17_010 });
    expect(lu?.partageable.totaux).toMatchObject({ sorties: 1, metres: 5000 });
    expect(lu?.horsImage).toBe(1);
    await courir('bo');
    expect((await lireRecap('bo', '2026-12', le('2026-12-20')))?.horsImage).toBe(0);
  });

  it('compte les semaines validées dans un challenge, une fois closes', async () => {
    const avant = le('2026-11-25');
    const campagneId = await creerCampagne(EQUIPE, SAISIE, avant);
    await publierCampagne(EQUIPE, campagneId, avant);
    await rejoindreCampagne('ana', campagneId, 'fr', le('2026-12-01'));
    await courir('ana');
    await courir('ana', { date: '2026-12-15' });
    const valides = async (cle: string, jour = '2026-12-28') => (await lireRecap('ana', cle, le(jour)))?.challenges;
    expect(await valides('2026-12')).toEqual([]);
    await cloreSemainesEchues(le('2026-12-28'));
    expect(await valides('2026-12')).toEqual([
      { slug: SAISIE.slug, titreFr: SAISIE.titreFr, titreEn: SAISIE.titreEn, semaines: 2 },
    ]);
    expect(await valides('2026')).toMatchObject([{ semaines: 2 }]);
    expect(await valides('2026-11')).toEqual([]);
    expect((await lireRecap('bo', '2026-12', le('2026-12-28')))?.challenges).toEqual([]);
  });

  it('liste les périodes qui ont une course, et propose celle du moment', async () => {
    expect(await lirePeriodes('ana', le('2026-12-20'))).toEqual([]);
    expect(await lireRecapPropose('ana', le('2026-12-20'))).toBeNull();
    await courir('ana', { date: '2026-11-12' });
    await courir('ana');
    const annees = await lirePeriodes('ana', le('2026-12-20'));
    expect(annees.map(({ periode, mois }) => [periode.cle, mois.map((m) => m.periode.cle)])).toEqual([
      ['2026', ['2026-12', '2026-11']],
    ]);
    expect(await lireRecapPropose('ana', le('2026-12-03'))).toMatchObject({
      periode: { cle: '2026-11' },
      metres: 5000,
    });
    expect(await lireRecapPropose('ana', le('2026-12-20'))).toMatchObject({ periode: { cle: '2026-12' }, sorties: 1 });
  });
}
