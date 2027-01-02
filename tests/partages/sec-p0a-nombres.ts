/**
 * Verdict SEC-P0-A, nombres courants (docs/securite/acces-autrui.md). Une note de 1 à 10 ne porte pas de marque, et un total,
 * un classement ou une alerte ne disent pas d'où ils viennent. La preuve est donc inverse : pour chaque personne, tous les
 * nombres d'autrui qu'elle n'a pas le droit de lire changent, et aucune de ses lectures ne bouge.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Donnees } from '@/lib/serveur/modele';
import { PARTAGEES, RESERVEES } from './sec-p0a-equipe';
import { donneesMarquees, LE, type Ligne } from './sec-p0a-jeu';
import { permise } from './sec-p0a-lecteurs';
import { LECTURES, POUR_TOUS, type BaseDeTest } from './sec-p0a-lectures';
import { liensDe } from './sec-p0a-regles';

/** Les collections qui gardent un nombre d'une personne, et la colonne qui dit de qui. */
const PROPRIETAIRES: Record<string, string> = {
  usagers: 'id',
  sorties: 'auteurId',
  plans: 'usagerId',
  courriels: 'usagerId',
  profils: 'usagerId',
  synthesesHebdo: 'usagerId',
  preferencesRappels: 'usagerId',
  bilansRecuperation: 'athleteId',
  campagneContributions: 'usagerId',
  receptions: 'usagerId',
  labMesures: 'usagerId',
  labPrevus: 'usagerId',
  labCourses: 'usagerId',
  labTests: 'usagerId',
  labConditions: 'usagerId',
  labRapports: 'usagerId',
  chaussures: 'usagerId',
  objectifsCourse: 'usagerId',
  academieEssais: 'usagerId',
  ajustementsAllure: 'usagerId',
  referencesAllure: 'usagerId',
  strategiesCourse: 'usagerId',
  facturesAbonnement: 'usagerId',
  remboursementsAbonnement: 'usagerId',
  relancesPaiement: 'usagerId',
};
/** Celles dont les nombres sont à l'équipe, à un club, à une marque ou à tout un challenge, ou ne font que ranger des lignes. */
const DE_PERSONNE = [
  ...['avisIncidents', 'clubInvitations', 'campagnes', 'campagneRegles', 'campagnePeriodes', 'campagneCompteurs'],
  ...['lots', 'avantages', 'concours', 'tirages', 'gagnants', 'stages', 'stageJours', 'revocations'],
];
/** Versions, numéros d'ordre et cadre d'un dessin : ni mesure ni note. */
const TECHNIQUES = /^(v|w|h|numero|versionLue|versionRegles|version|revision|essais)$/;

const lignesDe = (d: Donnees, collection: string) =>
  ((d as unknown as Record<string, Ligne[] | undefined>)[collection] ?? []) as Ligne[];

/** Une autre valeur plausible, assez loin pour changer une moyenne, un total ou une alerte. */
function autreNombre(cle: string, valeur: number): number {
  // Zéro mètre compté : rien n'est à montrer, et la base n'en accepte pas d'autre. Un âge minimal va de 13 à 16 ans.
  if (valeur === 0) return 0;
  if (cle === 'ageMinimum') return valeur === 16 ? 13 : valeur + 1;
  if (cle === 'rpe') return valeur >= 8 ? 2 : 10;
  if (cle === 'fatigue' || cle === 'qualiteSommeil') return valeur >= 4 ? 1 : 5;
  if (cle === 'dureeS' && valeur < 20_000) return 2 * valeur + 1;
  return valeur > 20 ? valeur - 1 - Math.floor(valeur / 9) : valeur + 1;
}
function changer(cle: string, valeur: unknown): unknown {
  if (TECHNIQUES.test(cle)) return valeur;
  if (typeof valeur === 'number') return autreNombre(cle, valeur);
  if (Array.isArray(valeur)) return valeur.map((x) => changer(cle, x));
  if (typeof valeur !== 'object' || valeur === null) return valeur;
  return Object.fromEntries(Object.entries(valeur).map(([nom, x]) => [nom, changer(nom, x)]));
}
function varier(d: Donnees, choisi: (collection: string, champ: string, ligne: Ligne) => boolean): Donnees {
  const copie = structuredClone(d);
  for (const collection of Object.keys(PROPRIETAIRES)) {
    for (const ligne of lignesDe(copie, collection)) {
      for (const champ of Object.keys(ligne).filter((nom) => choisi(collection, nom, ligne))) {
        ligne[champ] = changer(champ, ligne[champ]);
      }
    }
  }
  return copie;
}

