/**
 * Le jeu marqué de SEC-P0-A (docs/securite/acces-autrui.md) : chaque texte d'une base fictive est remplacé par une marque
 * unique. Une marque retrouvée dans une réponse dit donc à qui est ce que la personne vient de lire.
 *
 * Aucune lecture du site n'est importée ici : les suites (tests/partages/sec-p0a-lectures.ts, sec-p0a-equipe.ts) et les
 * parcours HTTP (tests/e2e/sec-p0a-pages.spec.ts) partent du même jeu.
 */
import { CATEGORIES_PARTAGE } from '@/lib/domain/partages-suivi';
import type { Donnees, SortieStockee } from '@/lib/serveur/modele';
import { empreinteJeton } from '@/lib/serveur/sessions';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';

/** Instant où les suites lisent. */
export const LE = new Date('2026-12-28T15:00:00.000Z');

/** Jeton d'invitation au club fictif : la base n'en garde que l'empreinte. */
export const JETON = 'jeton-fictif-du-club'.padEnd(43, '-');

export type Ligne = Record<string, unknown>;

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
  labRapports: ['usagerId', 'titre', 'note'],
  labComparaisons: ['usagerId', 'note'],
  chaussures: ['usagerId', 'nom'],
  coachEchanges: ['usagerId', 'question', 'reponse'],
  objectifsCourse: ['usagerId', 'titre', 'note'],
  // Écrite sans compte : elle n'est à personne du site.
  demandesPartenariat: ['compte', 'entreprise', 'nom', 'courriel', 'message'],
  // Créée par l'équipe : son nom n'est à personne non plus.
  organisations: ['compte', 'nom'],
  ajustementsAllure: ['coachId', 'raison'],
  strategiesCourse: ['usagerId', 'nom'],
  repetitionsCourse: ['usagerId', 'ravitaillement', 'bilan'],
  facturesAbonnement: ['usagerId'],
  remboursementsAbonnement: ['usagerId', 'motif'],
  relancesPaiement: ['usagerId'],
};
const ADRESSES = ['courriel', 'courrielEnAttente', 'courrielARetablir', 'destinataire'];
/** Dix chiffres : assez pour qu'aucun identifiant tiré au hasard par le site ne ressemble à une marque. */
export const MARQUE = /Q\d{10}Q/gi;

/**
 * Santé, effort, heure de départ et dessin du parcours ne portent pas de marque : ils sont cherchés par leur nom dans la
 * réponse, et rendus à leur ligne par le texte marqué le plus proche, ou par leur valeur quand la lecture vise une personne.
 */
