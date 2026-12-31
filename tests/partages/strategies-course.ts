/**
 * Stratégies de course gardées pour un objectif, sur chaque stockage : plusieurs scénarios, une seule propriétaire, gestes
 * répétés ou simultanés, ravitaillements, prévu et réalisé après la course, export et effacement. Données fictives.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ChampsObjectif } from '@/lib/domain/objectifs';
import { dateDuJour } from '@/lib/domain/validation';
import { ecrireProfil, lireStrategie, POINTS_PROFIL, type StrategieLue } from '@/lib/performance-lab/strategie';
import { STRATEGIES_MAX } from '@/lib/performance-lab/strategies-gardees';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, supprimerSortie } from '@/lib/serveur/journal';
import {
  ajouterObjectif,
  changerEtat,
  modifierObjectif,
  noterResultat,
  objectifDe,
  supprimerObjectif,
} from '@/lib/serveur/objectifs';
import { enregistrerCourseLab } from '@/lib/serveur/performance-lab';
import {
  garderStrategie,
  noterRavitaillements,
  renommerStrategie,
  strategieDe,
  strategiesDe,
  supprimerStrategie,
} from '@/lib/serveur/strategies-course';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B] = ['strategie-a', 'strategie-b'] as const;

/** 10 km en 50:00 sur route : 4 km et 20 m de montée, 2 km et 100 m, puis 4 km de plat. */
export function strategieDeTest(change: Record<string, string> = {}): StrategieLue {
  const lue = lireStrategie({
    ...{ distance: '10', temps: '50:00', terrain: 'route', fin1: '4', montee1: '20', fin2: '6', montee2: '100' },
    ...{ monteeArrivee: '0', ...change },
  });
  if ('erreurs' in lue) throw new Error('Saisie de test refusée.');
  return lue;
}

