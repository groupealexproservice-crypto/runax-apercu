/**
 * Verdict SEC-P0-A : ce que chaque lecture du site montre d'une personne à une autre (docs/securite/acces-autrui.md).
 * Chaque texte d'un jeu fictif est remplacé par une marque unique ; chaque lecture est appelée pour chaque compte, sur
 * tous les objets de la base. Une marque retrouvée dans une réponse dit donc à qui est ce que la personne vient de lire.
 * Les règles ci-dessous sont écrites d'après les lignes gardées, sans appeler une seule règle du site.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MODULES } from '@/lib/domain/academie';
import type { Vue } from '@/lib/domain/communaute';
import type { CategoriePartage } from '@/lib/domain/partages-suivi';
import { CODES_ALERTE_SANTE } from '@/lib/domain/pilotage';
import { PERIODES_RECUPERATION } from '@/lib/domain/tendance-recuperation';
import type { Stockage } from '@/lib/serveur/depots';
import type {
  AlerteSuiviStockee,
  ChallengeStocke,
  ClubStocke,
  Donnees,
  EvenementSportifStocke,
  SortieStockee,
} from '@/lib/serveur/modele';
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
import { empreinteJeton } from '@/lib/serveur/sessions';
import { donneesCompletes } from './sec2-lectures-tiers';

/** Jeton d'invitation au club fictif : la base n'en garde que l'empreinte. */
const JETON = 'jeton-fictif-du-club';

type Ligne = Record<string, unknown>;

/** Textes marqués, par collection : la personne à qui ils sont, puis les champs. */
const TEXTES: Record<string, readonly [proprietaire: string, ...champs: string[]]> = {
  usagers: ['id', 'pseudo', 'prenom', 'biographie', 'courriel', 'courrielEnAttente'],
  jetons: ['usagerId', 'courrielARetablir'],
  courriels: ['usagerId', 'destinataire'],
  abonnements: ['usagerId', 'clientStripe', 'abonnementStripe'],
  sorties: ['auteurId', 'titre', 'notes', 'ressenti'],
  commentaires: ['auteurId', 'texte'],
  plans: ['usagerId', 'titre'],
  programmes: ['coachId', 'titre', 'contenu'],
  profils: ['usagerId', 'objectif', 'disponibilites', 'historique'],
  messagesCoach: ['auteurId', 'texte'],
  alertesSuivi: ['athleteId', 'detail'],
  rappelsEnvoyes: ['usagerId', 'motif'],
  bilansRecuperation: ['athleteId', 'note'],
  signalements: ['signaleParId', 'precision'],
  decisions: ['auteurId', 'explication', 'contestationTexte', 'reponse', 'ancienPseudo', 'anciennePresentation'],
  clubs: ['createurId', 'nom', 'description'],
  clubPublications: ['auteurId', 'texte'],
  challenges: ['createurId', 'titre', 'description'],
  evenementsSportifs: ['createurId', 'titre', 'lieu', 'description'],
  connexions: ['usagerId', 'compteExterne'],
  labProfils: ['usagerId', 'objectif'],
  labTests: ['usagerId', 'contexte'],
  labAvis: ['coachId', 'texte'],
  chaussures: ['usagerId', 'nom'],
  coachEchanges: ['usagerId', 'question', 'reponse'],
  objectifsCourse: ['usagerId', 'titre', 'note'],
  // Écrite sans compte : elle n'est à personne du site.
  demandesPartenariat: ['compte', 'entreprise', 'nom', 'courriel', 'message'],
  // Créée par l'équipe : son nom n'est à personne non plus.
  organisations: ['compte', 'nom'],
};
const ADRESSES = ['courriel', 'courrielEnAttente', 'courrielARetablir', 'destinataire'];
const MARQUE = /Q\d{4,}Q/gi;

/**
 * Santé, effort, heure de départ et dessin du parcours ne portent pas de marque : ils sont cherchés par leur nom dans la
 * réponse, et rendus à leur ligne par le texte marqué le plus proche, ou par leur valeur quand la lecture vise une personne.
 */
const VALEURS: Record<string, readonly [collection: string, champ: string, proprietaire: string]> = {
  fcMoyenne: ['sorties', 'fcMoyenne', 'auteurId'],
  fcMax: ['sorties', 'fcMax', 'auteurId'],
  rpe: ['sorties', 'rpe', 'auteurId'],
  debutLe: ['sorties', 'debutLe', 'auteurId'],
  traceGps: ['sorties', 'traceGps', 'auteurId'],
  metres: ['sorties', 'distanceM', 'auteurId'],
  fatigue: ['bilansRecuperation', 'fatigue', 'athleteId'],
  qualiteSommeil: ['bilansRecuperation', 'qualiteSommeil', 'athleteId'],
  sommeilMin: ['bilansRecuperation', 'sommeilMin', 'athleteId'],
  objectifS: ['labCourses', 'objectifS', 'usagerId'],
};

