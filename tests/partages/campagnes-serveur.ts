/**
 * Challenges collectifs de l'équipe, joués sur les deux stockages : inscription, contributions, corrections, semaines,
 * règlement versionné, publication, archivage et suppression d'un compte.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { REGLES_PAR_DEFAUT, SEUIL_PUBLIC, type SaisieCampagne } from '@/lib/domain/campagnes';
import type { SortieValidee } from '@/lib/domain/sorties';
import {
  archiverCampagne,
  campagneParAdresse,
  campagnePourEquipe,
  campagnesPourEquipe,
  catalogueCampagnes,
  cloreSemaine,
  creerCampagne,
  creerPilote,
  definirRegles,
  mesCampagnes,
  modifierCampagne,
  publierCampagne,
  quitterCampagne,
  reconcilierCampagne,
  rejoindreCampagne,
  supprimerBrouillon,
} from '@/lib/serveur/campagnes';
import { signalementsPourEquipe, signaler, traiterSignalement } from '@/lib/serveur/communaute';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import { cloreSemainesEchues } from '@/lib/serveur/contributions';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  creerSortie,
  definirPartage,
  definirSortieDistincte,
  modifierSortie,
  supprimerSortie,
  type OptionsCreationSortie,
} from '@/lib/serveur/journal';
import { contesterDecision, decisionsPourAuteur, repondreContestation } from '@/lib/serveur/moderation';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const PUBLIC: Vue = { usagerId: null, estAdmin: false };
const membre = (usagerId: string): Vue => ({ usagerId, estAdmin: false });
/** Jeudi de la deuxième semaine du challenge d'essai. */
const JEUDI = new Date('2026-12-10T15:00:00Z');

export const SAISIE: SaisieCampagne = {
  slug: 'essai-collectif',
  titreFr: 'Essai collectif',
  titreEn: 'Collective trial',
  accrocheFr: 'Accroche d’essai.',
  accrocheEn: 'Trial tagline.',
  descriptionFr: 'Description d’essai.',
  descriptionEn: 'Trial description.',
  debut: '2026-12-01',
  fin: '2026-12-31',
  fuseau: 'America/Montreal',
  objectifKm: '100',
};

const SORTIE: SortieValidee = {
  date: '2026-12-10',
  type: 'facile',
  sport: 'course',
  terrain: null,
  titre: 'Sortie d’essai',
  distanceM: 5000,
  dureeS: 1500,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: null,
};

