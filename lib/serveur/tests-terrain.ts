/**
 * Tests de terrain qui donnent une limite d'allure : 30 minutes, ou trois essais pour la vitesse critique. Ils vivent dans
 * `lab_tests`, avec les autres tests du laboratoire : même export, même effacement, même lecture par le coach d'un suivi, et
 * même validation par lui. Une série de trois essais tient en trois lignes de même date.
 *
 * Aucune correction : un coach a pu valider ces chiffres. La personne supprime, puis saisit de nouveau.
 */
import { randomUUID } from 'node:crypto';
import { dateDuJour, nettoyerTexte } from '@/lib/domain/validation';
import { CONTEXTE_MAX, PROTOCOLE_30_MIN, PROTOCOLE_VITESSE_CRITIQUE } from '@/lib/performance-lab/essais';
import {
  DUREE_TEST_30_S,
  duPlusCourtAuPlusLong,
  lireEssais,
  lireTest30,
  refusDate,
  type Essai,
} from '@/lib/performance-lab/zones-terrain';
import { suiviEnCours } from './acces-coach';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { ErreurMesure } from './mesures-lab';
import type { LabTestStocke } from './modele-decrit';

export type SaisieTerrain = { date: string; conditions: string } & (
  { methode: 'test30'; distanceM: number } | { methode: 'vitesseCritique'; essais: readonly Essai[] }
);

export interface TestTerrain {
  /** Identifiant de sa première ligne ; la suppression efface toute la série. */
  id: string;
  methode: SaisieTerrain['methode'];
  date: string;
  /** Du plus court au plus long. Un essai retiré ailleurs laisse une série incomplète, qui ne donne aucune limite. */
  essais: Essai[];
  conditions: string;
  /** Vrai si un coach a validé chaque ligne. */
  valide: boolean;
}

/** Tests gardés par méthode : un par mois pendant quinze ans. Limite technique, sans portée scientifique. */
const TESTS_MAX = 180;

const PROTOCOLES = { test30: PROTOCOLE_30_MIN, vitesseCritique: PROTOCOLE_VITESSE_CRITIQUE } as const;

/** Lignes d'un même test : une seule pour 30 minutes, toutes celles de la date pour la vitesse critique. */
function series(lignes: readonly LabTestStocke[]): { methode: TestTerrain['methode']; lignes: LabTestStocke[] }[] {
  const parDate = new Map<string, LabTestStocke[]>();
  for (const ligne of lignes) {
    if (ligne.protocole !== PROTOCOLE_VITESSE_CRITIQUE) continue;
    parDate.set(ligne.date, [...(parDate.get(ligne.date) ?? []), ligne]);
  }
  return [
    ...lignes
      .filter((ligne) => ligne.protocole === PROTOCOLE_30_MIN)
      .map((ligne) => ({ methode: 'test30' as const, lignes: [ligne] })),
    ...[...parDate.values()].map((essais) => ({ methode: 'vitesseCritique' as const, lignes: essais })),
  ];
}

/** Les plus récents d'abord. */
export async function testsTerrainDe(usagerId: string, options?: OptionsStockage): Promise<TestTerrain[]> {
  const lignes = await stockageDe(options).lire((d) => d.labTests.liste({ usagerId }));
  return series(lignes)
    .map(({ methode, lignes: essais }) => ({
      id: essais[0]!.id,
      methode,
      date: essais[0]!.date,
      essais: duPlusCourtAuPlusLong(essais.map(({ distanceM, dureeS }) => ({ distanceM, dureeS }))),
      conditions: essais[0]!.contexte,
      valide: essais.every((ligne) => ligne.valideHumain),
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.methode.localeCompare(b.methode));
}

/** Essais à garder, vérifiés. Lève le refus que la page explique. */
function verifier(saisie: SaisieTerrain, aujourdhui: string): { essais: readonly Essai[]; conditions: string } {
  const refus = refusDate(saisie.date, aujourdhui);
  if (refus) throw new ErreurMesure(refus);
  const conditions = nettoyerTexte(saisie.conditions, true);
  if ([...conditions].length > CONTEXTE_MAX) throw new ErreurMesure('conditions');
  if (saisie.methode === 'test30') {
    if (!lireTest30(saisie.distanceM)) throw new ErreurMesure('distance30');
    return { essais: [{ distanceM: saisie.distanceM, dureeS: DUREE_TEST_30_S }], conditions };
  }
  const lecture = lireEssais(saisie.essais);
  if ('refus' in lecture) throw new ErreurMesure(lecture.refus);
  return { essais: saisie.essais, conditions };
}

/** Écrit sous le verrou du compte, avec les tests relus après lui : deux envois simultanés se suivent. */
async function ecrire(
  usagerId: string,
  options: OptionsStockage | undefined,
  traitement: (d: Depots, tests: ReturnType<typeof series>) => Promise<void>,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    await traitement(d, series(await d.labTests.liste({ usagerId })));
  });
}

export async function ajouterTestTerrain(
  usagerId: string,
  saisie: SaisieTerrain,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  const { essais, conditions } = verifier(saisie, dateDuJour(maintenant));
  await ecrire(usagerId, options, async (d, tests) => {
    const memes = tests.filter((test) => test.methode === saisie.methode);
    if (memes.some(({ lignes }) => lignes[0]!.date === saisie.date)) throw new ErreurMesure('testDejaCetteDate');
    if (memes.length >= TESTS_MAX) throw new ErreurMesure('tropDeMesures');
    const affectationId = (await suiviEnCours(d, usagerId))?.id ?? null;
    for (const essai of essais) {
      await d.labTests.inserer({
        id: randomUUID(),
        usagerId,
        protocole: PROTOCOLES[saisie.methode],
        contexte: conditions,
        date: saisie.date,
        distanceM: essai.distanceM,
        dureeS: essai.dureeS,
        valideHumain: false,
        saisiLe: maintenant.toISOString(),
        affectationId,
      });
    }
  });
}

/** Efface le test et tous ses essais. Un identifiant inconnu, ou celui d'une autre personne, est refusé de la même façon. */
export async function supprimerTestTerrain(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await ecrire(usagerId, options, async (d, tests) => {
    const test = tests.find(({ lignes }) => lignes.some((ligne) => ligne.id === id));
    if (!test) throw new ErreurMesure('introuvable');
    for (const ligne of test.lignes) await d.labTests.supprimer({ id: ligne.id });
  });
}