type Rangee = [collection: string, ligne: Ligne, parent: Ligne | null];

function rangees(donnees: Donnees): Rangee[] {
  const collections = donnees as unknown as Record<string, Ligne[] | undefined>;
  return Object.keys(TEXTES).flatMap((nom): Rangee[] =>
    nom === 'commentaires'
      ? (collections.sorties ?? []).flatMap((s) => (s.commentaires as Ligne[]).map((c): Rangee => [nom, c, s]))
      : (collections[nom] ?? []).map((ligne): Rangee => [nom, ligne, null]),
  );
}

/** Ce qu'un fichier importé donne en plus : la fréquence cardiaque, celle de chaque tour, et le dessin du parcours. */
const DU_FICHIER: Partial<SortieStockee> = {
  fcMoyenne: 151,
  fcMax: 183,
  tours: { v: 1, items: [{ distanceM: 1000, dureeS: 300, fcMoyenne: 150, cadence: 170 }] },
  traceGps: {
    v: 1,
    w: 1000,
    h: 600,
    pts: [
      [20, 20],
      [980, 580],
    ],
  },
};

/** Le jeu fictif complet, un club ouvert à tous et des sorties à venir en plus, chaque texte remplacé par une marque. */
export function donneesMarquees(): Donnees {
  const donnees = donneesCompletes();
  const { clubs = [], clubMembres = [], evenementsSportifs = [], challenges = [], sorties } = donnees;
  const [prive] = clubs;
  const [challenge] = challenges;
  const sortieDeClub = evenementsSportifs.find((e) => e.clubId === prive?.id);
  const courue = sorties.find((s) => s.origine === 'saisie' && clubMembres.some((m) => m.usagerId === s.auteurId));
  const createur = donnees.blocages[0]?.auteurId;
  if (!prive || !challenge || !sortieDeClub || !courue || !createur) throw new Error('Le jeu fictif a changé.');

  clubs.push({ ...prive, id: 'club-fictif-2', slug: 'club-fictif-public', acces: 'public', createurId: createur });
  clubMembres.push({ ...clubMembres[0]!, clubId: 'club-fictif-2', usagerId: createur });
  evenementsSportifs.push({ ...sortieDeClub, id: 'sortie-2', clubId: 'club-fictif-2', createurId: createur });
  for (const evenement of evenementsSportifs) Object.assign(evenement, { debutLe: '2027-01-10', annuleLe: null });
  donnees.evenementParticipants = donnees.evenementParticipants?.filter((p) => p.reponse !== 'non');
  Object.assign(courue, { partage: 'membres', partageLe: courue.creeLe, masquee: false, sport: 'course' });
  Object.assign(challenge, { debut: courue.date, fin: courue.date });
  const rejointLe = challenge.creeLe;
  donnees.challengeParticipants = clubMembres
    .filter((m) => m.clubId === prive.id)
    .map(({ usagerId }) => ({ challengeId: challenge.id, usagerId, rejointLe }));
  for (const invitation of donnees.clubInvitations ?? []) {
    const dates = { creeLe: '2026-12-27T09:00:00.000Z', expireLe: '2026-12-31T09:00:00.000Z' };
    Object.assign(invitation, { empreinte: empreinteJeton(JETON), ...dates });
  }
  for (const s of sorties) if (s.origine !== 'strava') Object.assign(s, { rpe: 6 });
  // Une fréquence cardiaque ne se garde que lue dans un fichier, avec l'accord « sante » de la personne.
  const { consentements = [] } = donnees;
  const accordSante = { type: 'sante' as const, version: consentements[0]!.version, langue: 'fr' as const };
  for (const { id, auteurId: usagerId, creeLe, ...s } of sorties) {
    if (s.origine !== 'fichier') continue;
    Object.assign(
      sorties.find((x) => x.id === id)!,
      DU_FICHIER,
    );
    if (consentements.some((c) => c.usagerId === usagerId && c.type === 'sante' && c.retireLe === null)) continue;
    consentements.push({ id: `accord-sante-${id}`, usagerId, ...accordSante, accordeLe: creeLe, retireLe: null });
  }
  for (const bilan of donnees.bilansRecuperation ?? [])
    Object.assign(bilan, { fatigue: 4, qualiteSommeil: 2, note: '' });

  // Avec les lignes du suivi, une semblable d'avant lui : le coach ne la lit que si l'athlète la montre. Et une alerte
  // de santé, qui dépend de l'accord.
  const suivi = donnees.affectations?.find((a) => a.statut === 'active');
  const { plans = [], labTests = [], bilansRecuperation = [], alertesSuivi = [] } = donnees;
  const avant = { affectationId: null };
  const seance = sorties.find((s) => s.auteurId === suivi?.athleteId && s.origine !== 'strava')!;
  const seule = { partage: 'prive' as const, partageLe: null, masquee: false, bravos: [], commentaires: [] };
  sorties.push({ ...seance, ...avant, ...seule, id: 'sortie-d-avant', date: '2026-01-05' });
  // Un fichier importé pendant le suivi : le coach en lit la séance, jamais la fréquence, le départ ni les notes.
  const depart = {
    debutLe: '2026-02-21T12:00:00.000Z',
    fuseau: 'America/Montreal',
    date: '2026-02-21',
    distanceM: 7300,
  };
  sorties.push({ ...seance, ...seule, ...DU_FICHIER, ...depart, id: 'sortie-du-fichier', origine: 'fichier' });
  for (const course of donnees.labCourses ?? []) Object.assign(course, avant);
  plans.push({ ...plans.find((p) => p.usagerId === suivi?.athleteId)!, ...avant, id: 'plan-d-avant' });
  labTests.push({ ...labTests[0]!, ...avant, id: 'test-d-avant' });
  bilansRecuperation.push({ ...bilansRecuperation[0]!, ...avant, dateBilan: '2026-01-02', sommeilMin: 431 });
  alertesSuivi.push({ ...alertesSuivi[0]!, id: 'alerte-de-sante', code: 'mots-cles' });

  // Deux décisions sur un commentaire : l'une sur une sortie fermée par un blocage, l'autre sur une sortie encore lisible.
  const surCommentaire = donnees.decisions?.find((x) => x.cibleType === 'commentaire');
  const deLAthlete = (c: { auteurId: string }) => c.auteurId === suivi?.athleteId;
  const lisible = sorties.find((s) => s.partage === 'membres' && !s.masquee && s.commentaires.some(deLAthlete));
  const commente = lisible?.commentaires.find(deLAthlete);
  if (!surCommentaire || !lisible || !commente) throw new Error('Le jeu fictif a changé.');
  const vise = { auteurId: commente.auteurId, cibleId: commente.id, sortieId: lisible.id };
  donnees.decisions?.push({ ...surCommentaire, ...vise, id: 'decision-lisible' });
  // Une sortie redevenue privée, avec le commentaire d'une autre personne, qui conteste la décision prise dessus.
  const contestee = donnees.decisions?.find((x) => x.cibleType === 'sortie' && x.contestation === 'ouverte');
  const dessous = { ...commente, id: 'commentaire-referme', masque: true };
  sorties.push({ ...lisible, ...seule, commentaires: [dessous], id: 'sortie-refermee' });
  const referme = { auteurId: commente.auteurId, cibleId: dessous.id, sortieId: 'sortie-refermee' };
  donnees.decisions?.push({ ...contestee!, ...referme, cibleType: 'commentaire', id: 'decision-contestee' });
  // Un signalement déjà fermé, sur un profil privé.
  const reserve = donnees.usagers.find((u) => !u.profilPublic && u.id !== suivi?.athleteId)!;
  const ferme = donnees.signalements.find((g) => g.statut === 'classe')!;
  const surProfil = { cibleType: 'membre' as const, cibleId: reserve.id, sortieId: null };
  donnees.signalements.push({ ...ferme, ...surProfil, id: 'signalement-ferme' });
  // Deux commentaires suspendus par une reprise, sur une sortie que tous lisent : un signalement encore ouvert vise l'un ;
  // l'autre n'a plus que son signalement fermé et une décision contestée.
  const suspendu = { ...commente, suspenduLe: '2026-12-26T15:00:00.000Z' };
  lisible.commentaires.push({ ...suspendu, id: 'suspendu-signale' }, { ...suspendu, id: 'suspendu-classe' });
  const ouvert = donnees.signalements.find((g) => g.cibleType === 'commentaire' && g.statut === 'ouvert')!;
  const surSuspendu = { cibleType: 'commentaire' as const, sortieId: lisible.id };
  donnees.signalements.push(
    { ...ouvert, ...surSuspendu, cibleId: 'suspendu-signale', id: 'signalement-suspendu-ouvert' },
    { ...ferme, ...surSuspendu, cibleId: 'suspendu-classe', id: 'signalement-suspendu-ferme' },
  );
  const surLui = { ...surSuspendu, auteurId: commente.auteurId, cibleId: 'suspendu-classe' };
  donnees.decisions?.push({ ...contestee!, ...surLui, id: 'decision-suspendue' });

  // Une organisation où chaque rôle est tenu, avec une invitation en cours, puis une autre fermée par l'équipe.
  const {
    organisations = [],
    organisationMembres = [],
    organisationInvitations = [],
    organisationGestes = [],
  } = donnees;
  const [, , , enSuivi, gestionnaire, administre, invitee, , , , , partant] = donnees.usagers.map(({ id }) => id);
  const [ouverte, fermee] = ['organisation-fictive-2', 'organisation-fictive-3'];
  const venue = { rejointLe: '2026-02-02T09:00:00.000Z', suspenduLe: null };
  organisations.push(
    { ...organisations[0]!, id: ouverte },
    { ...organisations[0]!, id: fermee, fermeeLe: '2026-12-01T09:00:00.000Z' },
  );
  organisationMembres.push(
    { organisationId: ouverte, usagerId: administre!, role: 'administration', ...venue },
    { organisationId: ouverte, usagerId: gestionnaire!, role: 'gestion', ...venue },
    { organisationId: ouverte, usagerId: enSuivi!, role: 'membre', ...venue },
    { organisationId: ouverte, usagerId: partant!, role: 'membre', ...venue },
    { organisationId: fermee, usagerId: administre!, role: 'administration', ...venue },
    { organisationId: fermee, usagerId: enSuivi!, role: 'membre', ...venue },
  );
  const invitation = { organisationId: ouverte, creeLe: '2026-12-27T09:00:00.000Z', role: 'membre' as const };
  organisationInvitations.push({ ...invitation, usagerId: invitee!, expireLe: '2027-01-10T09:00:00.000Z' });
  const parGestion = { ...invitation, geste: 'invitation' as const, acteurId: gestionnaire!, cibleId: invitee! };
  organisationGestes.push({ ...parGestion, id: 'geste-fictif-4' });

  let numero = 1000;
  for (const [collection, ligne] of rangees(donnees)) {
    for (const champ of TEXTES[collection]!.slice(1)) {
      if (typeof ligne[champ] !== 'string' || (collection === 'decisions' && ligne[champ] === '')) continue;
      const marque = `Q${(numero += 1)}Q`;
      ligne[champ] = ADRESSES.includes(champ) ? `${marque.toLowerCase()}@example.test` : marque;
      if (champ === 'pseudo')
        Object.assign(ligne, { pseudo: `test-${marque}`, pseudoNormalise: `test-${marque.toLowerCase()}` });
    }
  }
  return donnees;
}

