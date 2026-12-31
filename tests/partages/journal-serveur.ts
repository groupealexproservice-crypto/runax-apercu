/**
 * Journal lu sur les deux stockages : la même sortie venue de deux sources, ce qu'un coach en voit, et les totaux qui en
 * découlent (synthèse de l'effort, classement entre membres).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { metresCourus } from '@/lib/domain/comptage';
import type { SortieValidee } from '@/lib/domain/sorties';
import {
  creerSortie,
  definirPartage,
  definirSortieDistincte,
  journalDe,
  coursesDuJourPourCoach,
  journalPourCoach,
  sortiePourLecteur,
  type OptionsCreationSortie,
} from '@/lib/serveur/journal';
import { posteDe } from '@/lib/serveur/pilotage';
import { classementChallenge, creerChallenge, rejoindreChallenge } from '@/lib/serveur/social';
import type { Stockage } from '@/lib/serveur/depots';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const JEUDI = new Date('2026-12-10T15:00:00Z');
const DEPART = { debutLe: '2026-12-10T12:00:00.000Z', fuseau: 'America/Montreal' };

const SORTIE: SortieValidee = {
  date: '2026-12-10',
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  titre: 'Sortie d’essai',
  distanceM: 5000,
  dureeS: 1500,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 6,
};

export function suiteJournalServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const options = () => ({ stockage, maintenant: JEUDI });
  const courir = (
    usagerId: string,
    champs: Partial<SortieValidee> = {},
    origine: Parameters<typeof creerSortie>[2] = 'saisie',
    plus: Partial<OptionsCreationSortie> = {},
  ) => creerSortie(usagerId, { ...SORTIE, ...champs }, origine, { ...options(), ...plus });

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('ana'), usagerDeTest('bo'), usagerDeTest('coach'));
  });
  afterEach(() => base.fermer());

  /** Suivi accepté : « coach » lit le journal d'« ana ». */
  const suivre = () =>
    stockage.transaction((d) =>
      d.affectations.inserer({
        id: 'suivi',
        athleteId: 'ana',
        coachId: 'coach',
        statut: 'active',
        proposeeLe: JEUDI.toISOString(),
        proposeeParId: 'coach',
        repondueLe: JEUDI.toISOString(),
        termineeLe: null,
      }),
    );

  it('l’heure de départ, qui dit des habitudes, n’est lue que par la personne', async () => {
    await suivre();
    const id = await courir('ana', {}, 'fichier', { depart: DEPART });
    await definirPartage('ana', id, 'membres', true, options());
    const heure = { debutLe: DEPART.debutLe, fuseau: DEPART.fuseau };
    const lire = async (lecteur: string, estAdmin = false) =>
      (await sortiePourLecteur({ id: lecteur, estAdmin }, id, options()))?.sortie;
    expect(await lire('ana')).toMatchObject(heure);
    expect((await journalDe('ana', options()))[0]).toMatchObject(heure);
    const sans = { date: '2026-12-10', distanceM: 5000, debutLe: null, fuseau: null };
    expect(await lire('coach')).toMatchObject(sans);
    expect(await lire('bo', true)).toMatchObject(sans);
    expect((await journalPourCoach('coach', 'ana', options()))?.[0]).toMatchObject(sans);
  });

  it('le coach d’un suivi actif lit les courses du jour ; Strava, un doublon et un autre compte restent dehors', async () => {
    await suivre();
    await courir('ana', { titre: 'Course du jour', notes: 'Note privée', ressenti: 'facile' });
    await courir('ana', { titre: 'Sortie Strava', date: '2026-12-10' }, 'strava', { depart: DEPART });
    await courir('ana', { titre: 'Marche du jour', sport: 'autre', distanceM: 3000, dureeS: 1800 });
    await courir('ana', { titre: 'Course d’hier', date: '2026-12-09' });
    await courir('ana', { titre: 'Même course, fichier' }, 'fichier', { depart: DEPART });
    const vues = await coursesDuJourPourCoach('coach', 'ana', options());
    expect(vues).toHaveLength(1);
    expect(vues[0]).toMatchObject({ date: '2026-12-10', distanceM: 5000, dureeS: 1500 });
    expect(['Course du jour', 'Même course, fichier']).toContain(vues[0]?.titre);
    expect(JSON.stringify(vues)).not.toMatch(/Note privée|facile|strava/i);
    expect(await coursesDuJourPourCoach('bo', 'ana', options())).toEqual([]);
    expect(await coursesDuJourPourCoach('ana', 'ana', options())).toEqual([]);
  });

  describe('journal : la même sortie venue de deux sources', () => {
    it('chaque sortie dit laquelle elle répète, et les totaux la comptent une fois', async () => {
      const main = await courir('ana', { distanceM: 5030, dureeS: 1520 });
      const montre = await courir('ana', {}, 'fichier', { depart: DEPART });
      const velo = await courir('ana', { sport: 'autre', distanceM: 40_000, dureeS: 5400 });
      const doublons = async () =>
        Object.fromEntries((await journalDe('ana', options())).map((s) => [s.id, s.doublonDe]));
      expect(await doublons()).toEqual({ [main]: montre, [montre]: null, [velo]: null });
      expect(metresCourus(await journalDe('ana', options()))).toBe(5000);

      await definirSortieDistincte('ana', main, true, options());
      expect(await doublons()).toEqual({ [main]: null, [montre]: null, [velo]: null });
      expect(metresCourus(await journalDe('ana', options()))).toBe(10_030);
    });

    it('un fichier est refusé s’il répète à coup sûr une sortie, jamais pour une simple ressemblance', async () => {
      const empreinteFichier = 'a'.repeat(64);
      const importer = (depart = DEPART, empreinte = empreinteFichier) =>
        creerSortie('ana', SORTIE, 'fichier', { ...options(), refuserDoublon: true, depart }, undefined, undefined, {
          cadenceMoyenne: null,
          empreinteFichier: empreinte,
          tours: null,
        });
      const refus = (essai: Promise<string>) => expect(essai).rejects.toMatchObject({ cle: 'run.import.duplicate' });

      // Écrite à la main, sans heure : peut-être la même. Le fichier entre, et les totaux n'en comptent qu'une.
      const main = await courir('ana', { distanceM: 5030, dureeS: 1520 });
      const montre = await importer();
      expect((await journalDe('ana', options())).find((s) => s.id === main)?.doublonDe).toBe(montre);

      await refus(importer());
      // La même course, enregistrée par un autre appareil au même moment.
      await refus(importer({ ...DEPART, debutLe: '2026-12-10T12:00:40.000Z' }, 'b'.repeat(64)));
      // La même boucle le soir du même jour : une autre course.
      await importer({ ...DEPART, debutLe: '2026-12-10T22:00:00.000Z' }, 'c'.repeat(64));
      expect(metresCourus(await journalDe('ana', options()))).toBe(10_000);
    });

    it('la synthèse de l’effort ne lit la séance qu’une fois', async () => {
      await courir('ana', { distanceM: 5030, dureeS: 1520 });
      await courir('ana', {}, 'fichier', { depart: DEPART });
      expect((await posteDe('ana', options())).synthese).toMatchObject({ seancesRpe: 1, suffisant: false });
      await courir('ana', { sport: 'autre', distanceM: 20_000, dureeS: 3600, rpe: 4 });
      // Une activité à vélo fatigue aussi : elle compte dans la charge.
      expect((await posteDe('ana', options())).synthese).toMatchObject({ seancesRpe: 2, charge: 150 + 240 });
    });

    it('le coach lit la sortie qu’il a le droit de voir, même si une autre source la répète', async () => {
      await suivre();
      // Une sortie venue de Strava ne se montre pas à un coach : elle ne doit pas effacer celle que la personne a écrite.
      await courir('ana', {}, 'strava', { depart: DEPART });
      const main = await courir('ana', { distanceM: 5030, dureeS: 1520 });
      const vu = await journalPourCoach('coach', 'ana', options());
      expect(vu?.map((s) => [s.id, s.doublonDe])).toEqual([[main, null]]);
    });
  });

  it('classement entre membres : ni vélo, ni sortie comptée deux fois', async () => {
    const saisie = { titre: 'Défi de test', description: '', debut: '2026-12-01', fin: '2026-12-31', clubId: '' };
    const defi = await creerChallenge('ana', saisie, options());
    await rejoindreChallenge('bo', defi, options());
    const partager = async (usagerId: string, sortie: Promise<string>) =>
      definirPartage(usagerId, await sortie, 'membres', true, options());
    await partager('ana', courir('ana', { sport: 'autre', distanceM: 90_000, dureeS: 9000 }));
    await partager('ana', courir('ana', { date: '2026-12-08', distanceM: 4000 }));
    await partager('bo', courir('bo', { distanceM: 5030, dureeS: 1520 }));
    await partager('bo', courir('bo', {}, 'fichier', { depart: DEPART }));
    expect(await classementChallenge(defi, 'ana', options())).toEqual([
      { usagerId: 'bo', pseudo: 'test-bo', distanceM: 5000, sorties: 1 },
      { usagerId: 'ana', pseudo: 'test-ana', distanceM: 4000, sorties: 1 },
    ]);
  });
}