/**
 * De quoi faire un total et une alerte : trois semaines de séances récentes chez l'athlète suivi, de son suivi, d'avant lui sans
 * qu'il montre son journal, et de Strava ; puis, chez chaque personne inscrite au challenge, une sortie privée le même jour.
 */
function seancesEnPlus(d: Donnees): void {
  const suivi = d.affectations!.find((a) => a.statut === 'active')!;
  const modele = d.sorties.find((s) => s.auteurId === suivi.athleteId && s.origine === 'saisie')!;
  const seule = {
    partage: 'prive' as const,
    partageLe: null,
    masquee: false,
    bravos: [],
    commentaires: [],
    rpe: 4,
    dureeS: 2400,
  };
  // Une alerte encore ouverte en retiendrait une nouvelle.
  for (const a of d.alertesSuivi!) Object.assign(a, { statut: 'ignoree', decideeLe: '2026-01-30T08:00:00.000Z' });
  for (let jour = 1; jour <= 21; jour += 1) {
    const date = new Date(LE.getTime() - jour * 86_400_000).toISOString().slice(0, 10);
    const [affectationId, origine] = [
      [suivi.id, 'saisie' as const] as const,
      [null, 'saisie' as const] as const,
      [null, 'strava' as const] as const,
    ][jour % 3]!;
    d.sorties.push({ ...modele, ...seule, id: `sortie-recente-${jour}`, date, affectationId, origine });
  }
  d.partagesSuivi = d.partagesSuivi!.filter((p) => p.categorie !== 'journal');
  const { id: challengeId, debut: date } = d.challenges![0]!;
  for (const { usagerId: auteurId } of d.challengeParticipants!.filter((p) => p.challengeId === challengeId)) {
    const id = `sortie-privee-${auteurId}`;
    d.sorties.push({ ...modele, ...seule, id, auteurId, date, affectationId: null, sport: 'course', distanceM: 9000 });
  }
}

interface QuiLit {
  id: string;
  equipe: boolean;
}
const UUID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g;

/** Toutes les réponses que cette personne reçoit, appel par appel. Un identifiant créé en lisant n'a pas à être le même. */
async function lireComme({ id, equipe }: QuiLit, base: BaseDeTest, d: Donnees): Promise<Map<string, unknown>> {
  const connus = new Set(JSON.stringify(d).match(UUID));
  const reponses = new Map<string, unknown>();
  const table = equipe ? { ...RESERVEES, ...PARTAGEES } : LECTURES;
  await base.stockage.lire(async (depots) => {
    const figee: BaseDeTest['stockage'] = { ...base.stockage, lire: (action) => action(depots) };
    for (const [lecture, appels] of Object.entries(table)) {
      if (id === '' && !POUR_TOUS.includes(lecture)) continue;
      // Le poste de pilotage écrit ses alertes, puis les relit : il lui faut la base, pas l'instantané.
      const stockage = lecture.startsWith('pilotage.') ? base.stockage : figee;
      const vue = { usagerId: id === '' ? null : id, estAdmin: equipe };
      for (const [rang, appel] of appels({ id, vue, d, o: { stockage, maintenant: LE } }).entries()) {
        const reponse = await appel().catch((erreur: unknown) => String(erreur));
        const texte = JSON.stringify(reponse ?? null, (_cle, x: unknown) => (x instanceof Map ? [...x] : x));
        reponses.set(
          `${lecture} ${rang}`,
          JSON.parse(texte.replace(UUID, (uuid) => (connus.has(uuid) ? uuid : 'nouveau'))) as unknown,
        );
      }
    }
  });
  return reponses;
}