/** Une donnée lue : sa collection et son champ, la personne à qui elle est, et sa ligne telle qu'elle est gardée. */
export interface Donnee {
  champ: string;
  a: string | null;
  ligne: Ligne;
  /** La sortie d'un commentaire. */
  parent: Ligne | null;
}

/** Ce que ces données gardent, par marque. */
export function marquesDe(donnees: Donnees): Map<string, Donnee> {
  const marques = new Map<string, Donnee>();
  for (const [collection, ligne, parent] of rangees(donnees)) {
    const [proprietaire, ...champs] = TEXTES[collection]!;
    for (const champ of champs) {
      const [marque] = String(ligne[champ] ?? '').match(MARQUE) ?? [];
      if (!marque) continue;
      const a = (ligne[proprietaire] as string | null | undefined) ?? null;
      marques.set(marque.toUpperCase(), { champ: `${collection}.${champ}`, a, ligne, parent });
    }
  }
  return marques;
}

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

/** Les liens entre les personnes, relus dans les lignes gardées. */
export function liensDe(d: Donnees) {
  const { clubMembres = [], affectations = [], partagesSuivi = [], consentements = [], clubs = [] } = d;
  const bloques = (l: string, a: string | null) =>
    d.blocages.some((b) => (b.auteurId === l && b.cibleId === a) || (b.auteurId === a && b.cibleId === l));
  const role = (club: string | null, qui: string | null) =>
    clubMembres.find((m) => m.clubId === club && m.usagerId === qui)?.role;
  const suivi = (coach: string | null, athlete: string | null) =>
    affectations.find((a) => a.statut === 'active' && a.coachId === coach && a.athleteId === athlete);
  return {
    d,
    bloques,
    role,
    suivi,
    club: (id: string | null) => clubs.find((c) => c.id === id && !c.masque),
    partagee: (l: string, s: SortieStockee) =>
      l !== '' && s.partage === 'membres' && !s.masquee && s.origine !== 'strava' && !bloques(l, s.auteurId),
    /** Écrit pendant leur suivi, ou d'avant et montré par l'athlète. */
    duSuivi: (l: string, { a, ligne }: Donnee, categorie?: CategoriePartage) => {
      const actif = suivi(l, a);
      const montree = partagesSuivi.some(
        (p) => p.affectationId === actif?.id && p.categorie === categorie && p.retireLe === null,
      );
      return actif !== undefined && (montree || ligne.affectationId === actif.id);
    },
    accord: (qui: string | null) =>
      consentements.find((c) => c.usagerId === qui && c.type === 'recuperation' && c.retireLe === null),
  };
}
type Liens = ReturnType<typeof liensDe>;