export const VALEURS: Record<string, readonly [collection: string, champ: string, proprietaire: string]> = {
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
  // Les deux performances d'une demande lue par le coach : chacune est un objet qui porte sa distance.
  demandee: ['referencesAllure', 'distanceM', 'usagerId'],
  enVigueur: ['referencesAllure', 'distanceM', 'usagerId'],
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

/** Le jeu fictif, avec de quoi remplir chaque lecture d'un coach : partages, accord, laboratoire et classement. */
export function donneesCompletes(graine = 5): Donnees {
  const donnees = genererDonneesFictives(graine);
  const { affectations = [], consentements = [], bilansRecuperation = [], alertesSuivi = [] } = donnees;
  const suivi = affectations.find((a) => a.statut === 'active');
  if (!suivi) throw new Error('Le jeu fictif n’a plus de suivi actif.');
  const { athleteId, coachId } = suivi;
  const accord = consentements.find(
    (c) => c.usagerId === athleteId && c.type === 'recuperation' && c.retireLe === null,
  );
  const seance = donnees.sorties.find((s) => s.auteurId === athleteId && s.origine !== 'strava');
  const partagee = donnees.sorties.find((s) => s.partage === 'membres' && !s.masquee && s.origine !== 'strava');
  if (!accord || !seance || !partagee) throw new Error('Le jeu fictif n’a plus de quoi remplir les lectures.');
  const quand = suivi.repondueLe ?? suivi.proposeeLe;
  const duSuivi = { affectationId: suivi.id };
  for (const bilan of bilansRecuperation) Object.assign(bilan, duSuivi, { sommeilMin: 430, consentementId: accord.id });
  for (const alerte of alertesSuivi) Object.assign(alerte, duSuivi, { consentementId: accord.id });
  for (const avis of donnees.labAvis ?? []) Object.assign(avis, duSuivi, { athleteId, coachId });
  for (const test of donnees.labTests ?? []) Object.assign(test, duSuivi, { usagerId: athleteId });
  for (const course of donnees.labCourses ?? []) Object.assign(course, duSuivi, { usagerId: athleteId });
  for (const rapport of donnees.labRapports ?? []) Object.assign(rapport, { usagerId: athleteId });
  for (const partage of donnees.labRapportsPartages ?? []) {
    Object.assign(partage, duSuivi, { usagerId: athleteId, retireLe: null });
  }
  donnees.labSelection = [{ usagerId: athleteId, sortieId: seance.id }];
  donnees.partagesSuivi = CATEGORIES_PARTAGE.map((categorie) => ({
    id: `sec2-partage-${categorie}`,
    usagerId: athleteId,
    ...duSuivi,
    categorie,
    accordeLe: quand,
    retireLe: null,
  }));
  for (const c of donnees.challenges ?? []) Object.assign(c, { debut: partagee.date, fin: partagee.date });
  for (const { id } of donnees.challenges ?? []) {
    donnees.challengeParticipants?.push({ challengeId: id, usagerId: partagee.auteurId, rejointLe: quand });
  }
  return donnees;
}

/**
 * Le jeu fictif complet, un club ouvert à tous et des sorties à venir en plus, chaque texte remplacé par une marque.
 * `completer` y ajoute des lignes juste avant : elles sont marquées aussi.
 */
export function donneesMarquees(completer: (donnees: Donnees) => void = () => undefined): Donnees {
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
  // Deux rapports du laboratoire montrés au coach ; un gardé pour soi, un repris, un montré pendant un suivi terminé.
  const { labRapports = [], labRapportsPartages = [] } = donnees;
  const [rapport, montre] = [labRapports[0]!, labRapportsPartages[0]!];
  for (const [id, partage] of Object.entries({
    'rapport-montre': {},
    'rapport-garde': null,
    'rapport-repris': { retireLe: '2026-12-27T15:00:00.000Z' },
    'rapport-d-un-ancien-suivi': { affectationId: 'suivi-termine' },
  })) {
    labRapports.push({ ...rapport, id });
    if (partage) labRapportsPartages.push({ ...montre, ...partage, id: `partage-${id}`, rapportId: id });
  }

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
  completer(donnees);

  let numero = 1_000_000_000;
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
    // Les mètres d'une répétition sont ceux d'un plan (sec-p0a-nombres.ts les suit), pas la distance d'une sortie.
    const [collection, champ] = 'phase' in valeur ? [] : (VALEURS[cle] ?? []);
    const present = contenu !== null && contenu !== undefined && contenu !== '';
    if (!collection || !champ || !present) return donneesDans(contenu, marques, sujet, voisines);
    const voisine = voisines.find((donnee) => donnee.champ.startsWith(`${collection}.`));
    if (voisine) return [{ ...voisine, champ: `${collection}.${champ}` }];
    if (!sujet) return [];
    return [{ champ: `${collection}.${champ}`, a: sujet.id, ligne: sujet.ligne(cle, contenu), parent: null }];
  });
}

/** La personne qu'une lecture de coach vise, et ses lignes. */
export interface Sujet {
  id: string;
  ligne: (cle: string, valeur: unknown) => Ligne;
}

export function sujetDe(donnees: Donnees, id: string): Sujet {
  const collections = donnees as unknown as Record<string, Ligne[] | undefined>;
  return {
    id,
    ligne: (cle, valeur) => {
      const [collection = '', champ = '', proprietaire = ''] = VALEURS[cle] ?? [];
      // Une performance entière se retrouve par son champ.
      const cherchee = valeur instanceof Object && champ in valeur ? (valeur as Ligne)[champ] : valeur;
      return collections[collection]?.find((ligne) => ligne[champ] === cherchee && ligne[proprietaire] === id) ?? {};
    },
  };
}
