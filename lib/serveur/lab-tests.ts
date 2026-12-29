/**
 * Tests du Performance Lab (docs/performance-lab.md) : ceux prévus, ceux faits, et les mesures qu'on en tire. Chaque
 * fonction ne touche que ce qui appartient à la personne désignée par l'appelant.
 *
 * - Un protocole du site n'est proposé qu'une fois approuvé ; un effort maximal demande un coach et aucune alerte.
 * - Garder un résultat demande l'accord « performance-lab ». Tout le contenu d'un test est chiffré.
 * - Les mesures tirées d'un test le suivent : corrigées avec lui, effacées avec lui.
 */
import { randomUUID } from 'node:crypto';
import { alerteEnAttente } from '@/lib/domain/pilotage';
import {
  approbationEnVigueur,
  blocageDe,
  CODES_PROTOCOLE,
  PROTOCOLES,
  type Approbation,
  type Blocage,
  type CodeProtocole,
  type SituationTest,
} from '@/lib/domain/protocoles';
import { lireContenuTest, valeursTirees, type ContenuTest, type TestFait } from '@/lib/domain/tests-sportifs';
import { dateDuJour } from '@/lib/domain/validation';
import { chiffrer, dechiffrer } from './coffre';
import { coachDe } from './coaching';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { accordDuLab, introuvable, verrouillerCompte, versLigneDeMesure, versMesure } from './lab';
import type { TestSportifStocke } from './modele-decrit';
import { approbationsLues } from './protocoles';

export const TESTS_MAX = 200;

/** Test tel qu'il se lit : sans contenu tant qu'il est prévu. */
export interface TestLu extends Omit<TestFait, 'contenu'> {
  statut: TestSportifStocke['statut'];
  contenu: ContenuTest | null;
  creeLe: string;
  modifieLe: string;
}

const contexte = (id: string) => `testsSportifs:${id}`;

export function versTest({ usagerId: _, contenu, ...ligne }: TestSportifStocke): TestLu {
  return { ...ligne, contenu: contenu === null ? null : lireContenuTest(dechiffrer(contenu, contexte(ligne.id))) };
}

/** Le même test, une fois fait ; null s'il n'est que prévu. */
export function testFait({ contenu, ...test }: TestLu): (TestFait & TestLu) | null {
  return contenu === null ? null : { ...test, contenu };
}

export interface SituationDesTests extends Omit<SituationTest, 'approuve'> {
  accord: boolean;
  approbations: Partial<Record<CodeProtocole, Approbation>>;
  /** Ce qui empêche de proposer chaque test ; null s'il peut se faire. */
  blocages: Record<CodeProtocole, Blocage | null>;
}

async function situationDans(d: Depots, usagerId: string, aujourdhui: string): Promise<SituationDesTests> {
  const approbations = await approbationsLues(d);
  const coach = (await coachDe(d, usagerId)) !== null;
  const alerte = alerteEnAttente(await d.alertesSuivi.deAthlete(usagerId), aujourdhui);
  const enVigueur: SituationDesTests['approbations'] = {};
  const blocages = {} as SituationDesTests['blocages'];
  for (const code of CODES_PROTOCOLE) {
    const approbation = approbationEnVigueur(approbations, code);
    if (approbation) enVigueur[code] = approbation;
    blocages[code] = blocageDe(code, { approuve: approbation !== null, coach, alerte });
  }
  return { accord: await accordDuLab(d, usagerId), coach, alerte, approbations: enVigueur, blocages };
}

export async function situationDesTests(usagerId: string, options?: OptionsStockage): Promise<SituationDesTests> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire((d) => situationDans(d, usagerId, aujourdhui));
}

/** Tests de la personne, le plus récent d'abord. */
export async function testsLus(d: Depots, usagerId: string): Promise<TestLu[]> {
  const lignes = await d.testsSportifs.liste({ usagerId });
  return lignes.map(versTest).sort((a, b) => b.jour.localeCompare(a.jour) || b.creeLe.localeCompare(a.creeLe));
}

export async function testsDe(usagerId: string, options?: OptionsStockage): Promise<TestLu[]> {
  return stockageDe(options).lire((d) => testsLus(d, usagerId));
}

const REFUS_BLOCAGE = {
  'a-approuver': 'lab.save.protocolNotApproved',
  coach: 'lab.save.protocolCoach',
  alerte: 'lab.save.protocolAlert',
} as const satisfies Record<Blocage, string>;

async function exigerPossible(d: Depots, usagerId: string, protocole: CodeProtocole, aujourdhui: string) {
  const { accord, blocages } = await situationDans(d, usagerId, aujourdhui);
  if (!accord) throw ErreurMetier.traduite('lab.save.consent');
  const blocage = blocages[protocole];
  if (blocage !== null) throw ErreurMetier.traduite(REFUS_BLOCAGE[blocage]);
}