export type Regle = (lecteur: string, lue: Donnee, x: Liens) => boolean;
const un = <T>(ligne: unknown) => ligne as T;

const partagee: Regle = (l, m, x) => x.partagee(l, un<SortieStockee>(m.ligne));
const commentaire: Regle = (l, m, x) => {
  const sortie = un<SortieStockee>(m.parent);
  const lisible = m.ligne.masque === false && m.ligne.suspenduLe === null;
  return (sortie.auteurId === l || x.partagee(l, sortie)) && lisible && !x.bloques(l, m.a);
};
/** Le nom suit le contenu : l'auteur d'une sortie partagée, ou d'un commentaire qu'on peut lire. */
const nomAuFil: Regle = (l, m, x) =>
  x.d.sorties.some(
    (s) =>
      (s.auteurId === m.a && x.partagee(l, s)) ||
      s.commentaires.some((c) => c.auteurId === m.a && commentaire(l, { ...m, ligne: { ...c }, parent: { ...s } }, x)),
  );
const profil: Regle = (l, m, x) => l !== '' && m.ligne.profilPublic === true && !x.bloques(l, m.a);

const club: Regle = (l, { ligne, a }, x) => {
  const { id, acces, masque } = un<ClubStocke>(ligne);
  if (masque) return false;
  if (x.role(id, l) !== undefined) return true;
  return (acces === 'public' || (acces === 'membres' && l !== '')) && !x.bloques(l, a);
};
/** Une personne retirée d'un club en lit encore le nom, dans l'avis qui le lui dit. */
const clubOuRetrait: Regle = (l, m, x) =>
  club(l, m, x) ||
  (x.d.avis ?? []).some((avis) => avis.type === 'club-retrait' && avis.usagerId === l && avis.clubId === m.ligne.id);
