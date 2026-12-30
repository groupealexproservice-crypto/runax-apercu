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
import { PERIODES_RECUPERATION } from '@/lib/domain/tendance-recuperation';
import type { Stockage } from '@/lib/serveur/depots';
import type { Donnees, SortieStockee } from '@/lib/serveur/modele';
import { abonnementDe } from '@/lib/serveur/abonnement';
import { bilansDesQuiz, quizPour } from '@/lib/serveur/academie';
import { empreinteAcces } from '@/lib/serveur/acces-coach';
import { avisDe, reglagesDe } from '@/lib/serveur/avis';
import { calendrierDe } from '@/lib/serveur/calendrier';
import { campagneParAdresse, catalogueCampagnes, mesCampagnes } from '@/lib/serveur/campagnes';
import { lirePasseport } from '@/lib/serveur/carriere';
import {
  adresseDuClub,
  catalogueClubs,
  gestionClub,
  lireInvitation,
  mesClubs,
  pageClub,
  quitterClub,
} from '@/lib/serveur/clubs';
import {
  athletesDeCoach,
  coachingDeAthlete,
  espaceCoachPour,
  estCoach,
  programmesPubliesPour,
  definirPartagesSuivi,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import { commentairesSuspendusDe } from '@/lib/serveur/commentaires-suspendus';
import { filCommunautaire, profilPublic, sortieCommunautaire, supprimerCommentaire } from '@/lib/serveur/communaute';
import {
  blocagesDe,
  bloquer,
  exporterDonnees,
  modifierProfil,
  politiqueAcceptee,
  profilDe,
  supprimerCompte,
} from '@/lib/serveur/comptes';
import { etatConnexions } from '@/lib/serveur/connexions';
import { consentementsDe, retirerConsentement } from '@/lib/serveur/consentements';
import { equipementDe } from '@/lib/serveur/equipement';
import { lireIntelligenceDe, memoireCoachDe } from '@/lib/serveur/intelligence';
import {
  definirPartage,
  journalDe,
  journalEtActivitesChargeDe,
  journalPourCoach,
  sortieDeJournal,
  sortiePourLecteur,
} from '@/lib/serveur/journal';
import { mesuresLabDe } from '@/lib/serveur/mesures-lab';
import { decisionsPourAuteur, mesuresSurMonProfil, signalementsDe } from '@/lib/serveur/moderation';
import { objectifDe, objectifsDe, objectifsDeLaSortie } from '@/lib/serveur/objectifs';
import { mesOrganisations, pageOrganisation, quitterOrganisation } from '@/lib/serveur/organisations';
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
import { planDe, plansDe, plansPourCoach } from '@/lib/serveur/plans-enregistres';
import { lirePeriodes, lireRecap, lireRecapPropose } from '@/lib/serveur/recap';
import { bilansDe, bilansPourCoach } from '@/lib/serveur/recuperation';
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
import { correspondantsDe, filPour, profilCoureurDe } from '@/lib/serveur/suivi';
import { lireTendance } from '@/lib/serveur/tendance-recuperation';
import { testsTerrainDe } from '@/lib/serveur/tests-terrain';
import { donneesDans, donneesMarquees, JETON, LE, marquesDe, sujetDe, type Donnee } from './sec-p0a-jeu';
import { AUTRUI, liensDe } from './sec-p0a-regles';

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

/** Toutes les lectures ouvertes à une personne connectée, par fichier de lib/serveur et par nom. */
export const LECTURES: Record<string, Appels> = {
  'abonnement.abonnementDe': ({ id, o }) => [() => abonnementDe(id, o)],
  'academie.bilansDesQuiz': ({ id, o }) => [
    () => bilansDesQuiz(id, o).then((bilan) => MODULES.map((m) => bilan(m.id))),
  ],
  'academie.quizPour': ({ id, o }) => MODULES.map((m) => () => quizPour(id, m.id, 'fr', o)),
  'acces-coach.empreinteAcces': ({ id, d, o }) => (d.affectations ?? []).map((a) => () => empreinteAcces(id, a.id, o)),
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
  'journal.journalPourCoach': ({ id, d, o }) => d.usagers.map((u) => () => journalPourCoach(id, u.id, o)),
  'journal.sortieDeJournal': ({ id, d, o }) => d.sorties.map((s) => () => sortieDeJournal(id, s.id, o)),
  'journal.sortiePourLecteur': ({ vue, id, d, o }) =>
    d.sorties.map((s) => () => sortiePourLecteur({ id, estAdmin: vue.estAdmin }, s.id, o)),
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
  'plans-enregistres.planDe': ({ id, d, o }) => (d.plans ?? []).map((p) => () => planDe(id, p.id, o)),
  'plans-enregistres.plansDe': ({ id, o }) => [() => plansDe(id, o)],
  'plans-enregistres.plansPourCoach': ({ id, d, o }) =>
    (d.affectations ?? []).map((a) => () => plansPourCoach(id, a.id, o)),
  'recap.lirePeriodes': ({ id, o }) => [() => lirePeriodes(id, o)],
  'recap.lireRecap': ({ id, o }) => PERIODES.map((periode) => () => lireRecap(id, periode, o)),
  'recap.lireRecapPropose': ({ id, o }) => [() => lireRecapPropose(id, o)],
  'recuperation.bilansDe': ({ id, o }) => [() => bilansDe(id, o)],
  'recuperation.bilansPourCoach': ({ id, d, o }) => d.usagers.map((u) => () => bilansPourCoach(id, u.id, o)),
  'second-facteur.etatSecondFacteur': ({ id, o }) => [() => etatSecondFacteur(id, o)],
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
  'suivi.correspondantsDe': ({ id, o }) => [() => correspondantsDe(id, o)],
  'suivi.filPour': ({ id, d, o }) => d.usagers.map((u) => () => filPour(id, u.id, o)),
  'suivi.profilCoureurDe': ({ id, o }) => [() => profilCoureurDe(id, o)],
  'tendance-recuperation.lireTendance': ({ id, o }) => PERIODES_RECUPERATION.map((n) => () => lireTendance(id, n, o)),
  'tests-terrain.testsTerrainDe': ({ id, o }) => [() => testsTerrainDe(id, o)],
};

/** Lectures ouvertes aussi sans compte. */
const POUR_TOUS = [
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

/** Une réponse a montré à cette personne une donnée d'une autre. */
export interface Lue extends Donnee {
  lecture: string;
  lecteur: string;
}

/** Une base de test en service, et son contenu tel qu'il est gardé. */
export interface BaseDeTest {
  stockage: Stockage;
  brut(): Promise<Donnees>;
  fermer(): Promise<void>;
}

/** Tout ce que chacun lit d'autrui, dans l'état présent de la base, et ce que les règles n'y permettent pas. */
async function toutLire(base: BaseDeTest, maintenant: Date): Promise<{ lues: Lue[]; interdites: string[] }> {
  const d = await base.brut();
  const marques = marquesDe(d);
  const liens = liensDe(d);
  const lues: Lue[] = [];
  // Une seule lecture de la base pour tous les appels : ouvrir une transaction pour chacun prendrait dix fois plus.
  await base.stockage.lire(async (depots) => {
    const stockage: Stockage = { ...base.stockage, lire: (action) => action(depots) };
    for (const [lecture, appels] of Object.entries(LECTURES)) {
      const lecteurs = d.usagers.map((u) => u.id);
      for (const lecteur of POUR_TOUS.includes(lecture) ? ['', ...lecteurs] : lecteurs) {
        const vue = { usagerId: lecteur === '' ? null : lecteur, estAdmin: false };
        for (const [i, appel] of appels({ id: lecteur, vue, d, o: { stockage, maintenant } }).entries()) {
          const sujet = lecture.endsWith('PourCoach') ? sujetDe(d, lecteurs[i] ?? '') : null;
          for (const donnee of donneesDans(await appel(), marques, sujet)) {
            if (donnee.a !== lecteur || donnee.champ === 'effacée') lues.push({ ...donnee, lecture, lecteur });
          }
        }
      }
    }
  });
  const interdites = lues
    .filter((lue) => !AUTRUI[lue.lecture]?.[lue.champ]?.(lue.lecteur, lue, liens))
    .map(
      ({ lecture, champ, lecteur, a, ligne }) => `${lecture} : ${champ} ${String(ligne.id)} de ${a} lu par ${lecteur}`,
    );
  return { lues, interdites: [...new Set(interdites)] };
}

/** Par lecture, les champs d'autrui qu'elle a montrés. */
export function champsLus(lues: readonly Lue[]): Record<string, string[]> {
  const parLecture = new Map<string, Set<string>>();
  for (const { lecture, champ } of lues) parLecture.set(lecture, (parLecture.get(lecture) ?? new Set()).add(champ));
  return Object.fromEntries([...parLecture].map(([lecture, champs]) => [lecture, [...champs].sort()]));
}

const cleDe = ({ lecture, champ, lecteur, a, ligne }: Lue) =>
  [lecture, champ, lecteur, a, ligne.id ?? ligne.dateBilan].join(' ');

/** Par geste de retrait, les lectures où au moins une personne perd aussitôt quelque chose d'une autre. */
const FERMEES: Record<string, string[]> = {
  'membre bloqué': [
    'avis.avisDe',
    'clubs.pageClub',
    'communaute.filCommunautaire',
    'communaute.profilPublic',
    'communaute.sortieCommunautaire',
    'social.classementChallenge',
    'sorties-club.pageSortieClub',
    'sorties-club.prochainesSortiesDe',
  ],
  'sortie redevenue privée': [
    'communaute.filCommunautaire',
    'communaute.profilPublic',
    'communaute.sortieCommunautaire',
    'comptes.exporterDonnees',
    'moderation.decisionsPourAuteur',
  ],
  'profil refermé': ['communaute.profilPublic'],
  'commentaire supprimé': ['communaute.sortieCommunautaire'],
  'historique refermé au coach': [
    'journal.journalPourCoach',
    'journal.sortiePourLecteur',
    'performance-lab.coursePourCoach',
    'performance-lab.testsPourCoach',
    'plans-enregistres.plansPourCoach',
    'recuperation.bilansPourCoach',
  ],
  'accord de récupération retiré': [
    'pilotage.alertesDesAthletes',
    'pilotage.postePourCoach',
    'recuperation.bilansPourCoach',
  ],
  'suivi terminé': [
    'coaching.athletesDeCoach',
    'coaching.coachingDeAthlete',
    'coaching.espaceCoachPour',
    'coaching.programmesPubliesPour',
    'journal.journalPourCoach',
    'journal.sortiePourLecteur',
    'performance-lab.selectionPourCoach',
    'performance-lab.testsPourCoach',
    'pilotage.alertesDesAthletes',
    'pilotage.postePourCoach',
    'plans-enregistres.plansPourCoach',
  ],
  'club quitté': [
    'clubs.catalogueClubs',
    'clubs.gestionClub',
    'clubs.mesClubs',
    'clubs.pageClub',
    'comptes.exporterDonnees',
    'social.challengesVisibles',
    'social.classementChallenge',
    'social.pageChallenge',
  ],
  'organisation quittée': ['organisations.mesOrganisations', 'organisations.pageOrganisation'],
  'compte supprimé': [
    'communaute.filCommunautaire',
    'communaute.sortieCommunautaire',
    'comptes.exporterDonnees',
    'organisations.pageOrganisation',
  ],
  'commentaires suspendus par une reprise': ['communaute.sortieCommunautaire', 'comptes.exporterDonnees'],
};

/**
 * `relireApres` : les retraits après lesquels tout est relu, et le dernier au moins. Sur PostgreSQL, deux suffisent : une
 * relecture complète y prend près de trois secondes.
 */
export function suiteLecturesDAutrui(
  ouvrir: (donnees: Donnees) => Promise<BaseDeTest>,
  relireApres: readonly string[] = Object.keys(FERMEES),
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

    it('un retrait ferme tout de suite chaque lecture qu’il touche', async () => {
      const options = { stockage: base.stockage, maintenant: LE };
      const { usagers, sorties, affectations = [], clubs = [] } = await base.brut();
      const [, , , athlete, membre, commentateur, , , auteur, , discret, partant] = usagers;
      const suivi = affectations.find((a) => a.statut === 'active');
      const enPlace = (s: SortieStockee) => s.commentaires.filter((c) => c.suspenduLe === null);
      const partagee = sorties.find((s) => s.auteurId === auteur?.id && enPlace(s).length === 3);
      const commentee = sorties.find((s) => s.commentaires.some((c) => c.auteurId === commentateur?.id && !s.masquee));
      const commentaire = commentee?.commentaires.find((c) => c.auteurId === commentateur?.id);
      if (!athlete || !membre || !auteur || !discret || !partant || !suivi || !partagee || !commentaire || !commentee) {
        throw new Error('Le jeu fictif a changé.');
      }
      const moi = { usagerId: commentateur!.id, estAdmin: false };
      const retraits: Record<string, () => Promise<unknown>> = {
        'membre bloqué': () => bloquer(membre.id, athlete.id, options),
        'sortie redevenue privée': () => definirPartage(auteur.id, partagee.id, 'prive', false, options),
        'profil refermé': () =>
          modifierProfil(discret.id, { pseudo: discret.pseudo, biographie: '', profilPublic: false }, options),
        'commentaire supprimé': () => supprimerCommentaire(moi, commentee.id, commentaire.id, options),
        'historique refermé au coach': () => definirPartagesSuivi(athlete.id, suivi.id, [], options),
        'accord de récupération retiré': () => retirerConsentement(athlete.id, 'recuperation', options),
        'suivi terminé': () => terminerMonCoaching(athlete.id, suivi.id, options),
        'club quitté': () => quitterClub(membre.id, clubs[0]!.id, options),
        'organisation quittée': () => quitterOrganisation(membre.id, 'organisation-fictive-2', options),
        'compte supprimé': () => supprimerCompte(partant.id, options),
        'commentaires suspendus par une reprise': () =>
          base.stockage.transaction((d) => d.sorties.suspendreCommentaires(LE.toISOString())),
      };
      expect(Object.keys(retraits)).toEqual(Object.keys(FERMEES));

      let avant = debut.lues;
      let attendues: string[] = [];
      for (const [nom, retirer] of Object.entries(retraits)) {
        await retirer();
        attendues.push(...(FERMEES[nom] ?? []));
        if (!relireApres.includes(nom)) continue;
        const { lues, interdites } = await toutLire(base, LE);
        expect(interdites, nom).toEqual([]);
        const restent = new Set(lues.map(cleDe));
        const perdues = avant.filter((lue) => !restent.has(cleDe(lue)) && lue.lecteur !== partant.id);
        expect(Object.keys(champsLus(perdues)).sort(), nom).toEqual([...new Set(attendues)].sort());
        attendues = [];
        avant = lues;
      }
      expect(attendues).toEqual([]);
    }, 120_000);
  });
}