/** Prévoit un test à une date. Le même envoi, reçu deux fois, n'en prévoit qu'un. */
export async function prevoirTest(
  usagerId: string,
  protocole: CodeProtocole,
  jour: string,
  options?: OptionsStockage,
): Promise<string> {
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  return stockageDe(options).transaction(async (d) => {
    await verrouillerCompte(d, usagerId);
    await exigerPossible(d, usagerId, protocole, dateDuJour(maintenant));
    const existant = await d.testsSportifs.trouver({ usagerId, protocole, jour });
    if (existant) return existant.id;
    if ((await d.testsSportifs.compter({ usagerId })) >= TESTS_MAX) {
      throw ErreurMetier.traduite('lab.save.tooMany', { max: TESTS_MAX });
    }
    const id = randomUUID();
    await d.testsSportifs.inserer({
      id,
      usagerId,
      protocole,
      version: PROTOCOLES[protocole].version,
      statut: 'prevu',
      jour,
      contenu: null,
      creeLe: instant,
      modifieLe: instant,
    });
    return id;
  });
}

/**
 * Note les résultats d'un test, ou les corrige, et met à jour les mesures qu'on en tire. `testId` : le test prévu, ou
 * celui à corriger ; null pour un test qui n'était pas prévu.
 */
export async function noterTest(
  usagerId: string,
  protocole: CodeProtocole,
  { jour, contenu }: { jour: string; contenu: ContenuTest },
  testId: string | null,
  options?: OptionsStockage,
): Promise<string> {
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  return stockageDe(options).transaction(async (d) => {
    await verrouillerCompte(d, usagerId);
    const duJour = await d.testsSportifs.trouver({ usagerId, protocole, jour });
    const vise = testId === null ? duJour : await d.testsSportifs.trouver({ id: testId, usagerId, protocole });
    if (testId !== null && !vise) throw introuvable();
    if (vise?.statut === 'fait') {
      if (!(await accordDuLab(d, usagerId))) throw ErreurMetier.traduite('lab.save.consent');
      const memes = vise.jour === jour && JSON.stringify(versTest(vise).contenu) === JSON.stringify(contenu);
      if (memes) return vise.id;
      if (testId === null) throw ErreurMetier.traduite('lab.save.testExists');
    } else await exigerPossible(d, usagerId, protocole, dateDuJour(maintenant));
    if (duJour && duJour.id !== vise?.id) throw ErreurMetier.traduite('lab.save.testExists');

    const id = vise?.id ?? randomUUID();
    const jeton = chiffrer(JSON.stringify(contenu), contexte(id));
    if (vise) {
      await d.testsSportifs.modifier({ id }, { statut: 'fait', jour, contenu: jeton, modifieLe: instant });
    } else {
      if ((await d.testsSportifs.compter({ usagerId })) >= TESTS_MAX) {
        throw ErreurMetier.traduite('lab.save.tooMany', { max: TESTS_MAX });
      }
      const { version } = PROTOCOLES[protocole];
      const ligne = { id, usagerId, protocole, version, statut: 'fait', jour, contenu: jeton } as const;
      await d.testsSportifs.inserer({ ...ligne, creeLe: instant, modifieLe: instant });
    }
    await suivreMesures(
      d,
      usagerId,
      { id, protocole, version: vise?.version ?? PROTOCOLES[protocole].version, jour, contenu },
      instant,
    );
    return id;
  });
}

/** Met les mesures en accord avec le test : ce qui n'a pas changé reste, ce qui a changé garde l'ancienne valeur. */
async function suivreMesures(d: Depots, usagerId: string, test: TestFait, instant: string): Promise<void> {
  const { id, protocole, version, jour, contenu } = test;
  const enVigueur = await d.mesures.liste({ testId: id, retireeLe: null });
  const labo = protocole === 'laboratoire';
  for (const { indicateur, valeur, nature } of valeursTirees(protocole, contenu.resultats)) {
    const valide = {
      indicateur,
      nature,
      source: labo ? ('laboratoire' as const) : ('test' as const),
      valeur,
      // Un test du site s'écrit par son code : son nom suit la langue de la page (components/lab/libelles.ts).
      methode: labo ? contenu.conditions.materiel : `${protocole}@${version}`,
      realisePar: contenu.encadrePar,
      note: '',
      mesureLe: jour,
    };
    const rang = enVigueur.findIndex((mesure) => mesure.indicateur === indicateur);
    const ancienne = rang < 0 ? null : (enVigueur.splice(rang, 1)[0] ?? null);
    if (ancienne) {
      const avant = versMesure(ancienne);
      const change = Object.entries(valide).some(([champ, v]) => avant[champ as keyof typeof valide] !== v);
      if (!change) continue;
      await d.mesures.modifier({ id: ancienne.id }, { retireeLe: instant, motifRetrait: 'corrigee' });
    }
    const ligne = versLigneDeMesure(usagerId, valide, ancienne?.id ?? null, instant, id);
    if (!(await d.mesures.insererSiNouveau(ligne))) throw ErreurMetier.traduite('lab.save.duplicate');
  }
  // Une valeur retirée du test ne compte plus.
  for (const { id: restante } of enVigueur) {
    await d.mesures.modifier({ id: restante }, { retireeLe: instant, motifRetrait: 'erreur' });
  }
}

/** Efface un test, prévu ou fait, avec les mesures et les avis qui en viennent. */
export async function supprimerTest(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await verrouillerCompte(d, usagerId);
    if ((await d.testsSportifs.supprimer({ id, usagerId })) === 0) throw introuvable();
  });
}