const memeClub: Regle = (l, m, x) =>
  (x.d.clubMembres ?? []).some((moi) => moi.usagerId === l && x.role(moi.clubId, m.a) !== undefined) &&
  !x.bloques(l, m.a);
const publication: Regle = (l, m, x) => {
  const { clubId, masque } = un<{ clubId: string; masque: boolean }>(m.ligne);
  return x.role(clubId, l) !== undefined && !masque && !x.bloques(l, m.a);
};
/** Le créateur et les administrateurs lisent tous les membres et les personnes exclues, même en blocage. */
const gere: Regle = (l, m, x) =>
  (x.d.clubs ?? []).some(
    (c) =>
      !c.masque &&
      x.role(c.id, l) === 'admin' &&
      (x.role(c.id, m.a) !== undefined ||
        (x.d.clubExclusions ?? []).some((e) => e.clubId === c.id && e.usagerId === m.a)),
  );
const encadre: Regle = (l, { ligne }, x) => ['admin', 'animateur'].includes(x.role(un<ClubStocke>(ligne).id, l) ?? '');

const reponse = (l: string, evenementId: unknown, x: Liens) =>
  (x.d.evenementParticipants ?? []).find((p) => p.evenementId === evenementId && p.usagerId === l)?.reponse;
/** Un événement ouvert à tous, ou une sortie d'un club dont on est membre. Après un blocage, seule une réponse le garde. */
const evenement: Regle = (l, { ligne, a }, x) => {
  const { id, clubId, masque } = un<EvenementSportifStocke>(ligne);
  if (masque || l === '' || (x.bloques(l, a) && reponse(l, id, x) === undefined)) return false;
  return clubId === null || (x.club(clubId) !== undefined && x.role(clubId, l) !== undefined);
};
/** Sur la page d'un club ouvert à tous, une sortie à venir montre son titre et son jour, jamais son lieu. */
const evenementAnnonce: Regle = (l, m, x) => {
  const ou = x.club(un<EvenementSportifStocke>(m.ligne).clubId);
  if (evenement(l, m, x)) return true;
  return ou !== undefined && !x.bloques(l, m.a) && club(l, { ...m, a: ou.createurId, ligne: { ...ou } }, x);
};
const challenge: Regle = (l, { ligne, a }, x) => {
  const { id, clubId, masque } = un<ChallengeStocke>(ligne);
  const inscrit = (x.d.challengeParticipants ?? []).some((p) => p.challengeId === id && p.usagerId === l);
  if (masque || (x.bloques(l, a) && !inscrit)) return false;
  return clubId === null || (x.club(clubId) !== undefined && x.role(clubId, l) !== undefined);
};
const auClassement: Regle = (l, m, x) =>
  !x.bloques(l, m.a) &&
  (x.d.challenges ?? []).some(
    (c) =>
      challenge(l, { ...m, a: c.createurId, ligne: { ...c } }, x) &&
      (x.d.challengeParticipants ?? []).some((p) => p.challengeId === c.id && p.usagerId === m.a),
  );
const aRepondu: Regle = (l, m, x) =>
  !x.bloques(l, m.a) &&
  (x.d.evenementsSportifs ?? []).some(
    (e) => evenement(l, { ...m, a: e.createurId, ligne: { ...e } }, x) && reponse(m.a ?? '', e.id, x) !== undefined,
  );

