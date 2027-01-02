/**
 * Verdict SEC-P0-A : ce que chaque lecture du site montre d'une personne à une autre (docs/securite/acces-autrui.md).
 * Chaque texte d'un jeu fictif est remplacé par une marque unique ; chaque lecture est appelée pour chaque compte, sur
 * tous les objets de la base. Une marque retrouvée dans une réponse dit donc à qui est ce que la personne vient de lire.
 * Le jeu : sec-p0a-jeu.ts ; les règles, écrites d'après les lignes gardées, sans appeler une seule règle du site :
 * sec-p0a-regles.ts.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MODULES } from '@/lib/domain/academie';
import type { Vue } from '@/lib/domain/communaute';
import { lundiDe } from '@/lib/domain/performance';
import { PERIODES_RECUPERATION } from '@/lib/domain/tendance-recuperation';
import { ajouterJoursIso } from '@/lib/domain/validation';
import type { ChoixPeriodes } from '@/lib/performance-lab/blocs';
import type { Stockage } from '@/lib/serveur/depots';
import type { Donnees } from '@/lib/serveur/modele';
import { abonnementDe } from '@/lib/serveur/abonnement';
import { facturesDe, forfaitDe } from '@/lib/serveur/commerce';
import { bilansDesQuiz, quizPour } from '@/lib/serveur/academie';
import { empreinteAcces, empreinteDesAcces } from '@/lib/serveur/acces-coach';
import { avisDe, reglagesDe } from '@/lib/serveur/avis';
import { calendrierDe } from '@/lib/serveur/calendrier';
import { campagneParAdresse, catalogueCampagnes, mesCampagnes } from '@/lib/serveur/campagnes';
import { lirePasseport } from '@/lib/serveur/carriere';
import { adresseDuClub, catalogueClubs, gestionClub, lireInvitation, mesClubs, pageClub } from '@/lib/serveur/clubs';
import {
  athletesDeCoach,
  coachingDeAthlete,
  espaceCoachPour,
  estCoach,
  programmesPubliesPour,
} from '@/lib/serveur/coaching';
import { commentairesSuspendusDe } from '@/lib/serveur/commentaires-suspendus';
import { filCommunautaire, profilPublic, sortieCommunautaire } from '@/lib/serveur/communaute';
import { blocagesDe, exporterDonnees, politiqueAcceptee, profilDe } from '@/lib/serveur/comptes';
import { etatConnexions } from '@/lib/serveur/connexions';
import { consentementsDe } from '@/lib/serveur/consentements';
import { equipementDe } from '@/lib/serveur/equipement';
import { lireIntelligenceDe, memoireCoachDe } from '@/lib/serveur/intelligence';
import {
  journalDe,
  journalEtActivitesChargeDe,
  ensemblePourCoach,
  journalPourCoach,
  periodesPourCoach,
  sortieDeJournal,
  sortiePourLecteur,
} from '@/lib/serveur/journal';
import { lireComparateur } from '@/lib/serveur/lab-comparer';
import { rapportDe, rapportPourCoach, rapportsDe, rapportsPourCoach } from '@/lib/serveur/lab-rapports';
import { mesuresLabDe } from '@/lib/serveur/mesures-lab';
import { decisionsPourAuteur, mesuresSurMonProfil, signalementsDe } from '@/lib/serveur/moderation';
import { objectifDe, objectifsDe, objectifsDeLaSortie } from '@/lib/serveur/objectifs';
import { mesOrganisations, pageOrganisation } from '@/lib/serveur/organisations';
import { espacePartenaire, pagePartenaires, partenairesDuChallenge } from '@/lib/serveur/partenaires';
import {
  avisLabPourCoach,
  coursePourCoach,
  courseViseeDe,
  lireLabDe,
  lireMoteursDe,
  lireVuePerformanceDe,
  selectionPourCoach,
  testsPourCoach,
} from '@/lib/serveur/performance-lab';
import { alertesDesAthletes, posteDe, postePourCoach } from '@/lib/serveur/pilotage';
import { alluresDe, planDe, plansDe, plansPourCoach } from '@/lib/serveur/plans-enregistres';
import { lirePeriodes, lireRecap, lireRecapPropose } from '@/lib/serveur/recap';
import { bilansDe, bilansPourCoach } from '@/lib/serveur/recuperation';
import { referenceDe, referencePourCoach } from '@/lib/serveur/references-allure';
import { etatSecondFacteur } from '@/lib/serveur/second-facteur';
import {
  challengesVisibles,
  classementChallenge,
  evenementsVisibles,
  pageChallenge,
  pageEvenement,
} from '@/lib/serveur/social';
import { pageSortieClub, prochainesSortiesDe } from '@/lib/serveur/sorties-club';
import { catalogueStages, mesDemandes, stagePour } from '@/lib/serveur/stages';
import { repetitionsDe } from '@/lib/serveur/repetitions-course';
import { strategieDe, strategiesDe } from '@/lib/serveur/strategies-course';
import { correspondantsDe, filPour, profilCoureurDe } from '@/lib/serveur/suivi';
import { lireTendance } from '@/lib/serveur/tendance-recuperation';
import { testsTerrainDe } from '@/lib/serveur/tests-terrain';
import { donneesDans, donneesMarquees, JETON, LE, marquesDe, sujetDe, type Donnee } from './sec-p0a-jeu';
import { AUTRUI, liensDe } from './sec-p0a-regles';
import { FERMEES, retraitsDe, sujetsDesRetraits } from './sec-p0a-retraits';

export { AUTRUI };

/** Une personne, connectée ou non, et la base où elle lit. */
export interface Lecteur {
  /** Vide pour un visiteur : seules les lectures de POUR_TOUS lui sont ouvertes. */
  id: string;
  vue: Vue;
  d: Donnees;
  o: { stockage: Stockage; maintenant: Date };
}

