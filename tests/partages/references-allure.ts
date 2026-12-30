/**
 * Allure de référence (lib/serveur/references-allure.ts, migration 0041), jouée sur chaque stockage : le journal propose, la
 * personne adopte, l'historique y ramène, et un coach répond à une référence plus rapide.
 */
import { afterEach, beforeEach, expect, it } from 'vitest';
import { terminerMonCoaching } from '@/lib/serveur/coaching';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import type { ErreurMetier } from '@/lib/serveur/erreurs';
import type { SortieStockee } from '@/lib/serveur/modele';
import { deciderAlerte } from '@/lib/serveur/pilotage';
import {
  adopterReference,
  deciderReference,
  effacerReferences,
  referenceDe,
  referencePourCoach,
} from '@/lib/serveur/references-allure';
import { insererUsagers, SAISIE_MAIN, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const INSTANT = '2026-01-12T15:00:00.000Z';

/** Une course de « a », privée comme au premier jour. */
const sortie = (
  id: string,
  date: string,
  distanceM: number,
  dureeS: number,
  champs: Partial<SortieStockee> = {},
): SortieStockee => ({
  ...{ id, auteurId: 'a', date, type: 'course', ...SAISIE_MAIN, titre: `Sortie ${id}`, distanceM, dureeS },
  ...{ deniveleM: null, notes: '', ressenti: '', rpe: null, fcMoyenne: null, fcMax: null, origine: 'saisie' },
  ...{ partage: 'prive', partageLe: null, bravos: [], commentaires: [], masquee: false },
  ...{ creeLe: INSTANT, modifieLe: INSTANT },
  ...champs,
});
/** Une course de 5 km, une sortie longue, puis la plus récente : dix kilomètres faciles. */
const COURSE_5 = sortie('course5', '2026-01-03', 5000, 1200);
const LONGUE = sortie('longue', '2026-01-08', 15_000, 5400);
const FACILE = sortie('facile', '2026-01-11', 10_000, 3600);
const DIX = sortie('dix', '2026-01-12', 10_000, 2460);

export function suiteReferencesAllure(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;

  const le = () => ({ stockage, maintenant: new Date(INSTANT) });
  const courir = (...sorties: SortieStockee[]) =>
    stockage.transaction(async (d) => {
      for (const s of sorties) await d.sorties.inserer(s);
    });
  const suivre = (id: string, coachId: string) =>
    stockage.transaction((d) =>
      d.affectations.inserer({
        ...{ id, coachId, athleteId: 'a', statut: 'active', proposeeParId: 'equipe', termineeLe: null },
        ...{ proposeeLe: '2026-01-05T15:00:00.000Z', repondueLe: '2026-01-05T15:00:00.000Z' },
      }),
    );
  const alerter = (id: string, affectationId: string | null) =>
    stockage.transaction((d) =>
      d.alertesSuivi.inserer({
        ...{
          id,
          athleteId: 'a',
          code: 'rpe-eleve',
          statut: 'a_valider_coach',
          fenetreFin: '2026-01-12',
          detail: 'Fictif.',
        },
        ...{ detecteeLe: `2026-01-12T15:00:00.000Z`, decideeLe: null, affectationId },
      }),
    );

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, ...['a', 'b', 'coach', 'autre'].map((id) => usagerDeTest(id)));
    await stockage.transaction(async (d) => {
      for (const usagerId of ['coach', 'autre'])
        await d.coachs.inserer({ usagerId, accordeLe: '2026-01-01T15:00:00.000Z', accordeParId: 'equipe' });
    });
    await courir(COURSE_5, LONGUE, FACILE);
  });
  afterEach(() => base.fermer());

  const lire = () => referenceDe('a', le());
  const adopter = async (source: string) => adopterReference('a', { source, vu: (await lire()).vu }, le());
  /** Reprend la version portant ce numéro. */
  const reprendre = async (numero: number) => {
    const ligne = (await lire()).historique.find(({ version }) => version === numero);
    return adopter(`version:${ligne?.id}`);
  };
  const chezLeCoach = (coachId = 'coach', suivi = 'suivi') => referencePourCoach(coachId, suivi, le());
  const repondre = async (accepter: boolean) =>
    deciderReference('coach', 'suivi', { referenceId: (await chezLeCoach())?.id ?? '', accepter }, le());
  const versions = async () => (await lire()).historique.map(({ version, statut }) => `${version} ${statut}`);
  const refus = async (geste: Promise<unknown>, cle: string) => {
    const erreur = await geste.then(
      () => null,
      (e: unknown) => e as ErreurMetier,
    );
    expect(erreur?.cle, erreur?.message).toBe(cle);
  };
  /** Un geste passe, l'autre est refusé : jamais deux effets. */
  const unSeulPasse = async (gestes: Promise<unknown>[], cle: string) => {
    const issues = await Promise.allSettled(gestes);
    expect(issues.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    const rejete = issues.find((issue) => issue.status === 'rejected');
    expect((rejete?.reason as ErreurMetier).cle).toBe(cle);
  };

  it('le journal propose, et rien ne change sans la personne', async () => {
    const avant = await lire();
    expect(avant).toMatchObject({ enVigueur: null, attente: null, plusRapide: null, coach: false, historique: [] });
    expect(avant.choix.map(({ sortieId }) => sortieId)).toEqual(['course5', 'longue', 'facile']);
    expect(await adopter('sortie:course5')).toBe('en-vigueur');
    const { enVigueur } = await lire();
    expect(enVigueur).toMatchObject({
      ...{ version: 1, origine: 'journal', sortieId: 'course5', distanceM: 5000, dureeS: 1200, date: '2026-01-03' },
      ...{ demandeeLe: INSTANT, decideeLe: INSTANT },
    });
    // Une sortie facile plus récente ne remplace plus la référence.
    await courir(sortie('recente', '2026-01-12', 10_000, 3700));
    expect(await lire()).toMatchObject({ enVigueur, plusRapide: null });
    // Une meilleure performance est proposée, jamais appliquée.
    await courir(DIX);
    expect(await lire()).toMatchObject({
      enVigueur,
      plusRapide: { sortieId: 'dix', dureeS: 2460, date: '2026-01-12' },
    });
    expect(await versions()).toEqual(['1 en-vigueur']);
  });

  it('Strava, un autre sport, moins de 1 km et la sortie d’autrui ne servent jamais', async () => {
    await courir(
      sortie('strava', '2026-01-12', 10_000, 2000, { origine: 'strava' }),
      // Le même effort, venu aussi de Strava : l'autre enregistrement reste au choix.
      sortie('copie', '2026-01-03', 5000, 1200, { origine: 'strava' }),
      sortie('velo', '2026-01-12', 10_000, 1500, { sport: 'autre' }),
      sortie('courte', '2026-01-12', 900, 150),
      sortie('autrui', '2026-01-12', 10_000, 2100, { auteurId: 'b', partage: 'membres', partageLe: INSTANT }),
    );
    expect((await lire()).choix.map(({ sortieId }) => sortieId)).toEqual(['course5', 'longue', 'facile']);
    for (const id of ['strava', 'copie', 'velo', 'courte', 'autrui', 'inconnue']) {
      await refus(adopter(`sortie:${id}`), 'plan.reference.notFound');
    }
    await refus(adopter('version:inconnue'), 'plan.reference.notFound');
    expect(await versions()).toEqual([]);
  });

  it('l’historique ramène à la performance exacte d’une version d’avant, sans rien effacer', async () => {
    await adopter('sortie:course5');
    // Plus lente : sans coach comme avec, elle ne demande l'accord de personne.
    expect(await adopter('sortie:facile')).toBe('en-vigueur');
    expect(await versions()).toEqual(['2 en-vigueur', '1 remplacee']);
    expect(await reprendre(1)).toBe('en-vigueur');
    expect((await lire()).enVigueur).toMatchObject({
      ...{ version: 3, origine: 'retour', sortieId: 'course5', distanceM: 5000, dureeS: 1200, date: '2026-01-03' },
    });
    expect(await versions()).toEqual(['3 en-vigueur', '2 remplacee', '1 remplacee']);
    await refus(adopter('sortie:course5'), 'plan.reference.same');
    await refus(reprendre(1), 'plan.reference.same');
  });

  it('une page périmée est refusée, et deux gestes simultanés n’ont jamais deux effets', async () => {
    const { vu } = await lire();
    const choisir = (id: string) => adopterReference('a', { source: `sortie:${id}`, vu }, le());
    await unSeulPasse([choisir('course5'), choisir('facile')], 'plan.reference.changed');
    await refus(choisir('longue'), 'plan.reference.changed');
    expect(await versions()).toEqual(['1 en-vigueur']);
  });

  it('pendant un suivi, une référence plus rapide attend le coach ; une plus lente s’applique', async () => {
    await suivre('suivi', 'coach');
    // La première ne remplace rien : la personne la choisit seule.
    expect(await adopter('sortie:facile')).toBe('en-vigueur');
    expect(await adopter('sortie:course5')).toBe('a-valider');
    const { enVigueur, attente, coach } = await lire();
    expect([coach, enVigueur?.sortieId, attente?.sortieId, attente?.suiviTermine]).toEqual([
      ...[true, 'facile', 'course5', false],
    ]);
    // Le coach lit deux performances, sans titre ni identifiant de sortie.
    expect(await chezLeCoach()).toEqual({
      id: attente!.id,
      demandee: { distanceM: 5000, dureeS: 1200, date: '2026-01-03' },
      enVigueur: { distanceM: 10_000, dureeS: 3600, date: '2026-01-11' },
    });
    // Personne d'autre ne la lit ni n'y répond.
    expect(await chezLeCoach('autre')).toBeNull();
    expect(await chezLeCoach('a')).toBeNull();
    const reponse = { referenceId: attente!.id, accepter: true };
    await refus(deciderReference('autre', 'suivi', reponse, le()), 'coaching.program.notActive');
    await refus(deciderReference('a', 'suivi', reponse, le()), 'coaching.notCoach');
    await unSeulPasse(
      [repondre(true), deciderReference('coach', 'suivi', { ...reponse, accepter: false }, le())],
      'plan.reference.gone',
    );
    expect(await chezLeCoach()).toBeNull();
    expect((await lire()).attente).toBeNull();
  });

  it('accepter applique la demande, refuser garde celle en vigueur, et un nouveau choix remplace la demande', async () => {
    await suivre('suivi', 'coach');
    await adopter('sortie:facile');
    await adopter('sortie:course5');
    await repondre(true);
    expect(await versions()).toEqual(['2 en-vigueur', '1 remplacee']);
    await courir(DIX);
    await adopter('sortie:dix');
    await repondre(false);
    expect(await versions()).toEqual(['3 refusee', '2 en-vigueur', '1 remplacee']);
    // Une page du coach ouverte avant le nouveau choix ne décide plus.
    await adopter('sortie:dix');
    const ancienne = (await chezLeCoach())!.id;
    await adopter('sortie:longue');
    await refus(
      deciderReference('coach', 'suivi', { referenceId: ancienne, accepter: true }, le()),
      'plan.reference.gone',
    );
    expect(await versions()).toEqual(['5 en-vigueur', '4 remplacee', '3 refusee', '2 remplacee', '1 remplacee']);
    // Revenir à une version plus rapide attend aussi le coach.
    expect(await reprendre(2)).toBe('a-valider');
    expect((await lire()).enVigueur?.sortieId).toBe('longue');
  });

  it('une alerte de suivi ouverte fait attendre l’accord, jamais le refus', async () => {
    await suivre('suivi', 'coach');
    await adopter('sortie:facile');
    await adopter('sortie:course5');
    await alerter('ouverte', 'suivi');
    await refus(repondre(true), 'plan.reference.alert');
    expect((await lire()).enVigueur?.sortieId).toBe('facile');
    await deciderAlerte('coach', 'ouverte', 'validee', '', le());
    await repondre(true);
    expect((await lire()).enVigueur?.sortieId).toBe('course5');
    await courir(DIX);
    await adopter('sortie:dix');
    await alerter('autre', 'suivi');
    await repondre(false);
    expect((await lire()).enVigueur?.sortieId).toBe('course5');
  });

  it('un suivi terminé ne décide plus rien : la personne reprend la main, un nouveau coach ne lit pas la demande', async () => {
    await suivre('suivi', 'coach');
    await adopter('sortie:facile');
    await adopter('sortie:course5');
    const { id } = (await chezLeCoach())!;
    await terminerMonCoaching('a', 'suivi', le());
    expect(await chezLeCoach()).toBeNull();
    await refus(
      deciderReference('coach', 'suivi', { referenceId: id, accepter: true }, le()),
      'coaching.program.notActive',
    );
    expect((await lire()).attente).toMatchObject({ id, suiviTermine: true });
    await suivre('suivant', 'autre');
    expect(await chezLeCoach('autre', 'suivant')).toBeNull();
    await refus(deciderReference('autre', 'suivant', { referenceId: id, accepter: true }, le()), 'plan.reference.gone');
    await terminerMonCoaching('a', 'suivant', le());
    expect(await adopter('sortie:course5')).toBe('en-vigueur');
    expect(await versions()).toEqual(['3 en-vigueur', '2 remplacee', '1 remplacee']);
  });

  it('une sortie effacée ne change aucune allure ; l’export dit chaque version, l’effacement les retire toutes', async () => {
    await suivre('suivi', 'coach');
    await adopter('sortie:facile');
    await adopter('sortie:course5');
    await stockage.transaction((d) => d.sorties.supprimer('facile'));
    expect((await lire()).enVigueur).toMatchObject({ sortieId: null, distanceM: 10_000, dureeS: 3600 });
    const exporter = async () => (await exporterDonnees('a', le())) as { referencesAllure: object[] };
    expect((await exporter()).referencesAllure).toEqual([
      {
        ...{ version: 1, statut: 'en-vigueur', origine: 'journal', distanceM: 10_000, dureeS: 3600 },
        ...{ realiseeLe: '2026-01-11', sortieId: null, affectationId: null, creeLe: INSTANT, decideeLe: INSTANT },
      },
      {
        ...{ version: 2, statut: 'a-valider', origine: 'journal', distanceM: 5000, dureeS: 1200 },
        ...{ realiseeLe: '2026-01-03', sortieId: 'course5', affectationId: 'suivi', creeLe: INSTANT, decideeLe: null },
      },
    ]);
    await effacerReferences('a', le());
    expect(await lire()).toMatchObject({ enVigueur: null, attente: null, historique: [] });
    expect(await chezLeCoach()).toBeNull();
    expect((await exporter()).referencesAllure).toEqual([]);
  });

  it('un compte supprimé emporte ses références ; sans son coach, la personne garde les siennes', async () => {
    const journal = { info: () => undefined };
    await suivre('suivi', 'coach');
    await adopter('sortie:facile');
    await adopter('sortie:course5');
    await supprimerCompte('coach', { ...le(), journal });
    expect(await lire()).toMatchObject({
      coach: false,
      enVigueur: { sortieId: 'facile' },
      attente: { suiviTermine: true },
    });
    expect((await stockage.lire((d) => d.referencesAllure.liste({ usagerId: 'a' }))).map((r) => r.coachId)).toEqual([
      ...[null, null],
    ]);
    await supprimerCompte('a', { ...le(), journal });
    expect(await stockage.lire((d) => d.referencesAllure.compter({}))).toBe(0);
  });
}