/** Les champs qui diffèrent entre deux réponses. */
function differences(a: unknown, b: unknown, champ = ''): string[] {
  if (Object.is(a, b)) return [];
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return [champ];
  const cles = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...cles].flatMap((cle) => differences((a as Ligne)[cle], (b as Ligne)[cle], /^\d+$/.test(cle) ? champ : cle));
}
function comparer(avant: Map<string, unknown>, apres: Map<string, unknown>): Map<string, Set<string>> {
  const parLecture = new Map<string, Set<string>>();
  for (const [appel, reponse] of avant) {
    const lecture = appel.split(' ')[0]!;
    for (const champ of differences(reponse, apres.get(appel))) {
      parLecture.set(lecture, (parLecture.get(lecture) ?? new Set()).add(champ));
    }
  }
  return parLecture;
}

const SEANCE = ['allure', 'distanceM', 'dureeS'];
const SEANCE_LUE = [...SEANCE, 'cadence', 'pts', 'vitesseKmh'];
const CHEZ_LE_COACH = [...SEANCE_LUE, 'charge', 'rpe'];
/** Les nombres d'autrui que chaque lecture montre à qui y a droit, tels que la réponse les nomme. */
const MONTRES: Record<string, string[]> = {
  'communaute.filCommunautaire': SEANCE,
  'communaute.profilPublic': SEANCE,
  // Au coach, l'écart d'allure qu'il a proposé.
  'comptes.exporterDonnees': ['deltaSecKm'],
  'communaute.sortieCommunautaire': [...SEANCE, 'deniveleM'],
  // Des totaux sur sept jours, et la distance de la course visée.
  'journal.ensemblePourCoach': ['charge', 'distanceM', 'dureeCourseS', 'dureeS'],
  'journal.journalPourCoach': CHEZ_LE_COACH,
  // Des totaux par période, comme dans un rapport.
  'journal.periodesPourCoach': [
    ...['charge', 'distanceM', 'dureeCourseS', 'dureeS', 'plusLongueM'],
    ...['dur', 'facile', 'soutenu'],
  ],
  'journal.sortiePourLecteur': [...CHEZ_LE_COACH, 'deniveleM'],
  'lab-rapports.rapportPourCoach': [
    ...['charge', 'courses', 'declarees', 'distanceM', 'dureeCourseS', 'dureeS', 'plusLongueM', 'seances'],
    ...['facile', 'joursSansSeance', 'sansTerrain'],
  ],
  'performance-lab.coursePourCoach': ['distanceM', 'objectifS'],
  'performance-lab.selectionPourCoach': ['dureeS', 'metres'],
  'performance-lab.testsPourCoach': ['distanceM', 'dureeS'],
  'plans-enregistres.plansPourCoach': [
    ...['dureeMin', 'dureeTotaleMin', 'jour', 'joursDisponibles', 'semaines', 'sortieLongueJour'],
    // Les séances à répétitions, et l'écart d'allure qu'il a proposé.
    ...['deltaSecKm', 'index', 'metres', 'rep', 'seconds', 'targetSecKm'],
  ],
  // La performance demandée à ce coach, et celle en vigueur à laquelle il la compare.
  'references-allure.referencePourCoach': ['distanceM', 'dureeS'],
  // Une alerte tirée des séances du suivi : celles d'à côté, privées ou de Strava, n'y changent rien.
  'pilotage.postePourCoach': ['alertes'],
  'recuperation.bilansPourCoach': ['sommeilMin'],
  'social.classementChallenge': ['distanceM'],
  // L'équipe, un compte à la fois.
  'equipe.chercherCompte': ['ageMinimum'],
};