/** Un appel par objet connu de la base, à qui qu'il soit : c'est à la lecture d'écarter ceux des autres. */
export type Appels = (x: Lecteur) => (() => Promise<unknown>)[];

const PERIODES = ['2024', '2024-02', '2026', '2026-01', '2026-02', '2026-03'];

/** Deux périodes qui, à elles deux, prennent toutes les sorties du jeu. */
function toutLeJeu({ sorties }: Donnees): ChoixPeriodes {
  const dates = sorties.map(({ date }) => date).sort();
  const debutA = lundiDe(dates[0] ?? '') ?? '';
  let [semaines, debutB] = [1, ajouterJoursIso(debutA, 7)];
  while (ajouterJoursIso(debutB, 7 * semaines) <= (dates.at(-1) ?? '')) {
    semaines += 1;
    debutB = ajouterJoursIso(debutA, 7 * semaines);
  }
  return { debutA, debutB, semaines };
}

/** Toutes les lectures ouvertes à une personne connectée, par fichier de lib/serveur et par nom. */
export const LECTURES: Record<string, Appels> = {
  'abonnement.abonnementDe': ({ id, o }) => [() => abonnementDe(id, o)],
  'commerce.facturesDe': ({ id, o }) => [() => facturesDe(id, o)],
  'commerce.forfaitDe': ({ id, o }) => [() => forfaitDe(id, o)],
  'academie.bilansDesQuiz': ({ id, o }) => [
    () => bilansDesQuiz(id, o).then((bilan) => MODULES.map((m) => bilan(m.id))),
  ],
  'academie.quizPour': ({ id, o }) => MODULES.map((m) => () => quizPour(id, m.id, 'fr', o)),
  'acces-coach.empreinteAcces': ({ id, d, o }) => (d.affectations ?? []).map((a) => () => empreinteAcces(id, a.id, o)),
  'acces-coach.empreinteDesAcces': ({ id, o }) => [() => empreinteDesAcces(id, o)],
  'avis.avisDe': ({ id, o }) => [() => avisDe(id, o)],
  'avis.reglagesDe': ({ id, o }) => [() => reglagesDe(id, o)],
  'calendrier.calendrierDe': ({ id, o }) => [() => calendrierDe(id, o)],
  'campagnes.campagneParAdresse': ({ vue, d, o }) =>
    (d.campagnes ?? []).map((c) => () => campagneParAdresse(c.slug, vue, o)),
  'campagnes.catalogueCampagnes': ({ o }) => [() => catalogueCampagnes(o)],
  'campagnes.mesCampagnes': ({ id, o }) => [() => mesCampagnes(id, o)],
  'carriere.lirePasseport': ({ id, o }) => [() => lirePasseport(id, o)],
  'clubs.adresseDuClub': ({ vue, d, o }) => (d.clubs ?? []).map((c) => () => adresseDuClub(vue.usagerId, c.id, o)),
  'clubs.catalogueClubs': ({ vue, o }) => [() => catalogueClubs(vue.usagerId, o)],
  'clubs.gestionClub': ({ id, d, o }) => (d.clubs ?? []).map((c) => () => gestionClub(id, c.slug, o)),
  'clubs.lireInvitation': ({ vue, o }) => [() => lireInvitation(vue.usagerId, JETON, o)],
  'clubs.mesClubs': ({ id, o }) => [() => mesClubs(id, o)],
  'clubs.pageClub': ({ vue, d, o }) => (d.clubs ?? []).map((c) => () => pageClub(vue.usagerId, c.slug, o)),
  'coaching.athletesDeCoach': ({ id, o }) => [() => athletesDeCoach(id, o)],
  'coaching.coachingDeAthlete': ({ id, o }) => [() => coachingDeAthlete(id, o)],
  'coaching.espaceCoachPour': ({ id, d, o }) => (d.affectations ?? []).map((a) => () => espaceCoachPour(id, a.id, o)),
  'coaching.estCoach': ({ id, o }) => [() => estCoach(id, o)],
  'coaching.programmesPubliesPour': ({ id, o }) => [() => programmesPubliesPour(id, o)],
  'commentaires-suspendus.commentairesSuspendusDe': ({ id, o }) => [() => commentairesSuspendusDe(id, o)],
  'communaute.filCommunautaire': ({ vue, o }) => [1, 2].map((page) => () => filCommunautaire(vue, page, o)),
  'communaute.profilPublic': ({ vue, d, o }) => d.usagers.map((u) => () => profilPublic(vue, u.pseudo, o)),
  'communaute.sortieCommunautaire': ({ vue, d, o }) => d.sorties.map((s) => () => sortieCommunautaire(vue, s.id, o)),
  'comptes.blocagesDe': ({ id, o }) => [() => blocagesDe(id, o)],
  'comptes.exporterDonnees': ({ id, o }) => [() => exporterDonnees(id, o)],
  'comptes.politiqueAcceptee': ({ id, o }) => [() => politiqueAcceptee(id, o)],
  'comptes.profilDe': ({ id, o }) => [() => profilDe(id, o)],
  'connexions.etatConnexions': ({ id, o }) => [() => etatConnexions(id, o)],
  'consentements.consentementsDe': ({ id, o }) => [() => consentementsDe(id, o)],
  'equipement.equipementDe': ({ id, o }) => [() => equipementDe(id, o)],
  'intelligence.lireIntelligenceDe': ({ id, o }) => [() => lireIntelligenceDe(id, o)],
  'intelligence.memoireCoachDe': ({ id, o }) => [() => memoireCoachDe(id, o)],
  'journal.journalDe': ({ id, o }) => [() => journalDe(id, o)],
  'journal.journalEtActivitesChargeDe': ({ id, o }) => [() => journalEtActivitesChargeDe(id, o)],
  'journal.ensemblePourCoach': ({ id, o }) => [() => ensemblePourCoach(id, o)],
  'journal.journalPourCoach': ({ id, d, o }) => d.usagers.map((u) => () => journalPourCoach(id, u.id, o)),
  'journal.periodesPourCoach': ({ id, d, o }) =>
    (d.affectations ?? []).map((a) => () => periodesPourCoach(id, a.id, toutLeJeu(d), o)),
  'journal.sortieDeJournal': ({ id, d, o }) => d.sorties.map((s) => () => sortieDeJournal(id, s.id, o)),
  'journal.sortiePourLecteur': ({ vue, id, d, o }) =>
    d.sorties.map((s) => () => sortiePourLecteur({ id, estAdmin: vue.estAdmin }, s.id, o)),
  'lab-comparer.lireComparateur': ({ id, o }) => [() => lireComparateur(id, o)],
  'lab-rapports.rapportDe': ({ id, d, o }) => (d.labRapports ?? []).map((r) => () => rapportDe(id, r.id, o)),
  'lab-rapports.rapportPourCoach': ({ id, d, o }) =>
    (d.labRapports ?? []).map((r) => () => rapportPourCoach(id, r.id, o)),
  'lab-rapports.rapportsDe': ({ id, o }) => [() => rapportsDe(id, o)],
  'lab-rapports.rapportsPourCoach': ({ id, d, o }) =>
    (d.affectations ?? []).map((a) => () => rapportsPourCoach(id, a.id, o)),
  'mesures-lab.mesuresLabDe': ({ id, o }) => [() => mesuresLabDe(id, o)],
  'moderation.decisionsPourAuteur': ({ id, o }) => [() => decisionsPourAuteur(id, 'fr', o)],
  'moderation.mesuresSurMonProfil': ({ id, o }) => [() => mesuresSurMonProfil(id, o)],
  'moderation.signalementsDe': ({ id, o }) => [() => signalementsDe(id, 'fr', o)],
  'objectifs.objectifDe': ({ id, d, o }) => (d.objectifsCourse ?? []).map((x) => () => objectifDe(id, x.id, o)),
  'objectifs.objectifsDe': ({ id, o }) => [() => objectifsDe(id, o)],
  'objectifs.objectifsDeLaSortie': ({ id, d, o }) => d.sorties.map((s) => () => objectifsDeLaSortie(id, s.id, o)),
  'partenaires.espacePartenaire': ({ id, o }) => [() => espacePartenaire(id, o)],
  'partenaires.pagePartenaires': ({ o }) => [() => pagePartenaires(o)],
  'partenaires.partenairesDuChallenge': ({ vue, d, o }) =>
    (d.campagnes ?? []).map((c) => () => partenairesDuChallenge(c.id, vue, o)),
  'organisations.mesOrganisations': ({ id, o }) => [() => mesOrganisations(id, o)],
  'organisations.pageOrganisation': ({ id, d, o }) =>
    (d.organisations ?? []).map((x) => () => pageOrganisation(id, x.id, o)),
  'performance-lab.avisLabPourCoach': ({ id, d, o }) => d.usagers.map((u) => () => avisLabPourCoach(id, u.id, o)),
  'performance-lab.coursePourCoach': ({ id, d, o }) => d.usagers.map((u) => () => coursePourCoach(id, u.id, o)),
  'performance-lab.courseViseeDe': ({ id, o }) => [() => courseViseeDe(id, o)],
  'performance-lab.lireLabDe': ({ id, o }) => [() => lireLabDe(id, o)],
  'performance-lab.lireMoteursDe': ({ id, o }) => [() => lireMoteursDe(id, o)],
  'performance-lab.lireVuePerformanceDe': ({ id, o }) => [() => lireVuePerformanceDe(id, o)],
  'performance-lab.selectionPourCoach': ({ id, d, o }) => d.usagers.map((u) => () => selectionPourCoach(id, u.id, o)),
  'performance-lab.testsPourCoach': ({ id, d, o }) => d.usagers.map((u) => () => testsPourCoach(id, u.id, o)),
  'pilotage.alertesDesAthletes': ({ id, o }) => [() => alertesDesAthletes(id, o)],
  'pilotage.posteDe': ({ id, o }) => [() => posteDe(id, o)],
  'pilotage.postePourCoach': ({ id, d, o }) => d.usagers.map((u) => () => postePourCoach(id, u.id, o)),
  'plans-enregistres.alluresDe': ({ id, o }) => [() => alluresDe(id, o)],
  'plans-enregistres.planDe': ({ id, d, o }) => (d.plans ?? []).map((p) => () => planDe(id, p.id, o)),
  'plans-enregistres.plansDe': ({ id, o }) => [() => plansDe(id, o)],
  'plans-enregistres.plansPourCoach': ({ id, d, o }) =>
    (d.affectations ?? []).map((a) => () => plansPourCoach(id, a.id, o)),
  'recap.lirePeriodes': ({ id, o }) => [() => lirePeriodes(id, o)],
  'recap.lireRecap': ({ id, o }) => PERIODES.map((periode) => () => lireRecap(id, periode, o)),
  'recap.lireRecapPropose': ({ id, o }) => [() => lireRecapPropose(id, o)],
  'references-allure.referenceDe': ({ id, o }) => [() => referenceDe(id, o)],
  'references-allure.referencePourCoach': ({ id, d, o }) =>
    (d.affectations ?? []).map((a) => () => referencePourCoach(id, a.id, o)),
  'recuperation.bilansDe': ({ id, o }) => [() => bilansDe(id, o)],
  'recuperation.bilansPourCoach': ({ id, d, o }) => d.usagers.map((u) => () => bilansPourCoach(id, u.id, o)),
  'second-facteur.etatSecondFacteur': ({ id, o }) => [() => etatSecondFacteur(id, o)],
  'repetitions-course.repetitionsDe': ({ id, d, o }) =>
    (d.objectifsCourse ?? []).map((x) => () => repetitionsDe(id, x.id, o)),
  'social.challengesVisibles': ({ id, o }) => [() => challengesVisibles(id, o)],
  'social.classementChallenge': ({ id, d, o }) =>
    (d.challenges ?? []).map((c) => () => classementChallenge(c.id, id, o)),
  'social.evenementsVisibles': ({ id, o }) => [() => evenementsVisibles(id, o)],
  'social.pageChallenge': ({ id, d, o }) => (d.challenges ?? []).map((c) => () => pageChallenge(id, c.id, o)),
  'social.pageEvenement': ({ id, d, o }) => (d.evenementsSportifs ?? []).map((e) => () => pageEvenement(id, e.id, o)),
  'sorties-club.pageSortieClub': ({ id, d, o }) =>
    (d.evenementsSportifs ?? []).map((e) => () => pageSortieClub(id, e.id, o)),
  'sorties-club.prochainesSortiesDe': ({ id, o }) => [() => prochainesSortiesDe(id, o)],
  'stages.catalogueStages': ({ o }) => [() => catalogueStages(o)],
  'stages.mesDemandes': ({ id, o }) => [() => mesDemandes(id, o)],
  'stages.stagePour': ({ vue, d, o }) => (d.stages ?? []).map((s) => () => stagePour(s.slug, vue, o)),
  'strategies-course.strategieDe': ({ id, d, o }) =>
    (d.strategiesCourse ?? []).map((x) => () => strategieDe(id, x.id, o)),
  'strategies-course.strategiesDe': ({ id, o }) => [() => strategiesDe(id, o)],
  'suivi.correspondantsDe': ({ id, o }) => [() => correspondantsDe(id, o)],
  'suivi.filPour': ({ id, d, o }) => d.usagers.map((u) => () => filPour(id, u.id, o)),
  'suivi.profilCoureurDe': ({ id, o }) => [() => profilCoureurDe(id, o)],
  'tendance-recuperation.lireTendance': ({ id, o }) => PERIODES_RECUPERATION.map((n) => () => lireTendance(id, n, o)),
  'tests-terrain.testsTerrainDe': ({ id, o }) => [() => testsTerrainDe(id, o)],
};