export function suiteStrategiesCourse(fabrique: FabriqueStockage): void {
  describe('stratégies de course gardées', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const maintenant = new Date('2027-03-01T22:00:00.000Z');
    const options = () => ({ stockage, maintenant });
    const champs = (change: Partial<ChampsObjectif> = {}): ChampsObjectif => ({
      ...{ nature: 'course', titre: '', date: '2027-03-01', fuseau: 'America/Montreal', distanceM: 10_000 },
      ...{ priorite: 'A', objectifS: 3000, terrain: null, note: '', ...change },
    });
    const course = (qui: string, change: Partial<ChampsObjectif> = {}) =>
      ajouterObjectif(qui, champs(change), options());
    const garder = (qui: string, objectifId: string, nom = 'Départ prudent', change: Record<string, string> = {}) =>
      garderStrategie(qui, { objectifId, nom, strategie: strategieDeTest(change) }, options());
    const fiche = (qui: string, id: string) => strategieDe(qui, id, options());
    const cible = async (qui: string, id: string) => ({ id, version: (await fiche(qui, id))?.strategie.version ?? '' });
    const liste = async (qui: string) =>
      (await strategiesDe(qui, options())).strategies.map((s) => [s.strategie.nom, s.strategie.tempsS, s.objectif.id]);

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(B));
    });
    afterEach(() => base.fermer());

    it('à minuit UTC, la course du jour montréalais reste disponible seulement dans son fuseau', async () => {
      // Frontière réellement rencontrée par les parcours CI du 30 décembre.
      const frontiere = { stockage, maintenant: new Date('2026-12-31T00:03:09.451Z') };
      const date = dateDuJour(frontiere.maintenant);
      expect(date).toBe('2026-12-30');
      const [utc, montreal] = await Promise.all([
        ajouterObjectif(A, champs({ date, fuseau: 'UTC' }), frontiere),
        ajouterObjectif(B, champs({ date, fuseau: 'America/Montreal' }), frontiere),
      ]);
      expect((await objectifDe(A, utc, frontiere))?.objectif.date).toBe(date);
      expect((await strategiesDe(A, frontiere)).courses).toEqual([]);
      expect((await strategiesDe(B, frontiere)).courses.map((o) => o.id)).toEqual([montreal]);
      const saisie = { nom: 'Départ prudent', strategie: strategieDeTest() };
      await expect(garderStrategie(A, { objectifId: utc, ...saisie }, frontiere)).rejects.toThrow(
        'Choisissez une course à venir',
      );
      const id = await garderStrategie(B, { objectifId: montreal, ...saisie }, frontiere);
      expect((await strategieDe(B, id, frontiere))?.objectif.id).toBe(montreal);
    });

    it('garde le profil d’un parcours lu dans un fichier, l’exporte, et ne l’invente jamais', async () => {
      const objectif = await course(A);
      const altitudes = Array.from({ length: POINTS_PROFIL }, (_, i) => 40 - (i % 50));
      const avecProfil = await garder(A, objectif, 'Relevé', { profil: ecrireProfil(10_000, altitudes) });
      const sansProfil = await garder(A, objectif, 'À la main');
      expect((await fiche(A, avecProfil))?.strategie.profil).toEqual(altitudes);
      expect((await fiche(A, sansProfil))?.strategie).not.toHaveProperty('profil');
      // Noter un ravitaillement ne perd pas le profil ; le même parcours sans profil est un autre envoi.
      await noterRavitaillements(A, await cible(A, avecProfil), [{ placeM: 5000, prevu: 'Eau', pris: '' }], options());
      expect((await fiche(A, avecProfil))?.strategie).toMatchObject({ profil: altitudes });
      expect(await garder(A, objectif, 'Relevé')).not.toBe(avecProfil);
      const { strategiesCourse } = JSON.parse(JSON.stringify(await exporterDonnees(A, options()))) as {
        strategiesCourse: { nom: string; profilAltitude: number[] | null }[];
      };
      expect(strategiesCourse.map(({ nom, profilAltitude }) => [nom, profilAltitude?.length ?? null])).toEqual([
        ['Relevé', POINTS_PROFIL],
        ['À la main', null],
        ['Relevé', null],
      ]);
    });

    it('garde plusieurs scénarios pour une course à venir, les renomme et les supprime', async () => {
      const objectif = await course(A);
      expect(await liste(A)).toEqual([]);
      const prudent = await garder(A, objectif, '  Départ prudent ');
      const egal = await garder(A, objectif, 'Tout égal', { temps: '49:00' });
      // Le même envoi reçu deux fois n'en garde qu'un.
      expect(await garder(A, objectif)).toBe(prudent);
      expect(await liste(A)).toEqual([
        ['Tout égal', 2940, objectif],
        ['Départ prudent', 3000, objectif],
      ]);
      const gardee = await fiche(A, prudent);
      expect(gardee?.strategie).toMatchObject({ nom: 'Départ prudent', ravitaillements: [], ...strategieDeTest() });
      expect(gardee?.objectif.id).toBe(objectif);
      expect(gardee?.autres.map(({ id }) => id)).toEqual([egal]);
      expect(gardee?.comparaison).toBe('avant');

      const avant = await cible(A, prudent);
      await renommerStrategie(A, avant, 'Départ calme', options());
      await renommerStrategie(A, avant, 'Départ calme', options());
      expect((await fiche(A, prudent))?.strategie.nom).toBe('Départ calme');
      await supprimerStrategie(A, prudent, options());
      expect(await liste(A)).toEqual([['Tout égal', 2940, objectif]]);
      await expect(supprimerStrategie(A, prudent, options())).rejects.toThrow('Cette stratégie est introuvable.');
      expect(await objectifDe(A, objectif, options())).not.toBeNull();
    });

    it('refuse une course passée ou abandonnée, un but, une autre distance, un nom absent et un scénario de trop', async () => {
      const abandonnee = await course(A, { date: '2027-05-02' });
      await changerEtat(A, abandonnee, 'abandonner', options());
      const refusees = [
        await course(A, { date: '2027-02-20' }),
        await course(A, { nature: 'personnel', titre: 'But fictif', distanceM: null, objectifS: null }),
        ...[abandonnee, 'inconnue', ''],
      ];
      for (const id of refusees) await expect(garder(A, id)).rejects.toThrow('Choisissez une course à venir');
      const semi = await course(A, { distanceM: 21_097.5, date: '2027-04-04' });
      await expect(garder(A, semi)).rejects.toThrow('La stratégie doit avoir la même distance que la course choisie.');
      const objectif = await course(A);
      for (const nom of ['', '   ', 'a'.repeat(81)]) {
        await expect(garder(A, objectif, nom)).rejects.toThrow('Donnez un nom de 80 caractères au plus.');
      }
      expect(await liste(A)).toEqual([]);

      const premier = await garder(A, objectif, 'Scénario 1');
      for (let n = 2; n <= STRATEGIES_MAX; n++) await garder(A, objectif, `Scénario ${n}`);
      await expect(garder(A, objectif, 'De trop')).rejects.toThrow('Vous gardez déjà 5 stratégies pour cette course.');
      expect(await garder(A, objectif, 'Scénario 1')).toBe(premier);
      expect(await liste(A)).toHaveLength(STRATEGIES_MAX);
    });

    it('un semi se garde quelle que soit l’écriture de sa distance ; changer de distance arrête la comparaison', async () => {
      const semi = await course(A, { distanceM: 21_097.5 });
      for (const distance of ['21,0975', '21.1']) await garder(A, semi, distance, { distance, temps: '1:45:00' });
      const { strategies } = await strategiesDe(A, options());
      expect(strategies.map(({ strategie }) => [strategie.nom, strategie.distanceM])).toEqual([
        ['21.1', 21_100],
        ['21,0975', 21_098],
      ]);
      const { id } = strategies[0]!.strategie;
      expect((await fiche(A, id))?.comparaison).toBe('avant');
      await modifierObjectif(A, semi, (await objectifDe(A, semi, options()))!.objectif.version, champs(), options());
      expect((await fiche(A, id))?.comparaison).toBe('autreDistance');
    });

    it('la course visée du laboratoire se choisit aussi, et entre alors dans les objectifs', async () => {
      const visee = { date: '2027-04-11', distanceM: 10_000, objectifS: 3000, resultatS: null };
      await enregistrerCourseLab(A, visee, options());
      const ecrits = () => stockage.lire((d) => d.objectifsCourse.compter({ usagerId: A }));
      const { courses } = await strategiesDe(A, options());
      expect([courses.map(({ date }) => date), await ecrits()]).toEqual([['2027-04-11'], 0]);
      await garder(A, courses[0]!.id);
      expect([await liste(A), await ecrits()]).toEqual([[['Départ prudent', 3000, courses[0]!.id]], 1]);
    });

    it('la stratégie d’une autre personne se comporte comme un identifiant inconnu', async () => {
      const objectif = await course(A);
      const id = await garder(A, objectif);
      const { version } = await cible(A, id);
      await expect(garder(B, objectif)).rejects.toThrow('Choisissez une course à venir');
      for (const inconnu of [id, 'inconnue']) {
        expect(await fiche(B, inconnu)).toBeNull();
        const essais = [
          () => renommerStrategie(B, { id: inconnu, version }, 'Prise', options()),
          () => noterRavitaillements(B, { id: inconnu, version }, [], options()),
          () => supprimerStrategie(B, inconnu, options()),
        ];
        for (const essai of essais) await expect(essai()).rejects.toThrow('Cette stratégie est introuvable.');
      }
      expect([await liste(B), await liste(A)]).toEqual([[], [['Départ prudent', 3000, objectif]]]);
    });

    it('une page périmée ne remplace rien ; de deux gestes simultanés, un seul passe', async () => {
      const objectif = await course(A);
      const deuxFois = await Promise.all([garder(A, objectif), garder(A, objectif)]);
      expect(new Set(deuxFois).size).toBe(1);
      const id = deuxFois[0];
      const vue = await cible(A, id);
      const eau = { placeM: 5000, prevu: 'Eau, 200 ml', pris: '' };
      await noterRavitaillements(A, vue, [eau], options());
      await noterRavitaillements(A, vue, [eau], options());
      await expect(noterRavitaillements(A, vue, [], options())).rejects.toThrow('Cette stratégie a changé');
      await expect(renommerStrategie(A, vue, 'Trop tard', options())).rejects.toThrow('Cette stratégie a changé');
      expect((await fiche(A, id))?.strategie).toMatchObject({ nom: 'Départ prudent', ravitaillements: [eau] });

      const maintenue = await cible(A, id);
      const essais = await Promise.allSettled(
        ['Nom un', 'Nom deux'].map((nom) => renommerStrategie(A, maintenue, nom, options())),
      );
      expect(essais.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
      expect((await fiche(A, id))?.strategie.ravitaillements).toEqual([eau]);
    });

    it('après la course, compare chaque tronçon à la sortie reliée ; sans elle, le total reste', async () => {
      const objectif = await course(A);
      const id = await garder(A, objectif);
      const sortie = await creerSortie(
        A,
        {
          ...{ date: '2027-03-01', type: 'course', sport: 'course', terrain: null, titre: 'Course fictive' },
          ...{ distanceM: 10_050, dureeS: 3060, deniveleM: null, rpe: null, notes: '', ressenti: '' },
        },
        'saisie',
        options(),
      );
      const secondes = Array.from({ length: 10 }, () => 305);
      await stockage.transaction((d) => d.sorties.definirPassages(sortie, { v: 1, secondes }));
      const { version } = (await objectifDe(A, objectif, options()))!.objectif;
      await noterResultat(A, objectif, version, { resultatS: 3055, sortieId: sortie }, options());

      const lue = (await fiche(A, id))?.comparaison;
      expect(lue).toMatchObject({ totalS: 3055, ecartS: 55, source: 'saisie', raison: null });
      // Le dernier tronçon va jusqu'à la fin de la sortie : 3 060 s, moins six kilomètres de 305 s.
      if (typeof lue !== 'object') throw new Error('Comparaison attendue.');
      expect(lue.troncons?.map(({ finM, realiseS }) => [finM, realiseS])).toEqual([
        [4000, 1220],
        [6000, 610],
        [10_000, 1230],
      ]);
      const prevu = lue.troncons?.[0]?.prevuS;
      expect([Math.round(prevu!.min), Math.round(prevu!.max)]).toEqual([1165, 1173]);

      await supprimerSortie(A, sortie, options());
      expect((await fiche(A, id))?.comparaison).toEqual({
        ...{ totalS: 3055, ecartS: 55, source: 'saisie', troncons: null, raison: 'sansSortie' },
      });
    });

    it('l’export les rend toutes ; supprimer l’objectif ou le compte les efface', async () => {
      const [deA, deB] = [await course(A), await course(B)];
      const id = await garder(A, deA, 'Stratégie-de-A');
      await garder(B, deB, 'Stratégie-de-B');
      const gel = { placeM: 0, prevu: 'Gel, 1', pris: 'Rien' };
      await noterRavitaillements(A, await cible(A, id), [gel], options());
      const exporte = await exporterDonnees(A, options());
      expect(exporte.strategiesCourse).toEqual([
        {
          ...{ id, objectifId: deA, nom: 'Stratégie-de-A', distanceM: 10_000, tempsS: 3000, terrain: 'route' },
          ...{ troncons: strategieDeTest().troncons, profilAltitude: null, ravitaillements: [gel] },
          ...{ creeLe: maintenant.toISOString(), modifieLe: maintenant.toISOString() },
        },
      ]);
      expect(JSON.stringify(exporte)).not.toContain('Stratégie-de-B');
      const restantes = () => stockage.lire((d) => d.strategiesCourse.liste());
      await supprimerObjectif(A, deA, options());
      expect((await restantes()).map(({ nom }) => nom)).toEqual(['Stratégie-de-B']);
      await supprimerCompte(B, options());
      expect(await restantes()).toEqual([]);
    });
  });
}