const affectes = (l: string, a: string | null, x: Liens, statuts: readonly string[]) =>
  (x.d.affectations ?? []).filter(
    (s) =>
      statuts.includes(s.statut) && ((s.coachId === l && s.athleteId === a) || (s.athleteId === l && s.coachId === a)),
  );
const OUVERTES = ['proposee', 'active'];
const suiviOuvert: Regle = (l, m, x) => affectes(l, m.a, x, OUVERTES).length > 0;
const suiviActif: Regle = (l, m, x) => affectes(l, m.a, x, ['active']).length > 0;
/** Le fil reste aux deux personnes après la fin d'un suivi accepté. */
const suiviAccepte: Regle = (l, m, x) => affectes(l, m.a, x, ['active', 'terminee']).some((s) => s.repondueLe !== null);
const programme: Regle = (l, { ligne, a }, x) =>
  ligne.athleteId === l && ligne.statut === 'publie' && x.suivi(a, l) !== undefined;
const dansLeFil: Regle = (l, { ligne }) => ligne.athleteId === l || ligne.coachId === l;
const alerte: Regle = (l, m, x) => {
  const sante = CODES_ALERTE_SANTE.includes(un<AlerteSuiviStockee>(m.ligne).code);
  return x.duSuivi(l, m) && (!sante || m.ligne.consentementId === x.accord(m.a)?.id);
};
const avisRecu: Regle = (l, { ligne }) => ligne.athleteId === l && ligne.statut === 'publie';
const journal: Regle = (l, m, x) => m.ligne.origine !== 'strava' && x.duSuivi(l, m, 'journal');

const aBloque: Regle = (l, m, x) => x.d.blocages.some((b) => b.auteurId === l && b.cibleId === m.a);
/** L'export d'un compte : ses propres lignes, et le nom ou le texte d'autrui que ses pages montrent aussi. */
const nomDansLExport: Regle = (l, m, x) =>
  aBloque(l, m, x) ||
  affectes(l, m.a, x, ['proposee', 'active', 'refusee', 'terminee']).length > 0 ||
  x.d.sorties.some(
    (s) =>
      (s.auteurId === l &&
        s.commentaires.some(
          (c) => commentaire(l, { ...m, a: c.auteurId, ligne: { ...c }, parent: { ...s } }, x) && c.auteurId === m.a,
        )) ||
      (s.auteurId === m.a &&
        x.partagee(l, s) &&
        (s.bravos.includes(l) || s.commentaires.some((c) => c.auteurId === l))),
  );
const inscritAuChallenge: Regle = (l, { ligne }, x) =>
  (x.d.challengeParticipants ?? []).some((p) => p.challengeId === ligne.id && p.usagerId === l);
const aSaReponse: Regle = (l, { ligne }, x) => reponse(l, ligne.id, x) !== undefined;
const programmeRecu: Regle = (l, { ligne }) => ligne.athleteId === l && ligne.statut !== 'brouillon';
/** Le nom d'un club dont une ligne de la personne parle : adhésion, notification, retrait, sortie ou challenge. */
const clubConnu: Regle = (l, { ligne: { id } }, x) =>
  x.role(un<string>(id), l) !== undefined ||
  [...(x.d.avis ?? []), ...(x.d.clubExclusions ?? [])].some((y) => y.clubId === id && y.usagerId === l) ||
  (x.d.evenementsSportifs ?? []).some(
    (e) => e.clubId === id && (e.createurId === l || reponse(l, e.id, x) !== undefined),
  ) ||
  (x.d.challenges ?? []).some(
    (c) =>
      c.clubId === id &&
      (c.createurId === l || inscritAuChallenge(l, { champ: '', a: null, ligne: { ...c }, parent: null }, x)),
  );

const choisie: Regle = (l, m, x) =>
  x.suivi(l, m.a) !== undefined &&
  m.ligne.origine !== 'strava' &&
  (x.d.labSelection ?? []).some((s) => s.sortieId === m.ligne.id && s.usagerId === m.a);

const enCours = (i: { expireLe: string }) => i.expireLe > LE.toISOString();
/** Ses membres en lisent le nom, même suspendus ou après sa fermeture : ils peuvent la quitter. Une invitation en cours aussi. */
const sonOrganisation: Regle = (l, { ligne: { id, fermeeLe } }, x) =>
  (x.d.organisationMembres ?? []).some((y) => y.organisationId === id && y.usagerId === l) ||
  (fermeeLe === null &&
    (x.d.organisationInvitations ?? []).some((i) => i.organisationId === id && i.usagerId === l && enCours(i)));
const roleDans = (x: Liens, organisationId: unknown, qui: string | null) =>
  (x.d.organisationMembres ?? []).find(
    (y) => y.organisationId === organisationId && y.usagerId === qui && y.suspenduLe === null,
  )?.role;