/** Lectures ouvertes aussi sans compte. */
export const POUR_TOUS = [
  'campagnes.campagneParAdresse',
  'campagnes.catalogueCampagnes',
  'clubs.adresseDuClub',
  'clubs.catalogueClubs',
  'clubs.lireInvitation',
  'clubs.pageClub',
  'communaute.filCommunautaire',
  'communaute.profilPublic',
  'communaute.sortieCommunautaire',
  'partenaires.pagePartenaires',
  'partenaires.partenairesDuChallenge',
  'stages.catalogueStages',
  'stages.stagePour',
];

/** Un appel d'une lecture par une personne : son rang parmi ceux que LECTURES fait pour elle, dans l'état `d` de la base. */
interface AppelDe {
  lecture: string;
  lecteur: string;
  rang: number;
  d: Donnees;
}

/** Une réponse a montré à cette personne une donnée d'une autre. */
export interface Lue extends Donnee, AppelDe {}

/** Une base de test en service, et son contenu tel qu'il est gardé. */
export interface BaseDeTest {
  stockage: Stockage;
  brut(): Promise<Donnees>;
  fermer(): Promise<void>;
}

/** Les appels d'une lecture par une personne, sur tous les objets de la base. */
function appelsDe(lecture: string, lecteur: string, d: Donnees, stockage: Stockage, maintenant: Date) {
  const vue = { usagerId: lecteur === '' ? null : lecteur, estAdmin: false };
  return LECTURES[lecture]!({ id: lecteur, vue, d, o: { stockage, maintenant } });
}

