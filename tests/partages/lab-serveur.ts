/**
 * Performance Lab (phase 2) joué sur chaque stockage : mesures et leur histoire, accord propre, chiffrement, comparaisons,
 * rapports figés, profil, export et suppression.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { MesureValidee } from '@/lib/domain/mesures';
import type { SortieValidee } from '@/lib/domain/sorties';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { estJeton } from '@/lib/serveur/coffre';
import type { Stockage } from '@/lib/serveur/depots';
import type { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie, journalDe, modifierSortie, supprimerSortie } from '@/lib/serveur/journal';
import {
  ajouterMesure,
  comparaisonDe,
  comparaisonsDe,
  conditionsDe,
  corrigerMesure,
  creerRapport,
  effacerMesure,
  enregistrerConditions,
  garderComparaison,
  mesuresDe,
  periodesDe,
  profilPerformance,
  rapportDe,
  rapportsDe,
  retirerComparaison,
  retirerMesure,
  supprimerRapport,
} from '@/lib/serveur/lab';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const FC_MAX: MesureValidee = {
  indicateur: 'fc-max',
  nature: 'mesuree',
  source: 'capteur',
  valeur: 188,
  methode: 'Fin de côte',
  realisePar: '',
  note: 'Une note à moi.',
  mesureLe: '2026-12-10',
};
const COURSE: SortieValidee = {
  date: '2026-12-02',
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  titre: 'Sortie d’essai',
  distanceM: 10_000,
  dureeS: 3_300,
  deniveleM: 40,
  notes: '',
  ressenti: '',
  rpe: 4,
};

export function suiteLabServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (jour: string) => ({ stockage, maintenant: new Date(`${jour}T15:00:00Z`) });
  const AUJOURDHUI = () => le('2026-12-25');
  const refus = async (geste: Promise<unknown>) =>
    geste.then(
      () => 'accepté',
      (erreur: ErreurMetier) => erreur.cle ?? erreur.message,
    );
  const courir = (
    usagerId: string,
    champs: Partial<SortieValidee> = {},
    frequences: { fcMoyenne: number; fcMax: number } | undefined = undefined,
    origine: Parameters<typeof creerSortie>[2] = 'fichier',
  ) => {
    const sortie = { ...COURSE, ...champs };
    return creerSortie(usagerId, sortie, origine, le(sortie.date), frequences);
  };

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('ana'), usagerDeTest('bo'));
    await accorderConsentement('ana', 'performance-lab', 'fr', le('2026-12-01'));
  });
  afterEach(() => base.fermer());

  describe('mesures', () => {
    it('n’en garde aucune sans l’accord propre au Lab', async () => {
      expect(await refus(ajouterMesure('bo', FC_MAX, AUJOURDHUI()))).toBe('lab.save.consent');
      expect(await mesuresDe('bo', AUJOURDHUI())).toEqual([]);
    });

    it('rend la valeur écrite, que la base n’a que chiffrée', async () => {
      const id = await ajouterMesure('ana', FC_MAX, AUJOURDHUI());
      expect(await mesuresDe('ana', AUJOURDHUI())).toEqual([
        {
          ...FC_MAX,
          id,
          remplaceId: null,
          retireeLe: null,
          motifRetrait: null,
          creeLe: '2026-12-25T15:00:00.000Z',
        },
      ]);
      const [ligne] = await stockage.lire((d) => d.mesures.liste());
      expect(estJeton(ligne?.contenu ?? '')).toBe(true);
      expect(JSON.stringify(ligne)).not.toMatch(/188|Fin de côte|Une note/);
    });

    it('un double envoi n’en ajoute qu’une ; une autre valeur du même jour demande de corriger', async () => {
      const id = await ajouterMesure('ana', FC_MAX, AUJOURDHUI());
      expect(await ajouterMesure('ana', FC_MAX, AUJOURDHUI())).toBe(id);
      expect(await refus(ajouterMesure('ana', { ...FC_MAX, valeur: 190 }, AUJOURDHUI()))).toBe('lab.save.duplicate');
      await ajouterMesure('ana', { ...FC_MAX, valeur: 190, source: 'saisie', nature: 'declaree' }, AUJOURDHUI());
      expect(await mesuresDe('ana', AUJOURDHUI())).toHaveLength(2);
    });

    it('garde l’ancienne valeur d’une mesure corrigée, avec sa raison', async () => {
      const fausse = await ajouterMesure('ana', { ...FC_MAX, valeur: 218 }, le('2026-12-11'));
      const juste = await corrigerMesure('ana', fausse, FC_MAX, AUJOURDHUI());
      const mesures = await mesuresDe('ana', AUJOURDHUI());
      expect(mesures.map(({ id, valeur, remplaceId, motifRetrait }) => [id, valeur, remplaceId, motifRetrait])).toEqual(
        [
          [juste, 188, fausse, null],
          [fausse, 218, null, 'corrigee'],
        ],
      );
      expect(await refus(corrigerMesure('ana', fausse, FC_MAX, AUJOURDHUI()))).toBe('lab.save.notFound');
      const autre = { ...FC_MAX, indicateur: 'fc-repos' as const, valeur: 48 };
      expect(await refus(corrigerMesure('ana', juste, autre, AUJOURDHUI()))).toBe('lab.save.notFound');
    });

    it('retire une mesure fausse sans l’effacer, puis l’efface si la personne le demande', async () => {
      const id = await ajouterMesure('ana', FC_MAX, AUJOURDHUI());
      await retirerMesure('ana', id, AUJOURDHUI());
      expect((await mesuresDe('ana', AUJOURDHUI()))[0]).toMatchObject({ motifRetrait: 'erreur' });
      expect((await profilPerformance('ana', AUJOURDHUI())).etats).toEqual([]);
      await effacerMesure('ana', id, AUJOURDHUI());
      expect(await mesuresDe('ana', AUJOURDHUI())).toEqual([]);
    });

    it('un accord donné pour un texte d’avant ne suffit plus pour écrire ; ce qui était gardé se lit et se retire', async () => {
      const id = await ajouterMesure('ana', FC_MAX, AUJOURDHUI());
      await stockage.transaction(async (d) => {
        await d.consentements.supprimerDe('ana');
        await d.consentements.inserer({
          id: 'accord-ancien',
          usagerId: 'ana',
          type: 'performance-lab',
          version: '2026-01-01',
          langue: 'fr',
          accordeLe: '2026-01-02T10:00:00.000Z',
          retireLe: null,
        });
      });
      const autre = { ...FC_MAX, valeur: 190, mesureLe: '2026-12-21' };
      expect(await refus(corrigerMesure('ana', id, autre, AUJOURDHUI()))).toBe('lab.save.consent');
      expect(await refus(ajouterMesure('ana', autre, AUJOURDHUI()))).toBe('lab.save.consent');
      await retirerMesure('ana', id, AUJOURDHUI());
      expect(await mesuresDe('ana', AUJOURDHUI())).toMatchObject([{ id, valeur: 188, motifRetrait: 'erreur' }]);
    });

    it('ne garde pas une correction qui ne change rien', async () => {
      const id = await ajouterMesure('ana', FC_MAX, AUJOURDHUI());
      expect(await corrigerMesure('ana', id, FC_MAX, AUJOURDHUI())).toBe(id);
      expect(await mesuresDe('ana', AUJOURDHUI())).toMatchObject([{ id, retireeLe: null }]);
    });

    it('ne touche ni ne montre la mesure d’une autre personne', async () => {
      await accorderConsentement('bo', 'performance-lab', 'fr', AUJOURDHUI());
      const id = await ajouterMesure('ana', FC_MAX, AUJOURDHUI());
      expect(await mesuresDe('bo', AUJOURDHUI())).toEqual([]);
      for (const geste of [
        () => corrigerMesure('bo', id, FC_MAX, AUJOURDHUI()),
        () => retirerMesure('bo', id, AUJOURDHUI()),
        () => effacerMesure('bo', id, AUJOURDHUI()),
      ]) {
        expect(await refus(geste())).toBe('lab.save.notFound');
      }
      expect((await mesuresDe('ana', AUJOURDHUI()))[0]?.retireeLe).toBeNull();
    });

    it('s’arrête à la limite du nombre de mesures', async () => {
      const jour = (rang: number) => new Date(Date.UTC(2024, 0, 1 + rang)).toISOString().slice(0, 10);
      const [modele] = await (async () => {
        await ajouterMesure('ana', { ...FC_MAX, mesureLe: jour(0) }, AUJOURDHUI());
        return stockage.lire((d) => d.mesures.liste());
      })();
      if (!modele) throw new Error('Aucune mesure.');
      await stockage.transaction(async (d) => {
        for (let rang = 1; rang < 500; rang += 1) {
          await d.mesures.inserer({ ...modele, id: `m-${rang}`, mesureLe: jour(rang) });
        }
      });
      expect(await refus(ajouterMesure('ana', FC_MAX, AUJOURDHUI()))).toBe('lab.save.tooMany');
    });
  });

  describe('retrait de l’accord', () => {
    it('efface les mesures et les rapports qui en reprennent, garde les autres', async () => {
      const id = await courir('ana');
      const periode = { titre: '', note: '', debut: '2026-11-30', semaines: 1 };
      const sans = await creerRapport('ana', periode, AUJOURDHUI());
      await ajouterMesure('ana', { ...FC_MAX, mesureLe: '2026-12-01' }, AUJOURDHUI());
      const avec = await creerRapport('ana', { ...periode, titre: 'Avec mesure' }, AUJOURDHUI());
      await enregistrerConditions('ana', id, { temperatureC: 12, vent: null }, AUJOURDHUI());
      expect((await rapportsDe('ana', AUJOURDHUI())).map((r) => r.id)).toEqual([avec, sans]);
      await retirerConsentement('ana', 'performance-lab', AUJOURDHUI());
      expect(await stockage.lire((d) => d.mesures.compter())).toBe(0);
      expect((await rapportsDe('ana', AUJOURDHUI())).map((r) => r.id)).toEqual([sans]);
      expect(await conditionsDe('ana', id, AUJOURDHUI())).toEqual({ temperatureC: 12, vent: null });
    });

    it('la fréquence cardiaque des sorties ne sert aux comparaisons qu’avec cet accord', async () => {
      await accorderConsentement('ana', 'sante', 'fr', le('2026-12-01'));
      const a = await courir('ana', {}, { fcMoyenne: 150, fcMax: 170 });
      const b = await courir('ana', { date: '2026-12-16' }, { fcMoyenne: 140, fcMax: 165 });
      expect((await comparaisonDe('ana', a, b, AUJOURDHUI()))?.ecarts.fc).toBe(-10);
      await retirerConsentement('ana', 'performance-lab', AUJOURDHUI());
      expect((await comparaisonDe('ana', a, b, AUJOURDHUI()))?.ecarts.fc).toBeNull();
    });
  });

  describe('conditions et comparaisons', () => {
    it('garde la météo d’une sortie, la change, et l’oublie quand elle est vide', async () => {
      const id = await courir('ana');
      expect(await conditionsDe('ana', id, AUJOURDHUI())).toEqual({ temperatureC: null, vent: null });
      await enregistrerConditions('ana', id, { temperatureC: -12, vent: 'fort' }, AUJOURDHUI());
      await enregistrerConditions('ana', id, { temperatureC: -8, vent: 'fort' }, AUJOURDHUI());
      expect(await conditionsDe('ana', id, AUJOURDHUI())).toEqual({ temperatureC: -8, vent: 'fort' });
      expect(await refus(enregistrerConditions('bo', id, { temperatureC: 1, vent: null }, AUJOURDHUI()))).toBe(
        'run.save.notFound',
      );
      expect(await conditionsDe('bo', id, AUJOURDHUI())).toBeNull();
      await enregistrerConditions('ana', id, { temperatureC: null, vent: null }, AUJOURDHUI());
      expect(await stockage.lire((d) => d.conditionsSorties.compter())).toBe(0);
    });

    it('compare deux de ses sorties avec leur météo, jamais celle d’une autre personne', async () => {
      const [a, b, autre] = [await courir('ana'), await courir('ana', { date: '2026-12-16' }), await courir('bo')];
      await enregistrerConditions('ana', a, { temperatureC: 20, vent: null }, AUJOURDHUI());
      await enregistrerConditions('ana', b, { temperatureC: 5, vent: null }, AUJOURDHUI());
      expect(await comparaisonDe('ana', b, a, AUJOURDHUI())).toMatchObject({
        avant: { id: a, titre: COURSE.titre },
        apres: { id: b },
        niveau: 'non-comparables',
        refus: ['temperature'],
      });
      expect(await comparaisonDe('ana', a, autre, AUJOURDHUI())).toBeNull();
      expect(await comparaisonDe('ana', a, 'absente', AUJOURDHUI())).toBeNull();
    });

    it('dit d’où viennent les chiffres d’une sortie, et le redit quand la personne les corrige', async () => {
      const [fichier, main] = [await courir('ana'), await courir('ana', { date: '2026-12-16' }, undefined, 'saisie')];
      const natures = async () =>
        new Map((await journalDe('ana', AUJOURDHUI())).map(({ id, natureChiffres }) => [id, natureChiffres]));
      expect((await natures()).get(fichier)).toBe('mesuree');
      expect((await natures()).get(main)).toBe('declaree');
      // Un titre ou un terrain changé ne touche pas à ce que la montre a lu ; un temps réécrit, si.
      await modifierSortie('ana', fichier, { ...COURSE, titre: 'Le tour du parc', terrain: 'piste' }, AUJOURDHUI());
      expect((await natures()).get(fichier)).toBe('mesuree');
      await modifierSortie('ana', fichier, { ...COURSE, dureeS: 3_000 }, AUJOURDHUI());
      expect((await natures()).get(fichier)).toBe('declaree');
      const rapport = await rapportDe(
        'ana',
        await creerRapport('ana', { titre: '', note: '', debut: '2026-11-30', semaines: 3 }, AUJOURDHUI()),
        AUJOURDHUI(),
      );
      expect(rapport?.contenu.temps).toEqual([
        { distance: '10km', dureeS: 3_000, date: '2026-12-02', nature: 'declaree' },
      ]);
    });

    it('ne se sert pas des sorties venues de Strava', async () => {
      const [a, b] = [await courir('ana'), await courir('ana', { date: '2026-12-16' }, undefined, 'strava')];
      expect(await comparaisonDe('ana', a, b, AUJOURDHUI())).toBeNull();
      expect(await refus(garderComparaison('ana', a, b, '', AUJOURDHUI()))).toBe('lab.save.runNotFound');
      expect((await profilPerformance('ana', AUJOURDHUI())).blocs.apres.courses).toBe(1);
    });

    it('garde une paire une seule fois, change sa note, et la perd avec une de ses sorties', async () => {
      const [a, b] = [await courir('ana'), await courir('ana', { date: '2026-12-16' })];
      const id = await garderComparaison('ana', a, b, 'Même boucle.', AUJOURDHUI());
      expect(await garderComparaison('ana', b, a, 'Même boucle, plus frais.', AUJOURDHUI())).toBe(id);
      expect(await comparaisonsDe('ana', AUJOURDHUI())).toMatchObject([
        { id, note: 'Même boucle, plus frais.', comparaison: { avant: { id: a }, apres: { id: b } } },
      ]);
      expect(JSON.stringify(await stockage.lire((d) => d.comparaisons.liste()))).not.toContain('boucle');
      expect(await comparaisonsDe('bo', AUJOURDHUI())).toEqual([]);
      expect(await refus(garderComparaison('bo', a, b, '', AUJOURDHUI()))).toBe('lab.save.runNotFound');
      expect(await refus(garderComparaison('ana', a, a, '', AUJOURDHUI()))).toBe('lab.save.sameRun');
      expect(await refus(retirerComparaison('bo', id, AUJOURDHUI()))).toBe('lab.save.notFound');
      await supprimerSortie('ana', a, AUJOURDHUI());
      expect(await comparaisonsDe('ana', AUJOURDHUI())).toEqual([]);
    });

    it('retire une comparaison gardée', async () => {
      const [a, b] = [await courir('ana'), await courir('ana', { date: '2026-12-16' })];
      const id = await garderComparaison('ana', a, b, '', AUJOURDHUI());
      await retirerComparaison('ana', id, AUJOURDHUI());
      expect(await comparaisonsDe('ana', AUJOURDHUI())).toEqual([]);
    });
  });

  describe('rapports', () => {
    const DEMANDE = { titre: 'Bloc de décembre', note: 'Reprise', debut: '2026-11-30', semaines: 3 };

    it('fige l’état du jour : une sortie supprimée ensuite n’y change rien', async () => {
      const id = await courir('ana');
      const rapportId = await creerRapport('ana', DEMANDE, AUJOURDHUI());
      await supprimerSortie('ana', id, AUJOURDHUI());
      const rapport = await rapportDe('ana', rapportId, AUJOURDHUI());
      expect(rapport).toMatchObject({
        id: rapportId,
        debut: '2026-11-30',
        fin: '2026-12-20',
        contenu: { titre: 'Bloc de décembre', note: 'Reprise', blocs: { apres: { courses: 1, distanceM: 10_000 } } },
      });
      expect((await profilPerformance('ana', AUJOURDHUI())).blocs.apres.courses).toBe(0);
    });

    it('n’est lisible que par sa personne, qui peut le supprimer', async () => {
      const id = await creerRapport('ana', DEMANDE, AUJOURDHUI());
      expect(await rapportDe('bo', id, AUJOURDHUI())).toBeNull();
      expect(await rapportsDe('bo', AUJOURDHUI())).toEqual([]);
      expect(await refus(supprimerRapport('bo', id, AUJOURDHUI()))).toBe('lab.save.notFound');
      expect(JSON.stringify(await stockage.lire((d) => d.rapports.liste()))).not.toContain('Bloc de décembre');
      await supprimerRapport('ana', id, AUJOURDHUI());
      expect(await rapportDe('ana', id, AUJOURDHUI())).toBeNull();
    });

    it('ne reprend une mesure que si l’accord est encore en cours', async () => {
      await ajouterMesure('ana', { ...FC_MAX, mesureLe: '2026-12-01' }, AUJOURDHUI());
      const id = await creerRapport('ana', DEMANDE, AUJOURDHUI());
      expect((await rapportDe('ana', id, AUJOURDHUI()))?.contenu.mesures).toMatchObject([{ valeur: 188 }]);
      expect(await stockage.lire((d) => d.rapports.trouver({ id }))).toMatchObject({ sante: true });
    });
  });

  it('le profil réunit volumes, temps, estimations, mesures et données à vérifier', async () => {
    await courir('ana', { date: '2026-12-13', type: 'course', distanceM: 10_020, dureeS: 2_700, rpe: 9 });
    await courir('ana', { date: '2026-12-20', dureeS: 1_200 });
    await ajouterMesure('ana', FC_MAX, AUJOURDHUI());
    await ajouterMesure(
      'ana',
      { ...FC_MAX, indicateur: 'fc-seuil-2', valeur: 190, source: 'laboratoire' },
      AUJOURDHUI(),
    );
    const profil = await profilPerformance('ana', AUJOURDHUI());
    expect(profil).toMatchObject({
      accord: true,
      blocs: { apres: { debut: '2026-11-23', courses: 2 } },
      estimation: { performance: { dureeS: 2_700 } },
      ecarts: [{ code: 'seuil-au-dessus-du-max' }],
      examen: { aVerifier: [{ code: 'allure-impossible', date: '2026-12-20' }], suffisant: false },
    });
    expect(profil.etats.map(({ indicateur }) => indicateur)).toEqual(['fc-max', 'fc-seuil-2']);
    expect(profil.temps.find(({ id }) => id === '10km')?.sortie?.dureeS).toBe(2_700);
    // Une allure impossible ne devient ni un record, ni une estimation.
    expect(await profilPerformance('bo', AUJOURDHUI())).toMatchObject({ accord: false, etats: [], estimation: null });
  });

  it('deux périodes se comparent sur les seules sorties de la personne, sans Strava ni doublon, et disent leurs réserves', async () => {
    await courir('ana', { date: '2026-11-25', distanceM: 8_000, dureeS: 2_640 });
    const course = await courir('ana', { date: '2026-12-16' });
    await courir('ana', { date: '2026-12-17', distanceM: 30_000 }, undefined, 'strava');
    await courir('bo', { date: '2026-12-16', distanceM: 20_000 });
    const choix = { debutA: '2026-11-23', debutB: '2026-12-14', semaines: 1 };
    expect(await periodesDe('ana', choix, AUJOURDHUI())).toMatchObject({
      avant: { debut: '2026-11-23', fin: '2026-11-29', distanceM: 8_000, courses: 1 },
      apres: { debut: '2026-12-14', fin: '2026-12-20', distanceM: 10_000, courses: 1 },
      reserves: [],
    });
    // Une période en cours, ou vide, se dit : elle ne passe pas pour une baisse.
    const enCours = await periodesDe('ana', { ...choix, debutA: '2026-12-07', debutB: '2026-12-21' }, AUJOURDHUI());
    expect(enCours.reserves).toEqual(expect.arrayContaining(['bloc-en-cours', 'bloc-vide']));
    await supprimerSortie('ana', course, AUJOURDHUI());
    expect((await periodesDe('ana', choix, AUJOURDHUI())).apres.distanceM).toBe(0);
  });

  it('l’export rend tout en clair à la personne ; la suppression du compte efface tout', async () => {
    const [a, b] = [await courir('ana'), await courir('ana', { date: '2026-12-16' })];
    await ajouterMesure('ana', FC_MAX, AUJOURDHUI());
    await enregistrerConditions('ana', a, { temperatureC: 12, vent: 'nul' }, AUJOURDHUI());
    await garderComparaison('ana', a, b, 'Même boucle.', AUJOURDHUI());
    await creerRapport('ana', { titre: 'Mon bloc', note: '', debut: '2026-12-07', semaines: 1 }, AUJOURDHUI());
    const { performanceLab } = await exporterDonnees('ana', AUJOURDHUI());
    expect(performanceLab).toMatchObject({
      mesures: [{ indicateur: 'fc-max', valeur: 188, note: 'Une note à moi.', nature: 'mesuree' }],
      conditionsDesSorties: [{ date: '2026-12-02', temperatureC: 12, vent: 'nul' }],
      comparaisons: [{ dates: ['2026-12-02', '2026-12-16'], note: 'Même boucle.' }],
      rapports: [{ contenu: { titre: 'Mon bloc' } }],
    });
    expect(JSON.stringify(performanceLab)).not.toContain('c1.');
    await supprimerCompte('ana', AUJOURDHUI());
    for (const table of ['mesures', 'conditionsSorties', 'comparaisons', 'rapports'] as const) {
      expect(await stockage.lire((d) => d[table].compter()), table).toBe(0);
    }
  });
}