const membreActif: Regle = (l, { ligne: { id, fermeeLe } }, x) => fermeeLe === null && roleDans(x, id, l) !== undefined;
/** Qui l'administre, pour chaque membre ; membres et personnes invitées, pour la gestion ; journal, pour l'administration. */
const dansLOrganisation: Regle = (l, m, x) =>
  (x.d.organisations ?? []).some((o) => {
    const [moi, lui] = [roleDans(x, o.id, l), roleDans(x, o.id, m.a)];
    if (o.fermeeLe !== null || moi === undefined) return false;
    if (lui === 'administration') return true;
    const ici = <T extends { organisationId: string }>(lignes: T[] = []) =>
      lignes.filter((y) => y.organisationId === o.id);
    const invitee = ici(x.d.organisationInvitations).some((i) => i.usagerId === m.a && enCours(i));
    if (moi !== 'membre' && (lui !== undefined || invitee)) return true;
    return moi === 'administration' && ici(x.d.organisationGestes).some((g) => [g.acteurId, g.cibleId].includes(m.a));
  });
/** Le nom d'une organisation dont une ligne de la personne parle : adhésion, invitation même finie, geste fait ou reçu. */
const organisationConnue: Regle = (l, { ligne: { id } }, x) =>
  [...(x.d.organisationMembres ?? []), ...(x.d.organisationInvitations ?? [])].some(
    (y) => y.organisationId === id && y.usagerId === l,
  ) || (x.d.organisationGestes ?? []).some((g) => g.organisationId === id && [g.acteurId, g.cibleId].includes(l));

const CLUB = { 'clubs.nom': club, 'clubs.description': club };
const SORTIE_DE_CLUB = {
  'evenementsSportifs.titre': evenement,
  'evenementsSportifs.lieu': evenement,
  'clubs.nom': club,
};
const EVENEMENT = {
  'evenementsSportifs.titre': evenement,
  'evenementsSportifs.lieu': evenement,
  'evenementsSportifs.description': evenement,
};
const JOURNAL = { 'sorties.titre': journal, 'sorties.rpe': journal, 'sorties.traceGps': journal };
const CHALLENGE = { 'challenges.titre': challenge, 'challenges.description': challenge };

/**
 * Ce que chaque lecture montre d'une autre personne, et la règle qui le permet. Une lecture absente ne montre rien de
 * personne d'autre.
 */
export const AUTRUI: Record<string, Record<string, Regle>> = {
  'avis.avisDe': { 'clubs.nom': clubOuRetrait, 'evenementsSportifs.titre': evenement },
  'calendrier.calendrierDe': SORTIE_DE_CLUB,
  'clubs.catalogueClubs': CLUB,
  'clubs.gestionClub': { 'usagers.pseudo': gere, 'clubs.nom': encadre, 'clubs.description': encadre },
  'clubs.lireInvitation': {
    'clubs.nom': (_l, { ligne }) => !ligne.masque,
    'clubs.description': (_l, { ligne }) => !ligne.masque,
  },
  'clubs.mesClubs': { 'clubs.nom': club },
  'clubs.pageClub': {
    ...CLUB,
    'usagers.pseudo': memeClub,
    'clubPublications.texte': publication,
    'challenges.titre': challenge,
    'evenementsSportifs.titre': evenementAnnonce,
    'evenementsSportifs.lieu': evenement,
  },
  'coaching.athletesDeCoach': { 'usagers.pseudo': suiviOuvert },
  'coaching.coachingDeAthlete': { 'usagers.pseudo': suiviOuvert },
  'coaching.espaceCoachPour': { 'usagers.pseudo': suiviActif },
  'coaching.programmesPubliesPour': {
    'usagers.pseudo': suiviActif,
    'programmes.titre': programme,
    'programmes.contenu': programme,
  },
  'communaute.filCommunautaire': { 'usagers.pseudo': nomAuFil, 'sorties.titre': partagee },
  'communaute.profilPublic': { 'usagers.pseudo': profil, 'usagers.biographie': profil, 'sorties.titre': partagee },
  'communaute.sortieCommunautaire': {
    'usagers.pseudo': nomAuFil,
    'sorties.titre': partagee,
    'sorties.notes': partagee,
    'commentaires.texte': commentaire,
  },
  'comptes.blocagesDe': { 'usagers.pseudo': aBloque },
  'comptes.exporterDonnees': {
    'usagers.pseudo': nomDansLExport,
    'commentaires.texte': (l, m, x) => m.parent?.auteurId === l && commentaire(l, m, x),
    'clubs.nom': clubConnu,
    'challenges.titre': inscritAuChallenge,
    'evenementsSportifs.titre': aSaReponse,
    'evenementsSportifs.lieu': aSaReponse,
    'organisations.nom': organisationConnue,
    'messagesCoach.texte': dansLeFil,
    'programmes.titre': programmeRecu,
    'programmes.contenu': programmeRecu,
    'labAvis.texte': avisRecu,
  },
  'journal.journalPourCoach': JOURNAL,
  'journal.sortiePourLecteur': JOURNAL,
  'moderation.decisionsPourAuteur': { 'sorties.titre': partagee },
  'organisations.mesOrganisations': { 'organisations.nom': sonOrganisation },
  'organisations.pageOrganisation': { 'organisations.nom': membreActif, 'usagers.pseudo': dansLOrganisation },
  'performance-lab.coursePourCoach': { 'labCourses.objectifS': (l, m, x) => x.duSuivi(l, m, 'objectif') },
  'performance-lab.lireLabDe': { 'labAvis.texte': avisRecu },
  'performance-lab.lireVuePerformanceDe': { 'labAvis.texte': avisRecu },
  'performance-lab.selectionPourCoach': { 'sorties.distanceM': choisie },
  'performance-lab.testsPourCoach': { 'labTests.contexte': (l, m, x) => x.duSuivi(l, m, 'tests') },
  'pilotage.alertesDesAthletes': { 'alertesSuivi.detail': alerte },
  'pilotage.postePourCoach': { 'alertesSuivi.detail': alerte },
  'plans-enregistres.plansPourCoach': { 'plans.titre': (l, m, x) => x.duSuivi(l, m, 'plans') },
  'recuperation.bilansPourCoach': {
    'bilansRecuperation.sommeilMin': (l, m, x) =>
      x.duSuivi(l, m, 'sommeil') && m.ligne.consentementId === x.accord(m.a)?.id,
  },
  'social.challengesVisibles': CHALLENGE,
  'social.classementChallenge': { 'usagers.pseudo': auClassement },
  'social.evenementsVisibles': EVENEMENT,
  'social.pageChallenge': CHALLENGE,
  'social.pageEvenement': EVENEMENT,
  'sorties-club.pageSortieClub': { ...EVENEMENT, 'clubs.nom': club, 'usagers.pseudo': aRepondu },
  'sorties-club.prochainesSortiesDe': SORTIE_DE_CLUB,
  'suivi.correspondantsDe': { 'usagers.pseudo': suiviAccepte },
  'suivi.filPour': { 'usagers.pseudo': suiviAccepte, 'messagesCoach.texte': dansLeFil },
};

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