/** Ce que cette réponse montre d'une autre personne. */
function autruiDans(reponse: unknown, appel: AppelDe, marques: Map<string, Donnee>): Lue[] {
  const { lecture, rang, d } = appel;
  // Une lecture de coach vise une personne ; celle d'une allure de référence, un suivi.
  const visee = lecture.startsWith('references-allure') ? d.affectations?.[rang]?.athleteId : d.usagers[rang]?.id;
  const sujet = lecture.endsWith('PourCoach') ? sujetDe(d, visee ?? '') : null;
  return donneesDans(reponse, marques, sujet)
    .filter((donnee) => donnee.a !== appel.lecteur || donnee.champ === 'effacée')
    .map((donnee) => ({ ...donnee, ...appel }));
}

/** Tout ce que chacun lit d'autrui, dans l'état présent de la base, et ce que les règles n'y permettent pas. */
async function toutLire(base: BaseDeTest, maintenant: Date, lectures: readonly string[] = Object.keys(LECTURES)) {
  const d = await base.brut();
  const marques = marquesDe(d);
  const liens = liensDe(d);
  const lues: Lue[] = [];
  // Une seule lecture de la base pour tous les appels : ouvrir une transaction pour chacun prendrait dix fois plus.
  await base.stockage.lire(async (depots) => {
    const stockage: Stockage = { ...base.stockage, lire: (action) => action(depots) };
    for (const lecture of lectures) {
      const lecteurs = d.usagers.map((u) => u.id);
      for (const lecteur of POUR_TOUS.includes(lecture) ? ['', ...lecteurs] : lecteurs) {
        for (const [rang, appel] of appelsDe(lecture, lecteur, d, stockage, maintenant).entries()) {
          lues.push(...autruiDans(await appel(), { lecture, lecteur, rang, d }, marques));
        }
      }
    }
  });
  const interdites = lues
    .filter((lue) => !AUTRUI[lue.lecture]?.[lue.champ]?.(lue.lecteur, lue, liens))
    .map(
      ({ lecture, champ, lecteur, a, ligne }) => `${lecture} : ${champ} ${String(ligne.id)} de ${a} lu par ${lecteur}`,
    );
  return { d, lues, interdites: [...new Set(interdites)] };
}