/** `tous` : chaque compte du jeu. Sinon le coach, une personne du club et l'équipe, pour ne pas charger dix-huit bases. */
export function suiteNombresDAutrui(ouvrir: (donnees: Donnees) => Promise<BaseDeTest>, tous: boolean): void {
  describe('SEC-P0-A : les nombres d’autrui', () => {
    const d = donneesMarquees(seancesEnPlus);
    const liens = liensDe(d);
    const comptes = d.usagers.map(({ id }): QuiLit => ({ id, equipe: false }));
    const equipe: QuiLit = { id: d.usagers[9]!.id, equipe: true };
    const lecteurs = tous ? [{ id: '', equipe: false }, ...comptes, equipe] : [comptes[2]!, comptes[4]!, equipe];

    const bases: BaseDeTest[] = [];
    afterEach(async () => {
      vi.unstubAllEnvs();
      for (const base of bases.splice(0)) await base.fermer();
    });
    /** Ce que la personne lit, avant et après avoir changé les nombres d'autrui qu'elle peut, ou ne peut pas, lire. */
    const quandChangent = async (qui: QuiLit, lisibles: boolean) => {
      const lectures = Object.keys(qui.equipe ? { ...RESERVEES, ...PARTAGEES } : LECTURES);
      const autres = varier(d, (collection, champ, ligne) => {
        const a = ligne[PROPRIETAIRES[collection]!] as string;
        const donnee = { champ: `${collection}.${champ}`, a, ligne, parent: null };
        return a !== qui.id && permise(qui, donnee, lectures, liens) === lisibles;
      });
      const [avant, apres] = [await ouvrir(d), await ouvrir(autres)];
      bases.push(avant, apres);
      return comparer(await lireComme(qui, avant, d), await lireComme(qui, apres, d));
    };

    it('changer tous ceux qu’une personne n’a pas le droit de lire ne change rien à ce qu’elle lit', async () => {
      vi.stubEnv('RUNAX_ORGANISATIONS', 'true');
      for (const qui of lecteurs) {
        const rang = `${d.usagers.findIndex((u) => u.id === qui.id)}${qui.equipe ? ', équipe' : ''}`;
        const vus = Object.fromEntries([...(await quandChangent(qui, false))].map(([l, champs]) => [l, [...champs]]));
        expect(vus, `compte ${rang}`).toEqual({});
      }
    }, 120_000);

    if (!tous) return;
    it('ceux que le site montre à qui y a droit sont exactement ceux qui sont écrits', async () => {
      vi.stubEnv('RUNAX_ORGANISATIONS', 'true');
      const montres = new Map<string, Set<string>>();
      for (const qui of lecteurs) {
        for (const [lecture, champs] of await quandChangent(qui, true)) {
          montres.set(lecture, new Set([...(montres.get(lecture) ?? []), ...champs]));
        }
      }
      const trier = (table: Iterable<[string, Iterable<string>]>) =>
        Object.fromEntries([...table].map(([lecture, champs]) => [lecture, [...champs].sort()]));
      expect(trier(montres)).toEqual(trier(Object.entries(MONTRES)));
    }, 120_000);

    it('chaque collection qui garde un nombre dit à qui il est', () => {
      const aUnNombre = (cle: string, valeur: unknown): boolean =>
        !TECHNIQUES.test(cle) &&
        (typeof valeur === 'number' ||
          (typeof valeur === 'object' && valeur !== null && Object.entries(valeur).some(([k, x]) => aUnNombre(k, x))));
      const vues = Object.keys(d).filter(
        (nom) => Array.isArray(d[nom as keyof Donnees]) && aUnNombre('', lignesDe(d, nom)),
      );
      expect(vues.filter((nom) => !(nom in PROPRIETAIRES) && !DE_PERSONNE.includes(nom))).toEqual([]);
    });
  });
}