/**
 * Les données d'autrui présentes dans une réponse. `sujet` : la personne demandée, pour une valeur sans texte à côté.
 * `autour` : les textes marqués des objets qui contiennent celui-ci.
 */
export function donneesDans(
  valeur: unknown,
  marques: Map<string, Donnee>,
  sujet: Sujet | null = null,
  autour: readonly Donnee[] = [],
): Donnee[] {
  if (typeof valeur === 'string') {
    // Une marque que la base ne garde plus : une donnée effacée que le site montrerait encore.
    const effacee = { champ: 'effacée', a: null, ligne: {}, parent: null };
    return (valeur.match(MARQUE) ?? []).map((marque) => marques.get(marque.toUpperCase()) ?? effacee);
  }
  if (valeur instanceof Map) return donneesDans([...valeur], marques, sujet, autour);
  if (Array.isArray(valeur)) return valeur.flatMap((contenu) => donneesDans(contenu, marques, sujet, autour));
  if (typeof valeur !== 'object' || valeur === null) return [];
  const textes = Object.values(valeur).filter((contenu) => typeof contenu === 'string');
  const voisines = [...textes.flatMap((texte) => donneesDans(texte, marques)), ...autour];
  return Object.entries(valeur).flatMap(([cle, contenu]) => {
    const [collection, champ] = VALEURS[cle] ?? [];
    const present = contenu !== null && contenu !== undefined && contenu !== '';
    if (!collection || !champ || !present) return donneesDans(contenu, marques, sujet, voisines);
    const voisine = voisines.find((donnee) => donnee.champ.startsWith(`${collection}.`));
    if (voisine) return [{ ...voisine, champ: `${collection}.${champ}` }];
    if (!sujet) return [];
    return [{ champ: `${collection}.${champ}`, a: sujet.id, ligne: sujet.ligne(cle, contenu), parent: null }];
  });
}

/** La personne qu'une lecture de coach vise, et ses lignes. */
interface Sujet {
  id: string;
  ligne: (cle: string, valeur: unknown) => Ligne;
}

function sujetDe(donnees: Donnees, id: string): Sujet {
  const collections = donnees as unknown as Record<string, Ligne[] | undefined>;
  return {
    id,
    ligne: (cle, valeur) => {
      const [collection = '', champ = '', proprietaire = ''] = VALEURS[cle] ?? [];
      return collections[collection]?.find((ligne) => ligne[champ] === valeur && ligne[proprietaire] === id) ?? {};
    },
  };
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

export const LE = new Date('2026-12-28T15:00:00.000Z');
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