/** Par lecture, les champs d'autrui qu'elle a montrés. */
export function champsLus(lues: readonly Pick<Lue, 'lecture' | 'champ'>[]): Record<string, string[]> {
  const parLecture = new Map<string, Set<string>>();
  for (const { lecture, champ } of lues) parLecture.set(lecture, (parLecture.get(lecture) ?? new Set()).add(champ));
  return Object.fromEntries([...parLecture].map(([lecture, champs]) => [lecture, [...champs].sort()]));
}

const cleDe = ({ lecture, champ, lecteur, a, ligne }: Omit<Lue, 'parent' | 'rang' | 'd'>) =>
  [lecture, champ, lecteur, a, ligne.id ?? ligne.dateBilan].join(' ');

/** Un appel qu'un retrait ferme, et ce que la personne y perd. */
interface Touche extends AppelDe {
  perdues: Set<string>;
}

/**
 * `relire` : ce qui est relu après chaque retrait. Tout, ou les seules lectures qu'il touche : sur PostgreSQL, une relecture
 * complète prend près de trois secondes, et celle du stockage JSON a déjà montré que les autres lectures ne perdent rien.
 */
export function suiteLecturesDAutrui(
  ouvrir: (donnees: Donnees) => Promise<BaseDeTest>,
  relire: 'tout' | 'touchées',
): void {
  describe('SEC-P0-A : ce qu’une personne lit d’une autre', () => {
    let base: BaseDeTest;
    let debut: Awaited<ReturnType<typeof toutLire>>;
    beforeAll(async () => {
      // Fermé par défaut, l'espace des organisations ne rend rien : il est ouvert ici pour être joué.
      vi.stubEnv('RUNAX_ORGANISATIONS', 'true');
      base = await ouvrir(donneesMarquees());
      debut = await toutLire(base, LE);
    }, 60_000);
    afterAll(async () => {
      vi.unstubAllEnvs();
      await base?.fermer();
    });

    it('chaque lecture montre exactement ce qui est écrit, et seulement à qui y a droit', () => {
      expect(debut.interdites).toEqual([]);
      const prevus = Object.entries(AUTRUI).map(([lecture, regles]) => [lecture, Object.keys(regles).sort()]);
      expect(champsLus(debut.lues)).toEqual(Object.fromEntries(prevus));
    });

    /** Les onze retraits, l'un après l'autre : ce que chacun laisse d'interdit, et ce qu'il ferme. */
    const retirerTout = async () => {
      const retraits = retraitsDe(debut.d, base.stockage, LE);
      const { partant } = sujetsDesRetraits(debut.d);
      const faits: { nom: string; interdites: string[]; perdues: Lue[] }[] = [];
      let avant = debut.lues;
      for (const [nom, retirer] of Object.entries(retraits)) {
        const fermees = FERMEES[nom]!;
        await retirer();
        const apres = await toutLire(base, LE, relire === 'tout' ? undefined : fermees);
        const relues = avant.filter((lue) => relire === 'tout' || fermees.includes(lue.lecture));
        const restent = new Set(apres.lues.map(cleDe));
        const perdues = relues.filter((lue) => !restent.has(cleDe(lue)) && lue.lecteur !== partant.id);
        faits.push({ nom, interdites: apres.interdites, perdues });
        avant = [...avant.filter((lue) => !relues.includes(lue)), ...apres.lues];
      }
      return faits;
    };
    let joues: ReturnType<typeof retirerTout> | undefined;
    const apresRetraits = () => (joues ??= retirerTout());

    it('un retrait ferme tout de suite chaque lecture qu’il touche', async () => {
      const faits = await apresRetraits();
      expect(faits.map(({ nom }) => nom)).toEqual(Object.keys(FERMEES));
      for (const { nom, interdites, perdues } of faits) {
        expect(interdites, nom).toEqual([]);
        expect(Object.keys(champsLus(perdues)).sort(), nom).toEqual([...FERMEES[nom]!].sort());
      }
    }, 120_000);

    it('une lecture demandée après la confirmation d’un retrait ne montre plus rien, même au milieu d’autres', async () => {
      const touches = new Map((await apresRetraits()).map(({ nom, perdues }) => [nom, touchesDe(perdues)]));
      const autre = await ouvrir(donneesMarquees());
      try {
        const marques = marquesDe(debut.d);
        const lire = async (t: Touche): Promise<string[]> => {
          const appel = appelsDe(t.lecture, t.lecteur, t.d, autre.stockage, LE)[t.rang]!;
          return autruiDans(await appel(), t, marques)
            .map(cleDe)
            .filter((cle) => t.perdues.has(cle));
        };
        const nommer = ({ lecture, lecteur }: Touche) => `${lecture} lu par ${lecteur}`;
        for (const [nom, retirer] of Object.entries(retraitsDe(debut.d, autre.stockage, LE))) {
          const appels = touches.get(nom) ?? [];
          expect(appels.length, nom).toBeGreaterThan(0);
          const avant = await Promise.all(appels.map(lire));
          expect(appels.filter((t, i) => new Set(avant[i]).size !== t.perdues.size).map(nommer), nom).toEqual([]);

          let confirme = false;
          const pendant: [Touche, number][] = [];
          const lectures = [0, 1, 2, 3].map(async (depart) => {
            for (let n = depart; !confirme; n += 1) {
              const touche = appels[n % appels.length]!;
              pendant.push([touche, new Set(await lire(touche)).size]);
            }
          });
          await retirer();
          confirme = true;
          const apres = await Promise.all(appels.map(lire));
          await Promise.all(lectures);

          expect(appels.filter((_, i) => apres[i]!.length > 0).map(nommer), nom).toEqual([]);
          // Une réponse croisée par le retrait est celle d'avant ou celle d'après, entière : jamais un mélange.
          expect(pendant.length, nom).toBeGreaterThan(0);
          const melangees = pendant.filter(([touche, vues]) => vues !== 0 && vues !== touche.perdues.size);
          expect(
            melangees.map(([touche]) => nommer(touche)),
            nom,
          ).toEqual([]);
        }
      } finally {
        await autre.fermer();
      }
    }, 120_000);
  });
}

function touchesDe(perdues: readonly Lue[]): Touche[] {
  const parAppel = new Map<string, Touche>();
  for (const lue of perdues) {
    const { lecture, lecteur, rang, d } = lue;
    const cle = [lecture, lecteur, rang].join(' ');
    if (!parAppel.has(cle)) parAppel.set(cle, { lecture, lecteur, rang, d, perdues: new Set() });
    parAppel.get(cle)!.perdues.add(cleDe(lue));
  }
  return [...parAppel.values()];
}