export function suiteCampagnesServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const options = (maintenant = JEUDI) => ({ stockage, maintenant });

  async function refus(appel: Promise<unknown>): Promise<string> {
    const erreur = await appel.catch((e: unknown) => e);
    if (!(erreur instanceof ErreurMetier)) throw new Error('Un refus était attendu.', { cause: erreur });
    return erreur.cle ?? erreur.message;
  }

  async function publier(saisie: Partial<SaisieCampagne> = {}): Promise<string> {
    const id = await creerCampagne(EQUIPE, { ...SAISIE, ...saisie }, options());
    await publierCampagne(EQUIPE, id, options());
    return id;
  }

  const courir = (
    usagerId: string,
    champs: Partial<SortieValidee> = {},
    plus: Partial<OptionsCreationSortie> = {},
    origine: Parameters<typeof creerSortie>[2] = 'saisie',
  ) => creerSortie(usagerId, { ...SORTIE, ...champs }, origine, { ...options(), ...plus });

  const compteur = (campagneId: string) => stockage.lire((d) => d.campagneCompteurs.trouver({ campagneId }));
  const registre = (campagneId: string) => stockage.lire((d) => d.campagneContributions.liste({ campagneId }));

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      usagerDeTest('equipe'),
      ...['ana', 'bo', 'cam', 'dan', 'eli', 'flo'].map((id) => usagerDeTest(id)),
      { ...usagerDeTest('nouveau'), courrielVerifieLe: null },
    );
  });
  afterEach(() => base.fermer());

  describe('inscription', () => {
    it('une personne s’inscrit une fois, même avec deux envois en même temps, et voit son statut', async () => {
      const id = await publier();
      expect(await rejoindreCampagne('ana', id, 'fr', options())).toBe('inscrit');
      expect(await rejoindreCampagne('ana', id, 'fr', options())).toBe('deja');
      await Promise.all([1, 2, 3].map(() => rejoindreCampagne('bo', id, 'en', options())));
      expect(await stockage.lire((d) => d.campagneInscriptions.liste({ campagneId: id }))).toMatchObject([
        { usagerId: 'ana', statut: 'active', versionRegles: 1, langue: 'fr', inscritLe: JEUDI.toISOString() },
        { usagerId: 'bo', statut: 'active', versionRegles: 1, langue: 'en' },
      ]);
      expect((await compteur(id))?.participants).toBe(2);
      const page = await campagneParAdresse('essai-collectif', membre('ana'), options());
      expect(page?.moi).toMatchObject({ statut: 'active', metres: 0 });
      expect((await campagneParAdresse('essai-collectif', membre('cam'), options()))?.moi).toBeNull();
      expect((await campagneParAdresse('essai-collectif', PUBLIC, options()))?.moi).toBeNull();
      expect((await mesCampagnes('ana', options())).map((c) => c.slug)).toEqual(['essai-collectif']);
      expect(await mesCampagnes('cam', options())).toEqual([]);
    });

    it('refuse une adresse non confirmée, un brouillon, un challenge fini ou archivé', async () => {
      const brouillon = await creerCampagne(EQUIPE, { ...SAISIE, slug: 'brouillon' }, options());
      expect(await refus(rejoindreCampagne('ana', brouillon, 'fr', options()))).toBe('campaigns.notFound');
      const id = await publier();
      expect(await refus(rejoindreCampagne('nouveau', id, 'fr', options()))).toBe('account.errors.confirmAddressFirst');
      expect(await refus(rejoindreCampagne('ana', 'absente', 'fr', options()))).toBe('campaigns.notFound');
      const apres = options(new Date('2027-01-01T05:00:00Z'));
      expect(await refus(rejoindreCampagne('ana', id, 'fr', apres))).toBe('campaigns.over');
      // Le dernier jour, à 23 h 59 à Montréal, l'inscription reste ouverte.
      expect(await rejoindreCampagne('ana', id, 'fr', options(new Date('2027-01-01T04:59:00Z')))).toBe('inscrit');
      await archiverCampagne(EQUIPE, id, options());
      expect(await refus(rejoindreCampagne('bo', id, 'fr', options()))).toBe('campaigns.over');
    });

    it('un départ retire les kilomètres des semaines ouvertes ; un retour les retrouve sans double inscription', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      await courir('ana');
      expect(await compteur(id)).toMatchObject({ metres: 5000, activites: 1, participants: 1 });
      await quitterCampagne('ana', id, options());
      expect(await compteur(id)).toMatchObject({ metres: 0, activites: 0, participants: 0 });
      expect(await registre(id)).toEqual([]);
      expect((await campagneParAdresse('essai-collectif', membre('ana'), options()))?.moi?.statut).toBe('quittee');
      // Une sortie faite pendant l'absence compte au retour : la date de première inscription est gardée.
      await courir('ana', { date: '2026-12-11' }, options(new Date('2026-12-11T15:00:00Z')));
      expect(await rejoindreCampagne('ana', id, 'fr', options(new Date('2026-12-12T15:00:00Z')))).toBe('inscrit');
      expect(await compteur(id)).toMatchObject({ metres: 10_000, activites: 2, participants: 1 });
      const inscriptions = await stockage.lire((d) => d.campagneInscriptions.liste({ campagneId: id }));
      expect(inscriptions).toMatchObject([{ statut: 'active', inscritLe: JEUDI.toISOString(), quitteeLe: null }]);
    });
  });

  describe('contributions', () => {
    it('suit une sortie ajoutée, corrigée puis supprimée, sans total négatif', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      const sortieId = await courir('ana');
      expect(await registre(id)).toMatchObject([
        { sortieId, usagerId: 'ana', statut: 'comptee', raison: null, metres: 5000, revision: 1, versionRegles: 1 },
      ]);
      await modifierSortie('ana', sortieId, { ...SORTIE, distanceM: 7200, dureeS: 2400 }, options());
      expect(await registre(id)).toMatchObject([{ metres: 7200, revision: 2 }]);
      expect(await compteur(id)).toMatchObject({ metres: 7200, activites: 1 });
      // Un titre corrigé ne change ni les mètres ni la révision.
      await modifierSortie('ana', sortieId, { ...SORTIE, distanceM: 7200, dureeS: 2400, titre: 'Autre' }, options());
      expect(await registre(id)).toMatchObject([{ metres: 7200, revision: 2 }]);
      await modifierSortie('ana', sortieId, { ...SORTIE, distanceM: 999, dureeS: 400 }, options());
      expect(await registre(id)).toMatchObject([{ statut: 'exclue', raison: 'distance', metres: 0, revision: 3 }]);
      expect(await compteur(id)).toMatchObject({ metres: 0, activites: 0 });
      await supprimerSortie('ana', sortieId, options());
      expect(await registre(id)).toEqual([]);
      expect(await compteur(id)).toMatchObject({ metres: 0, activites: 0, participants: 1 });
    });

    it('écarte une sortie d’avant l’inscription, à vélo, sous un kilomètre ou hors des dates, et dit pourquoi', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      await courir('ana', { date: '2026-12-09' });
      await courir('ana', { sport: 'autre', distanceM: 20_000, dureeS: 2400 });
      await courir('ana', { distanceM: 999, dureeS: 400 });
      await courir('ana', { distanceM: 1000, dureeS: 401 });
      await courir('ana', { date: '2026-11-30' });
      expect((await registre(id)).map((c) => c.raison ?? c.metres)).toEqual([
        'avant-inscription',
        'sport',
        'distance',
        1000,
      ]);
      expect((await compteur(id))?.metres).toBe(1000);
      const page = await campagneParAdresse('essai-collectif', membre('ana'), options());
      expect(page?.moi?.sorties.map((s) => s.raison ?? s.metres)).toEqual([
        1000,
        'distance',
        'sport',
        'avant-inscription',
      ]);
    });

    it('compte au bon jour une sortie de 23 h 30 le dernier soir, et écarte celle d’après minuit', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      const soir = options(new Date('2027-01-01T06:00:00Z'));
      const depart = (debutLe: string) => ({ ...soir, depart: { debutLe, fuseau: 'America/Montreal' } });
      await courir('ana', { date: '2026-12-31', dureeS: 1200 }, depart('2027-01-01T04:30:00.000Z'), 'fichier');
      await courir('ana', { date: '2027-01-01', dureeS: 1200 }, depart('2027-01-01T05:10:00.000Z'), 'fichier');
      expect(await registre(id)).toMatchObject([{ statut: 'comptee', metres: 5000 }]);
      expect((await compteur(id))?.metres).toBe(5000);
    });

    it('ne compte qu’une fois la même sortie venue de deux sources, sauf si la personne dit qu’il y en a deux', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      const main = await courir('ana', { distanceM: 5030, dureeS: 1520 });
      const depart = { debutLe: '2026-12-10T12:00:00.000Z', fuseau: 'America/Montreal' };
      const fichier = await courir('ana', {}, { depart }, 'fichier');
      const lignes = await registre(id);
      expect(Object.fromEntries(lignes.map((c) => [c.sortieId, c.raison ?? c.metres]))).toEqual({
        [main]: 'doublon',
        [fichier]: 5000,
      });
      expect((await compteur(id))?.metres).toBe(5000);
      await definirSortieDistincte('ana', main, true, options());
      expect((await compteur(id))?.metres).toBe(10_030);
      await definirSortieDistincte('ana', main, false, options());
      // La sortie gardée disparaît : l'autre prend sa place.
      await supprimerSortie('ana', fichier, options());
      expect((await compteur(id))?.metres).toBe(5030);
    });

    it('garde un total juste après des envois simultanés', async () => {
      const id = await publier();
      const coureurs = ['ana', 'bo', 'cam', 'dan', 'eli'];
      await Promise.all(coureurs.map((u) => rejoindreCampagne(u, id, 'fr', options())));
      await Promise.all(
        coureurs.flatMap((u, i) =>
          [10, 11, 12].map((jour) => courir(u, { date: `2026-12-${jour}`, distanceM: 5000 + i })),
        ),
      );
      const attendu = 3 * (5000 * 5 + 10);
      expect(await compteur(id)).toMatchObject({ metres: attendu, activites: 15, participants: 5 });
      expect((await registre(id)).reduce((total, c) => total + c.metres, 0)).toBe(attendu);
    });

    it('deux sorties écrites au même instant entrent toutes deux dans le total', async () => {
      const id = await publier();
      for (const u of ['ana', 'bo']) await rejoindreCampagne(u, id, 'fr', options());
      const pause = (ms: number) => new Promise((suite) => setTimeout(suite, ms));
      // La transaction d'ana reste ouverte pendant que celle de bo calcule.
      const lent: Stockage = {
        type: stockage.type,
        lire: stockage.lire.bind(stockage),
        transaction: (action) =>
          stockage.transaction(async (d) => {
            const resultat = await action(d);
            await pause(200);
            return resultat;
          }),
        fermer: async () => {},
      };
      await Promise.all([courir('ana', {}, { stockage: lent }), pause(60).then(() => courir('bo'))]);
      expect(await compteur(id)).toMatchObject({ metres: 10_000, activites: 2 });
    });

    it('envois, clôture, départ et suppression de compte en même temps laissent un total exact', async () => {
      const id = await publier();
      const coureurs = ['ana', 'bo', 'cam', 'dan', 'eli'];
      for (const u of coureurs) {
        await rejoindreCampagne(u, id, 'fr', options());
        await courir(u);
      }
      const jeudi = options(new Date('2026-12-17T15:00:00Z'));
      await Promise.all([
        ...coureurs
          .slice(0, 4)
          .flatMap((u) => [14, 15, 16].map((jour) => courir(u, { date: `2026-12-${jour}` }, jeudi))),
        cloreSemainesEchues(jeudi),
        quitterCampagne('dan', id, jeudi),
        supprimerCompte('eli', { ...jeudi, journal: { info: () => {} } }),
      ]);
      // Semaine close avant ou après la suppression d'eli : 5 ou 4 sorties figées. Puis trois sorties pour ana, bo et cam.
      const [, close] = await stockage.lire((d) => d.campagnePeriodes.liste({ campagneId: id }));
      expect([15_000, 20_000, 25_000]).toContain(close?.metres);
      expect(await compteur(id)).toMatchObject({ metres: (close?.metres ?? 0) + 45_000, participants: 3 });
      expect(await reconcilierCampagne(EQUIPE, id, jeudi)).toMatchObject({ lignes: 0 });
    });

    it('une sortie masquée par la modération quitte le total, et y revient une fois rétablie', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      const sortieId = await courir('ana');
      await definirPartage('ana', sortieId, 'membres', true, options());
      await signaler(membre('bo'), { type: 'sortie', id: sortieId, sortieId }, 'spam', '', options());
      const signalementId = (await signalementsPourEquipe(EQUIPE, options()))[0]?.id ?? '';
      const motifs = { regle: 'spam', explication: 'Texte de test : lien commercial répété dans la sortie.' };
      await traiterSignalement(EQUIPE, signalementId, 'masquer', motifs, options());
      expect(await registre(id)).toMatchObject([{ statut: 'exclue', raison: 'masquee', metres: 0 }]);
      expect((await compteur(id))?.metres).toBe(0);
      const decisionId = (await decisionsPourAuteur('ana', 'fr', options()))[0]?.id ?? '';
      await contesterDecision('ana', decisionId, 'Texte de test : aucun lien dans cette sortie.', options());
      await repondreContestation(EQUIPE, decisionId, true, 'Texte de test : la sortie est rétablie.', options());
      expect((await compteur(id))?.metres).toBe(5000);
    });

    it('la réconciliation ne change rien à un total juste, et répare un total faussé', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      await courir('ana');
      expect(await reconcilierCampagne(EQUIPE, id, options())).toEqual({ lignes: 0, avant: 5000, apres: 5000 });
      await stockage.transaction(async (d) => {
        await d.campagneCompteurs.modifier({ campagneId: id }, { metres: 123_456 });
        await d.campagneContributions.supprimer({ campagneId: id });
      });
      expect(await reconcilierCampagne(EQUIPE, id, options())).toEqual({ lignes: 1, avant: 123_456, apres: 5000 });
    });
  });

  describe('semaines', () => {
    it('se closent après le délai de correction, et ne bougent plus ensuite', async () => {
      const id = await publier();
      for (const u of ['ana', 'bo']) await rejoindreCampagne(u, id, 'fr', options());
      const sortieId = await courir('ana');
      await courir('bo', { distanceM: 800, dureeS: 400 });
      // La semaine du 7 au 13 décembre se corrige jusqu'au 16 : elle ne se clôt que le 17.
      expect(await cloreSemainesEchues(options(new Date('2026-12-17T04:59:00Z')))).toBe(1);
      expect(await cloreSemainesEchues(options(new Date('2026-12-17T05:00:00Z')))).toBe(1);
      expect(await cloreSemainesEchues(options(new Date('2026-12-17T05:00:00Z')))).toBe(0);
      const semaines = await stockage.lire((d) => d.campagnePeriodes.liste({ campagneId: id }));
      expect(semaines.map((s) => [s.numero, s.debut, s.fin, s.etat])).toEqual([
        [1, '2026-12-01', '2026-12-06', 'close'],
        [2, '2026-12-07', '2026-12-13', 'close'],
        [3, '2026-12-14', '2026-12-20', 'ouverte'],
        [4, '2026-12-21', '2026-12-27', 'ouverte'],
        [5, '2026-12-28', '2026-12-31', 'ouverte'],
      ]);
      expect(semaines[1]).toMatchObject({ metres: 5000, activites: 1, participants: 1, admissibles: 1 });
      const deuxieme = semaines[1]?.id ?? '';
      expect(
        (await stockage.lire((d) => d.campagneAdmissibilites.liste({ periodeId: deuxieme }))).map((a) => [
          a.usagerId,
          a.admissible,
          a.raison,
        ]),
      ).toEqual([
        ['ana', true, null],
        ['bo', false, 'distance'],
      ]);

      // Plus rien ne change une semaine close : ni une correction, ni une sortie tardive, ni une suppression.
      const apres = options(new Date('2026-12-18T15:00:00Z'));
      await modifierSortie('ana', sortieId, { ...SORTIE, distanceM: 9000, dureeS: 2700 }, apres);
      await courir('ana', { date: '2026-12-11' }, apres);
      expect((await compteur(id))?.metres).toBe(5000);
      expect((await registre(id)).find((c) => c.sortieId === sortieId)).toMatchObject({ metres: 5000, revision: 1 });
      expect((await registre(id)).map((c) => c.raison)).toContain('semaine-close');
      // Déplacée dans une semaine ouverte, elle ne compte pas une seconde fois.
      await modifierSortie('ana', sortieId, { ...SORTIE, date: '2026-12-16' }, apres);
      expect((await compteur(id))?.metres).toBe(5000);
      await supprimerSortie('ana', sortieId, apres);
      expect((await registre(id)).some((c) => c.sortieId === sortieId)).toBe(false);
      expect(await compteur(id)).toMatchObject({ metres: 5000, activites: 1 });
      // La liste figée fait foi : la semaine reste validée pour ana, dont la sortie n'existe plus.
      const page = await campagneParAdresse('essai-collectif', membre('ana'), apres);
      expect(page?.moi?.semaines[1]).toMatchObject({ close: true, admissible: true, raison: null });
      // Un nouveau calcul ne récrit pas pourquoi une sortie avait été écartée.
      await courir('bo', { date: '2026-12-16' }, apres);
      expect((await registre(id)).filter((c) => c.usagerId === 'bo').map((c) => c.raison)).toEqual(['distance', null]);
      expect((await compteur(id))?.metres).toBe(10_000);
      await quitterCampagne('ana', id, apres);
      expect(await compteur(id)).toMatchObject({ metres: 10_000, participants: 1 });
    });

    it('l’équipe clôt une semaine après son délai de correction, jamais avant ni deux fois', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      await courir('ana');
      const semaines = await stockage.lire((d) => d.campagnePeriodes.liste({ campagneId: id }));
      const [, deuxieme, troisieme] = semaines.map((s) => s.id);
      // Le règlement promet trois jours pour corriger : l'équipe ne les retire pas.
      const mardi = options(new Date('2026-12-15T15:00:00Z'));
      expect(await refus(cloreSemaine(EQUIPE, troisieme ?? '', mardi))).toMatch(/se corrige encore/);
      expect(await refus(cloreSemaine(EQUIPE, deuxieme ?? '', mardi))).toMatch(/jusqu’au 16 décembre 2026/);
      const jeudi = options(new Date('2026-12-17T15:00:00Z'));
      await cloreSemaine(EQUIPE, deuxieme ?? '', jeudi);
      expect(await refus(cloreSemaine(EQUIPE, deuxieme ?? '', jeudi))).toMatch(/déjà close/);
      const audit = await stockage.lire((d) => d.audit.recents(10));
      expect(audit.map((e) => e.action)).toContain('campagne.clore');
    });

    it('la page dit à chacun sa semaine, et ses totaux publics sans personne', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      await courir('ana');
      const page = await campagneParAdresse('essai-collectif', membre('ana'), options());
      expect(page?.moi?.semaines.map((s) => [s.numero, s.admissible, s.raison])).toEqual([
        [1, false, 'aucune-sortie'],
        [2, true, null],
        [3, false, 'aucune-sortie'],
        [4, false, 'aucune-sortie'],
        [5, false, 'aucune-sortie'],
      ]);
      expect(page?.semaines.map((s) => s.phase)).toEqual(['finie', 'en-cours', 'a-venir', 'a-venir', 'a-venir']);
    });
  });

  describe('règlement versionné', () => {
    it('une nouvelle version s’applique aux sorties à partir de sa date, jamais à celles d’avant', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      await courir('ana', { distanceM: 3000, dureeS: 1000 });
      const plusLong = { ...REGLES_PAR_DEFAUT, distanceMinM: 4000 };
      const textes = { resumeFr: 'La distance minimale passe à 4 km.', resumeEn: 'The minimum distance becomes 4 km.' };
      expect(await refus(definirRegles(EQUIPE, id, plusLong, { effetLe: '2026-12-10', ...textes }, options()))).toMatch(
        /demain/,
      );
      expect(
        await refus(
          definirRegles(EQUIPE, id, plusLong, { effetLe: '2026-12-11', resumeFr: '', resumeEn: '' }, options()),
        ),
      ).toMatch(/ce qui change/);
      await definirRegles(EQUIPE, id, plusLong, { effetLe: '2026-12-12', ...textes }, options());
      const plusTard = options(new Date('2026-12-12T20:00:00Z'));
      await courir('ana', { date: '2026-12-11', distanceM: 3000, dureeS: 1000 }, plusTard);
      await courir('ana', { date: '2026-12-12', distanceM: 3000, dureeS: 1000 }, plusTard);
      expect((await registre(id)).map((c) => [c.versionRegles, c.raison])).toEqual([
        [1, null],
        [1, null],
        [2, 'distance'],
      ]);
      const page = await campagneParAdresse('essai-collectif', PUBLIC, plusTard);
      expect(page?.reglement.map((v) => [v.version, v.effetLe, v.enVigueur])).toEqual([
        [1, '2026-12-01', false],
        [2, '2026-12-12', true],
      ]);
      // La version lue à l'inscription reste connue.
      expect(page?.moi).toBeNull();
      expect((await stockage.lire((d) => d.campagneInscriptions.liste({ campagneId: id })))[0]?.versionRegles).toBe(1);
    });

    it('un brouillon change ses règles sans créer de version', async () => {
      const id = await creerCampagne(EQUIPE, SAISIE, options());
      const sentiers = { ...REGLES_PAR_DEFAUT, terrains: ['sentier' as const] };
      await definirRegles(EQUIPE, id, sentiers, { effetLe: '', resumeFr: '', resumeEn: '' }, options());
      const fiche = await campagnePourEquipe(EQUIPE, id, options());
      expect(fiche?.versions).toMatchObject([{ version: 1, effetLe: '2026-12-01', regles: sentiers }]);
      // Changer la date de début déplace l'effet de la première version.
      await modifierCampagne(EQUIPE, id, { ...SAISIE, debut: '2026-12-07' }, options());
      expect((await campagnePourEquipe(EQUIPE, id, options()))?.versions[0]?.effetLe).toBe('2026-12-07');
    });
  });

  describe('publication', () => {
    it('refuse un challenge incomplet, avec la liste de ce qui manque', async () => {
      const id = await creerCampagne(EQUIPE, { ...SAISIE, titreEn: '', descriptionFr: '' }, options());
      const message = await refus(publierCampagne(EQUIPE, id, options()));
      expect(message).toMatch(/titre anglais/);
      expect(message).toMatch(/description française/);
      expect(await campagneParAdresse('essai-collectif', PUBLIC, options())).toBeNull();
      // L'équipe voit son brouillon à l'adresse publique, avant de le publier.
      expect((await campagneParAdresse('essai-collectif', EQUIPE, options()))?.statut).toBe('brouillon');
      await modifierCampagne(EQUIPE, id, SAISIE, options());
      await publierCampagne(EQUIPE, id, options());
      expect((await campagneParAdresse('essai-collectif', PUBLIC, options()))?.statut).toBe('publiee');
      expect(await refus(publierCampagne(EQUIPE, id, options()))).toMatch(/déjà publié/);
    });

    it('après publication, les textes se corrigent, pas les dates ni l’adresse', async () => {
      const id = await publier();
      await modifierCampagne(EQUIPE, id, { ...SAISIE, titreFr: 'Titre corrigé', objectifKm: '200' }, options());
      expect(await campagneParAdresse('essai-collectif', PUBLIC, options())).toMatchObject({
        titreFr: 'Titre corrigé',
        objectifM: 200_000,
      });
      for (const champs of [
        { slug: 'autre' },
        { debut: '2026-12-02' },
        { fin: '2026-12-30' },
        { fuseau: 'Europe/Paris' },
      ]) {
        expect(await refus(modifierCampagne(EQUIPE, id, { ...SAISIE, ...champs }, options()))).toMatch(
          /ne changent plus/,
        );
      }
      expect(await refus(supprimerBrouillon(EQUIPE, id, options()))).toMatch(/publié/);
    });

    it('refuse une adresse déjà prise, et réserve chaque geste à l’équipe', async () => {
      const id = await publier();
      expect(await refus(creerCampagne(EQUIPE, SAISIE, options()))).toMatch(/adresse/);
      const intrus = membre('ana');
      const reglesTextes = { effetLe: '2026-12-12', resumeFr: 'x', resumeEn: 'x' };
      for (const geste of [
        () => creerCampagne(intrus, { ...SAISIE, slug: 'intrus' }, options()),
        () => creerPilote(intrus, options()),
        () => modifierCampagne(intrus, id, SAISIE, options()),
        () => definirRegles(intrus, id, REGLES_PAR_DEFAUT, reglesTextes, options()),
        () => publierCampagne(intrus, id, options()),
        () => archiverCampagne(intrus, id, options()),
        () => cloreSemaine(intrus, 'semaine', options()),
        () => reconcilierCampagne(intrus, id, options()),
        () => supprimerBrouillon(intrus, id, options()),
        () => campagnesPourEquipe(intrus, options()),
        () => campagnePourEquipe(intrus, id, options()),
      ]) {
        expect(await refus(geste())).toMatch(/réservé/);
      }
    });

    it('le pilote de Montréal part d’un brouillon complet : quatre semaines, du lundi au dimanche', async () => {
      const id = await creerPilote(EQUIPE, options());
      const fiche = await campagnePourEquipe(EQUIPE, id, options());
      expect(fiche).toMatchObject({
        statut: 'brouillon',
        objectifM: 2_000_000,
        fuseau: 'America/Montreal',
        manque: [],
      });
      expect(new Date(`${fiche?.debut}T00:00:00Z`).getUTCDay()).toBe(1);
      expect(new Date(`${fiche?.fin}T00:00:00Z`).getUTCDay()).toBe(0);
      // Un second pilote reçoit sa propre adresse.
      const second = await creerPilote(EQUIPE, options());
      expect((await campagnePourEquipe(EQUIPE, second, options()))?.slug).not.toBe(fiche?.slug);
      await supprimerBrouillon(EQUIPE, second, options());
      expect(await campagnePourEquipe(EQUIPE, second, options())).toBeNull();
    });

    it('l’archivage clôt les semaines restantes et garde la page', async () => {
      const id = await publier();
      await rejoindreCampagne('ana', id, 'fr', options());
      await courir('ana');
      await archiverCampagne(EQUIPE, id, options());
      const page = await campagneParAdresse('essai-collectif', membre('ana'), options());
      expect(page).toMatchObject({ statut: 'archivee' });
      expect(page?.semaines.every((s) => s.close)).toBe(true);
      await courir('ana', { date: '2026-12-11' });
      expect((await compteur(id))?.metres).toBe(5000);
      expect(await refus(archiverCampagne(EQUIPE, id, options()))).toMatch(/déjà archivé/);
      expect((await stockage.lire((d) => d.audit.recents(10))).map((e) => e.action)).toEqual([
        'campagne.archiver',
        'campagne.publier',
      ]);
    });
  });

  describe('ce que le public voit', () => {
    it('aucun total sous cinq participants, et jamais un nom', async () => {
      const id = await publier();
      const coureurs = ['ana', 'bo', 'cam', 'dan', 'eli'];
      expect(coureurs).toHaveLength(SEUIL_PUBLIC);
      for (const u of coureurs.slice(0, 4)) {
        await rejoindreCampagne(u, id, 'fr', options());
        await courir(u);
      }
      const avant = await campagneParAdresse('essai-collectif', PUBLIC, options());
      expect(avant?.total).toBeNull();
      expect((await catalogueCampagnes(options()))[0]?.total).toBeNull();
      await rejoindreCampagne('eli', id, 'fr', options());
      const page = await campagneParAdresse('essai-collectif', PUBLIC, options());
      expect(page?.total).toEqual({ metres: 20_000, activites: 4, participants: 5, calculeLe: JEUDI.toISOString() });
      expect(JSON.stringify(page)).not.toMatch(/test-|ana|usager/);
      expect(await catalogueCampagnes(options())).toMatchObject([{ slug: 'essai-collectif', phase: 'en-cours' }]);
    });

    it('le catalogue ne montre pas un brouillon, et range ce qui court d’abord', async () => {
      await creerCampagne(EQUIPE, { ...SAISIE, slug: 'cache' }, options());
      await publier({ slug: 'plus-tard', debut: '2027-02-01', fin: '2027-02-28' });
      await publier({ slug: 'maintenant' });
      expect((await catalogueCampagnes(options())).map((c) => [c.slug, c.phase])).toEqual([
        ['maintenant', 'en-cours'],
        ['plus-tard', 'a-venir'],
      ]);
    });
  });

  it('l’export d’un compte dit ses inscriptions, ses sorties jugées et ses semaines, sans personne d’autre', async () => {
    const id = await publier();
    for (const u of ['ana', 'bo']) await rejoindreCampagne(u, id, 'fr', options());
    const depart = { debutLe: '2026-12-10T12:00:00.000Z', fuseau: 'America/Montreal' };
    await courir('ana', { terrain: 'sentier' }, { depart }, 'fichier');
    await courir('ana', { distanceM: 700, dureeS: 300 });
    await courir('bo', { distanceM: 8888, dureeS: 3000 });
    await cloreSemainesEchues(options(new Date('2026-12-17T05:00:00Z')));
    const exporte = await exporterDonnees('ana', options());
    expect(exporte.challengesCollectifs).toEqual([
      {
        titre: 'Essai collectif',
        adresse: '/challenges/essai-collectif',
        debut: '2026-12-01',
        fin: '2026-12-31',
        inscritLe: JEUDI.toISOString(),
        statut: 'active',
        quitteeLe: null,
        versionDuReglementLu: 1,
        langueDuReglementLu: 'fr',
        sorties: [
          { date: '2026-12-10', distanceM: 5000, metresComptes: 5000, raison: null, calculeeLe: JEUDI.toISOString() },
          { date: '2026-12-10', distanceM: 700, metresComptes: 0, raison: 'distance', calculeeLe: JEUDI.toISOString() },
        ],
        semainesCloses: [
          { debut: '2026-12-01', fin: '2026-12-06', validee: false, raison: 'aucune-sortie' },
          { debut: '2026-12-07', fin: '2026-12-13', validee: true, raison: null },
        ],
      },
    ]);
    expect(exporte.sorties).toMatchObject([
      { sport: 'course', terrain: 'sentier', ...depart, distincte: false },
      { sport: 'course', terrain: null, debutLe: null, fuseau: null },
    ]);
    expect(JSON.stringify(exporte)).not.toMatch(/8888|test-bo/);
    expect((await exporterDonnees('cam', options())).challengesCollectifs).toEqual([]);
  });

  it('la suppression d’un compte retire ses lignes ; les semaines closes gardent leur somme, sans personne', async () => {
    const id = await publier();
    for (const u of ['ana', 'bo']) {
      await rejoindreCampagne(u, id, 'fr', options());
      await courir(u);
    }
    await cloreSemainesEchues(options(new Date('2026-12-17T05:00:00Z')));
    const plusTard = options(new Date('2026-12-18T15:00:00Z'));
    await courir('ana', { date: '2026-12-18', distanceM: 6000, dureeS: 1900 }, plusTard);
    expect((await compteur(id))?.metres).toBe(16_000);
    await supprimerCompte('ana', { ...plusTard, journal: { info: () => {} } });
    expect(await compteur(id)).toMatchObject({ metres: 10_000, activites: 2, participants: 1 });
    await stockage.lire(async (d) => {
      expect(await d.campagneInscriptions.liste({ usagerId: 'ana' })).toEqual([]);
      expect(await d.campagneContributions.liste({ usagerId: 'ana' })).toEqual([]);
      expect(await d.campagneAdmissibilites.liste({ usagerId: 'ana' })).toEqual([]);
    });
  });
}
