import { randomUUID } from 'node:crypto';
import {
  classementDistance,
  DESCRIPTION_SOCIALE_MAX,
  NOM_SOCIAL_MAX,
  reprendNomDuSite,
  validerDescriptionSociale,
  validerNomSocial,
} from '@/lib/domain/social';
import { estDateIso } from '@/lib/domain/validation';
import {
  ErreurConflit,
  maintenantDe,
  stockageDe,
  type Depots,
  type OptionsLecture,
  type OptionsStockage,
} from './depots';
import { ErreurMetier } from './erreurs';
import type { ChallengeStocke, ClubStocke, EvenementSportifStocke } from './modele';

type ChampNom = 'nom' | 'titre' | 'lieu';
const CLE_LONGUEUR = { nom: 'social.nameLength', titre: 'social.titleLength', lieu: 'social.placeLength' } as const;

/** Nom, titre ou lieu nettoyé ; sinon un refus traduit (longueur, ou nom du site repris). */
function nomSocial(brut: string, champ: ChampNom): string {
  const resultat = validerNomSocial(brut, champ);
  if (resultat.ok) return resultat.valeur;
  if (champ !== 'lieu' && reprendNomDuSite(brut)) throw ErreurMetier.traduite('social.nameReserved');
  throw ErreurMetier.traduite(CLE_LONGUEUR[champ], { max: NOM_SOCIAL_MAX });
}

function descriptionSociale(brut: string): string {
  const resultat = validerDescriptionSociale(brut);
  if (!resultat.ok) throw ErreurMetier.traduite('social.descriptionLength', { max: DESCRIPTION_SOCIALE_MAX });
  return resultat.valeur;
}

/**
 * Seul un compte à l'adresse confirmée crée un club, un challenge ou un événement : un compte jetable ne peut pas
 * remplir la communauté de contenus (verrou posé sur le compte jusqu'à la fin de la transaction).
 */
async function verifierCreateur(d: Depots, usagerId: string): Promise<void> {
  if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('social.accountMissing');
  const usager = await d.usagers.parId(usagerId);
  if (!usager) throw ErreurMetier.traduite('social.accountMissing');
  if (usager.courrielVerifieLe === null) throw ErreurMetier.traduite('social.emailUnconfirmed');
}

/** Ce qui ouvre un contenu à une personne ; `club` : celui d'un challenge réservé, null sinon. */
interface Acces {
  /** Personnes qu'elle bloque ou qui la bloquent. */
  bloques: ReadonlySet<string>;
  /** Elle en est déjà : membre du club, ou inscrite au challenge ou à l'événement. */
  participe: boolean;
  club: { masque: boolean; membre: boolean } | null;
}

/**
 * Règle commune aux listes, aux pages, aux inscriptions et aux signalements : rien de masqué, rien de créé par une
 * personne bloquée, et un challenge de club seulement pour ses membres. Après un blocage, une personne déjà inscrite
 * garde la page : c'est là qu'elle peut partir.
 */
function estOuvert(contenu: { masque: boolean; createurId: string; clubId?: string | null }, acces: Acces): boolean {
  if (contenu.masque) return false;
  if (acces.bloques.has(contenu.createurId) && !acces.participe) return false;
  return !contenu.clubId || (acces.club !== null && acces.club.membre && !acces.club.masque);
}

/** Clubs qu'une personne peut voir (estOuvert). */
export async function clubsVisibles(lecteurId: string, options?: OptionsStockage): Promise<ClubStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const bloques = await idsBloques(d, lecteurId);
    const miens = new Set((await d.social.clubsDuMembre(lecteurId)).map((membre) => membre.clubId));
    return (await d.social.clubs()).filter((club) =>
      estOuvert(club, { bloques, participe: miens.has(club.id), club: null }),
    );
  });
}

export async function creerClub(
  usagerId: string,
  nomBrut: string,
  descriptionBrute: string,
  options?: OptionsStockage,
): Promise<string> {
  const nom = nomSocial(nomBrut, 'nom');
  const description = descriptionSociale(descriptionBrute);
  const id = randomUUID();
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await verifierCreateur(d, usagerId);
    await d.social.insererClub({
      id,
      nom,
      description,
      createurId: usagerId,
      creeLe: maintenant,
      masque: false,
    });
    await d.social.ajouterMembre({ clubId: id, usagerId, role: 'admin', rejointLe: maintenant });
  });
  return id;
}

export async function rejoindreClub(usagerId: string, clubId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    // Le verrou range adhésions et départs l'un après l'autre : un club ne se vide pas pendant qu'on le rejoint.
    await d.social.club(clubId, { verrouiller: true });
    // Ni masqué, ni créé par une personne bloquée : sinon « pas disponible », sans dire pourquoi.
    if (!(await contenuSocialVisible(d, usagerId, 'club', clubId)))
      throw ErreurMetier.traduite('social.clubUnavailable');
    if (await d.social.membre(clubId, usagerId)) throw ErreurMetier.traduite('social.clubAlreadyMember');
    try {
      await d.social.ajouterMembre({
        clubId,
        usagerId,
        role: 'membre',
        rejointLe: maintenantDe(options).toISOString(),
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit) throw ErreurMetier.traduite('social.clubAlreadyMember');
      throw erreur;
    }
  });
}

/**
 * La page d'un contenu, pour la personne qui vient de le quitter : encore ouverte, fermée pour elle (son créateur la
 * bloque, ou elle le bloque), ou disparue avec le club dont elle était le seul membre.
 */
export type PageApresDepart = 'ouverte' | 'fermee' | 'supprimee';

async function pageApresDepart(d: Depots, usagerId: string, type: TypeSocial, id: string): Promise<PageApresDepart> {
  return (await contenuSocialVisible(d, usagerId, type, id)) ? 'ouverte' : 'fermee';
}

export async function quitterClub(
  usagerId: string,
  clubId: string,
  options?: OptionsStockage,
): Promise<PageApresDepart> {
  return stockageDe(options).transaction(async (d) => {
    await d.social.club(clubId, { verrouiller: true });
    const membre = await d.social.membre(clubId, usagerId);
    if (!membre) throw ErreurMetier.traduite('social.clubNotMember');
    const supprime = await partirDuClub(d, clubId, usagerId);
    if (supprime === null) return pageApresDepart(d, usagerId, 'club', clubId);
    await d.signalements.marquerCiblesSupprimees(supprime);
    return 'supprimee';
  });
}

/** Clubs et challenges retirés avec un départ, pour marquer leurs signalements. */
export interface RetraitsSociaux {
  clubs: string[];
  challenges: string[];
  evenements: string[];
}

/**
 * Départ d'un membre, qui quitte le club ou supprime son compte. Le club garde un responsable : si le créateur ou le
 * dernier administrateur part, le club passe au membre le plus ancien (date d'adhésion, puis ordre d'ajout), qui en
 * devient le créateur et un administrateur. Un club sans autre membre est retiré, avec ses challenges. Ces challenges
 * sont réservés aux membres : la personne qui part n'y participe plus. Le club est verrouillé : deux départs simultanés
 * se suivent. Renvoie ce qui a été retiré, ou null.
 */
export async function partirDuClub(d: Depots, clubId: string, usagerId: string): Promise<RetraitsSociaux | null> {
  const club = await d.social.club(clubId, { verrouiller: true });
  const membres = await d.social.membres(clubId);
  const moi = membres.find((membre) => membre.usagerId === usagerId);
  const autres = membres
    .map((membre, rang) => ({ membre, rang }))
    .filter(({ membre }) => membre.usagerId !== usagerId)
    .sort((a, b) => a.membre.rejointLe.localeCompare(b.membre.rejointLe) || a.rang - b.rang)
    .map(({ membre }) => membre);
  if (!club) {
    await d.social.retirerMembre(clubId, usagerId);
    return null;
  }
  if (autres.length === 0) return retirerClub(d, clubId);
  await d.social.retirerParticipationsDuClub(clubId, usagerId);
  await d.social.retirerMembre(clubId, usagerId);
  const dernierAdmin = moi?.role === 'admin' && !autres.some((membre) => membre.role === 'admin');
  const heritier = autres[0];
  if ((club.createurId === usagerId || dernierAdmin) && heritier) await d.social.confierClub(clubId, heritier.usagerId);
  return null;
}

/** Retire un club avec ses membres, ses challenges et leurs participants. */
async function retirerClub(d: Depots, clubId: string): Promise<RetraitsSociaux> {
  const challenges = (await d.social.challenges()).filter((challenge) => challenge.clubId === clubId);
  await d.social.supprimerClub(clubId);
  return { clubs: [clubId], challenges: challenges.map((challenge) => challenge.id), evenements: [] };
}

/**
 * Suppression d'un compte, ses clubs : chacun suit la règle de départ (partirDuClub), même si la personne l'a créé sans
 * en être membre. Un club masqué par l'équipe n'est transmis à personne : il part avec la personne qui l'a créé, comme
 * la décision qui le masque. Renvoie ce qui est retiré, pour marquer les signalements visant ces contenus.
 *
 * À appeler avant de verrouiller le compte : les clubs se verrouillent d'abord, toujours dans le même ordre, pour que
 * deux suppressions simultanées dans un même club se suivent au lieu de se bloquer.
 */
export async function quitterClubsAvantSuppression(d: Depots, usagerId: string): Promise<RetraitsSociaux> {
  const retraits: RetraitsSociaux = { clubs: [], challenges: [], evenements: [] };
  const ids = new Set([
    ...(await d.social.clubsDuMembre(usagerId)).map((membre) => membre.clubId),
    ...(await d.social.clubs()).filter((club) => club.createurId === usagerId).map((club) => club.id),
  ]);
  for (const id of [...ids].sort()) {
    const club = await d.social.club(id, { verrouiller: true });
    if (!club) continue;
    const seul = club.masque && club.createurId === usagerId;
    const retrait = seul ? await retirerClub(d, id) : await partirDuClub(d, id, usagerId);
    retraits.clubs.push(...(retrait?.clubs ?? []));
    retraits.challenges.push(...(retrait?.challenges ?? []));
  }
  return retraits;
}

/** Suppression d'un compte, le reste : ses challenges, ses événements et ses inscriptions. Renvoie ce qui est retiré. */
export async function retirerSocialDe(d: Depots, usagerId: string): Promise<RetraitsSociaux> {
  const retraits: RetraitsSociaux = {
    clubs: [],
    challenges: (await d.social.challenges()).filter((c) => c.createurId === usagerId).map((c) => c.id),
    evenements: (await d.social.evenements()).filter((e) => e.createurId === usagerId).map((e) => e.id),
  };
  await d.social.supprimerDe(usagerId);
  return retraits;
}

async function clubMasque(
  d: { social: { club(id: string): Promise<{ masque: boolean } | null> } },
  clubId: string | null,
) {
  if (!clubId) return false;
  const club = await d.social.club(clubId);
  return !club || club.masque;
}

/** Challenges qu'une personne peut voir (estOuvert) : un challenge de club seulement si elle en est membre. */
export async function challengesVisibles(lecteurId: string, options?: OptionsStockage): Promise<ChallengeStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const bloques = await idsBloques(d, lecteurId);
    const mesClubs = new Set((await d.social.clubsDuMembre(lecteurId)).map((membre) => membre.clubId));
    const miens = new Set((await d.social.participationsChallengesDe(lecteurId)).map((p) => p.challengeId));
    const clubs = new Map(
      (await d.social.clubs()).map((club) => [club.id, { masque: club.masque, membre: mesClubs.has(club.id) }]),
    );
    return (await d.social.challenges()).filter((challenge) =>
      estOuvert(challenge, {
        bloques,
        participe: miens.has(challenge.id),
        club: clubs.get(challenge.clubId ?? '') ?? null,
      }),
    );
  });
}

export async function creerChallenge(
  usagerId: string,
  saisie: { titre: string; description: string; debut: string; fin: string; clubId: string },
  options?: OptionsStockage,
): Promise<string> {
  const titre = nomSocial(saisie.titre, 'titre');
  const description = descriptionSociale(saisie.description);
  if (!estDateIso(saisie.debut) || !estDateIso(saisie.fin) || saisie.fin < saisie.debut) {
    throw ErreurMetier.traduite('social.periodInvalid');
  }
  const id = randomUUID();
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    // Le club d'abord, puis le compte : le même ordre que la suppression d'un compte.
    const club = saisie.clubId === '' ? null : await d.social.club(saisie.clubId, { verrouiller: true });
    await verifierCreateur(d, usagerId);
    if (saisie.clubId !== '' && (!club || club.masque || !(await d.social.membre(saisie.clubId, usagerId)))) {
      throw ErreurMetier.traduite('social.challengeClubRequired');
    }
    await d.social.insererChallenge({
      id,
      clubId: saisie.clubId === '' ? null : saisie.clubId,
      titre,
      description,
      debut: saisie.debut,
      fin: saisie.fin,
      createurId: usagerId,
      creeLe: maintenant,
      masque: false,
    });
    await d.social.ajouterParticipantChallenge({ challengeId: id, usagerId, rejointLe: maintenant });
  });
  return id;
}

export async function rejoindreChallenge(
  usagerId: string,
  challengeId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    // Le club d'abord, comme pour créer un challenge : un départ en cours se termine avant, et ferme l'inscription.
    const clubId = (await d.social.challenge(challengeId))?.clubId ?? null;
    if (clubId !== null) await d.social.club(clubId, { verrouiller: true });
    const challenge = await d.social.challenge(challengeId, { verrouiller: true });
    if (
      !challenge ||
      challenge.masque ||
      (await clubMasque(d, challenge.clubId)) ||
      (await idsBloques(d, usagerId)).has(challenge.createurId)
    ) {
      throw ErreurMetier.traduite('social.challengeUnavailable');
    }
    if (challenge.clubId) {
      const membre = await d.social.membre(challenge.clubId, usagerId);
      if (!membre) throw ErreurMetier.traduite('social.challengeMembersOnly');
    }
    try {
      await d.social.ajouterParticipantChallenge({
        challengeId,
        usagerId,
        rejointLe: maintenantDe(options).toISOString(),
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit) throw ErreurMetier.traduite('social.challengeAlreadyIn');
      throw erreur;
    }
  });
}

export async function quitterChallenge(
  usagerId: string,
  challengeId: string,
  options?: OptionsStockage,
): Promise<PageApresDepart> {
  return stockageDe(options).transaction(async (d) => {
    const participants = await d.social.participantsChallenge(challengeId);
    if (!participants.some((p) => p.usagerId === usagerId)) throw ErreurMetier.traduite('social.challengeNotIn');
    await d.social.retirerParticipantChallenge(challengeId, usagerId);
    return pageApresDepart(d, usagerId, 'challenge', challengeId);
  });
}

/** Événements qu'une personne peut voir (estOuvert). */
export async function evenementsVisibles(
  lecteurId: string,
  options?: OptionsStockage,
): Promise<EvenementSportifStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const bloques = await idsBloques(d, lecteurId);
    const miens = new Set((await d.social.participationsEvenementsDe(lecteurId)).map((p) => p.evenementId));
    return (await d.social.evenements()).filter((evenement) =>
      estOuvert(evenement, { bloques, participe: miens.has(evenement.id), club: null }),
    );
  });
}

export async function creerEvenement(
  usagerId: string,
  saisie: { titre: string; lieu: string; debutLe: string; description: string },
  options?: OptionsStockage,
): Promise<string> {
  const titre = nomSocial(saisie.titre, 'titre');
  const lieu = nomSocial(saisie.lieu, 'lieu');
  const description = descriptionSociale(saisie.description);
  if (!estDateIso(saisie.debutLe)) throw ErreurMetier.traduite('social.dateInvalid');
  const id = randomUUID();
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await verifierCreateur(d, usagerId);
    await d.social.insererEvenement({
      id,
      titre,
      lieu,
      debutLe: saisie.debutLe,
      description,
      createurId: usagerId,
      creeLe: maintenant,
      masque: false,
    });
    await d.social.ajouterParticipantEvenement({ evenementId: id, usagerId, rejointLe: maintenant });
  });
  return id;
}

export async function rejoindreEvenement(
  usagerId: string,
  evenementId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await d.social.evenement(evenementId, { verrouiller: true });
    if (!(await contenuSocialVisible(d, usagerId, 'evenement', evenementId))) {
      throw ErreurMetier.traduite('social.eventUnavailable');
    }
    try {
      await d.social.ajouterParticipantEvenement({
        evenementId,
        usagerId,
        rejointLe: maintenantDe(options).toISOString(),
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit) throw ErreurMetier.traduite('social.eventAlreadyIn');
      throw erreur;
    }
  });
}

export async function quitterEvenement(
  usagerId: string,
  evenementId: string,
  options?: OptionsStockage,
): Promise<PageApresDepart> {
  return stockageDe(options).transaction(async (d) => {
    const participants = await d.social.participantsEvenement(evenementId);
    if (!participants.some((p) => p.usagerId === usagerId)) throw ErreurMetier.traduite('social.eventNotIn');
    await d.social.retirerParticipantEvenement(evenementId, usagerId);
    return pageApresDepart(d, usagerId, 'evenement', evenementId);
  });
}

async function idsBloques(
  d: { blocages: { impliquant(usagerId: string): Promise<{ auteurId: string; cibleId: string }[]> } },
  lecteurId: string,
): Promise<Set<string>> {
  const bloques = new Set<string>();
  for (const blocage of await d.blocages.impliquant(lecteurId)) {
    bloques.add(blocage.auteurId === lecteurId ? blocage.cibleId : blocage.auteurId);
  }
  return bloques;
}

export async function classementClub(
  clubId: string,
  debut: string,
  fin: string,
  lecteurId: string,
  options?: OptionsStockage,
): Promise<RangAffiche[]> {
  return stockageDe(options).lire(async (d) => {
    if (!(await contenuSocialVisible(d, lecteurId, 'club', clubId))) return [];
    const bloques = await idsBloques(d, lecteurId);
    const membres = (await d.social.membres(clubId)).map((membre) => membre.usagerId);
    return classementDe(
      d,
      membres.filter((id) => !bloques.has(id)),
      debut,
      fin,
    );
  });
}

/** Distances partagées sur la période, sous le pseudo de chacun. Aucun journal n'est lu, et Strava reste à l'écart. */
async function classementDe(
  d: Depots,
  usagerIds: readonly string[],
  debut: string,
  fin: string,
): Promise<RangAffiche[]> {
  const sorties = await d.sorties.distancesPartagees(usagerIds, debut, fin);
  return avecPseudos(d, classementDistance(usagerIds, sorties, debut, fin));
}

export async function classementChallenge(
  challengeId: string,
  lecteurId: string,
  options?: OptionsStockage,
): Promise<RangAffiche[]> {
  return stockageDe(options).lire(async (d) => {
    const challenge = await d.social.challenge(challengeId);
    if (!challenge || !(await contenuSocialVisible(d, lecteurId, 'challenge', challengeId))) return [];
    const bloques = await idsBloques(d, lecteurId);
    const participants = (await d.social.participantsChallenge(challengeId)).map((participant) => participant.usagerId);
    return classementDe(
      d,
      participants.filter((id) => !bloques.has(id)),
      challenge.debut,
      challenge.fin,
    );
  });
}

/** Club, challenge ou événement, tel que le circuit de signalement et de décision le lit (communaute.ts, moderation.ts). */
export type TypeSocial = 'club' | 'challenge' | 'evenement';

export interface ContenuSocial {
  type: TypeSocial;
  id: string;
  /** Nom du club, titre du challenge ou de l'événement. */
  titre: string;
  description: string;
  createurId: string;
  masque: boolean;
  /** Club d'un challenge réservé à ses membres ; null sinon. */
  clubId: string | null;
}

/** Le contenu tel qu'il est stocké, masqué ou non. Null s'il n'existe plus. */
export async function contenuSocial(
  d: Depots,
  type: TypeSocial,
  id: string,
  options?: OptionsLecture,
): Promise<ContenuSocial | null> {
  if (type === 'club') {
    const club = await d.social.club(id, options);
    return (
      club && {
        type,
        id,
        titre: club.nom,
        description: club.description,
        createurId: club.createurId,
        masque: club.masque,
        clubId: null,
      }
    );
  }
  if (type === 'challenge') {
    const challenge = await d.social.challenge(id, options);
    return (
      challenge && {
        type,
        id,
        titre: challenge.titre,
        description: challenge.description,
        createurId: challenge.createurId,
        masque: challenge.masque,
        clubId: challenge.clubId,
      }
    );
  }
  const evenement = await d.social.evenement(id, options);
  return (
    evenement && {
      type,
      id,
      titre: evenement.titre,
      description: evenement.description,
      createurId: evenement.createurId,
      masque: evenement.masque,
      clubId: null,
    }
  );
}

/** Masque ou rétablit un club, un challenge ou un événement (décision de l'équipe). */
export async function definirSocialMasque(d: Depots, type: TypeSocial, id: string, masque: boolean): Promise<void> {
  if (type === 'club') await d.social.masquerClub(id, masque);
  else if (type === 'challenge') await d.social.masquerChallenge(id, masque);
  else await d.social.masquerEvenement(id, masque);
}

/** Ce qu'une personne connectée peut voir d'un contenu (estOuvert). Null sinon, sans dire pourquoi. */
export async function contenuSocialVisible(
  d: Depots,
  lecteurId: string,
  type: TypeSocial,
  id: string,
): Promise<ContenuSocial | null> {
  const contenu = await contenuSocial(d, type, id);
  if (!contenu) return null;
  const club = contenu.clubId === null ? null : await d.social.club(contenu.clubId);
  const acces: Acces = {
    bloques: await idsBloques(d, lecteurId),
    participe: await participeDeja(d, lecteurId, type, id),
    club: club && { masque: club.masque, membre: (await d.social.membre(club.id, lecteurId)) !== null },
  };
  return estOuvert(contenu, acces) ? contenu : null;
}

async function participeDeja(d: Depots, lecteurId: string, type: TypeSocial, id: string): Promise<boolean> {
  if (type === 'club') return (await d.social.membre(id, lecteurId)) !== null;
  if (type === 'challenge') {
    return (await d.social.participationsChallengesDe(lecteurId)).some((p) => p.challengeId === id);
  }
  return (await d.social.participationsEvenementsDe(lecteurId)).some((p) => p.evenementId === id);
}

/** Rang d'un classement, avec le pseudo du membre. */
export interface RangAffiche {
  usagerId: string;
  pseudo: string;
  distanceM: number;
  sorties: number;
}

async function avecPseudos(d: Depots, rangs: readonly { usagerId: string; distanceM: number; sorties: number }[]) {
  const comptes = new Map((await d.usagers.parIds(rangs.map((rang) => rang.usagerId))).map((u) => [u.id, u.pseudo]));
  return rangs.flatMap((rang) => {
    const pseudo = comptes.get(rang.usagerId);
    return pseudo ? [{ ...rang, pseudo }] : [];
  });
}

export interface PageClub {
  club: ClubStocke;
  membres: number;
  estMembre: boolean;
  estCreateur: boolean;
  /** Seul membre : son départ retire le club (partirDuClub). */
  estSeulMembre: boolean;
}

/** Ce que la page d'un club montre à une personne connectée ; null si elle ne peut pas le voir. */
export async function pageClub(lecteurId: string, id: string, options?: OptionsStockage): Promise<PageClub | null> {
  return stockageDe(options).lire(async (d) => {
    if (!(await contenuSocialVisible(d, lecteurId, 'club', id))) return null;
    const club = await d.social.club(id);
    if (!club) return null;
    const membres = await d.social.membres(id);
    const estMembre = membres.some((membre) => membre.usagerId === lecteurId);
    return {
      club,
      membres: membres.length,
      estMembre,
      estCreateur: club.createurId === lecteurId,
      estSeulMembre: estMembre && membres.length === 1,
    };
  });
}

export interface PageChallenge {
  challenge: ChallengeStocke;
  participants: number;
  participe: boolean;
  estCreateur: boolean;
}

export async function pageChallenge(
  lecteurId: string,
  id: string,
  options?: OptionsStockage,
): Promise<PageChallenge | null> {
  return stockageDe(options).lire(async (d) => {
    if (!(await contenuSocialVisible(d, lecteurId, 'challenge', id))) return null;
    const challenge = await d.social.challenge(id);
    if (!challenge) return null;
    const participants = await d.social.participantsChallenge(id);
    return {
      challenge,
      participants: participants.length,
      participe: participants.some((item) => item.usagerId === lecteurId),
      estCreateur: challenge.createurId === lecteurId,
    };
  });
}

export interface PageEvenement {
  evenement: EvenementSportifStocke;
  participants: number;
  participe: boolean;
  estCreateur: boolean;
}

export async function pageEvenement(
  lecteurId: string,
  id: string,
  options?: OptionsStockage,
): Promise<PageEvenement | null> {
  return stockageDe(options).lire(async (d) => {
    if (!(await contenuSocialVisible(d, lecteurId, 'evenement', id))) return null;
    const evenement = await d.social.evenement(id);
    if (!evenement) return null;
    const participants = await d.social.participantsEvenement(id);
    return {
      evenement,
      participants: participants.length,
      participe: participants.some((item) => item.usagerId === lecteurId),
      estCreateur: evenement.createurId === lecteurId,
    };
  });
}

/**
 * Modifier ou supprimer un club, un challenge ou un événement : seulement par la personne qui l'a créé, et seulement
 * tant qu'elle le voit (un contenu masqué par l'équipe ne se modifie pas). Les signalements d'un contenu supprimé
 * disent qu'il n'existe plus.
 */
async function verifierCreation(d: Depots, usagerId: string, type: TypeSocial, id: string): Promise<ContenuSocial> {
  const contenu = await contenuSocial(d, type, id, { verrouiller: true });
  if (!contenu || contenu.masque) {
    throw ErreurMetier.traduite(
      type === 'club'
        ? 'social.clubUnavailable'
        : type === 'challenge'
          ? 'social.challengeUnavailable'
          : 'social.eventUnavailable',
    );
  }
  if (contenu.createurId !== usagerId) throw ErreurMetier.traduite('social.notCreator');
  return contenu;
}

export async function modifierClub(
  usagerId: string,
  clubId: string,
  saisie: { nom: string; description: string },
  options?: OptionsStockage,
): Promise<void> {
  const nom = nomSocial(saisie.nom, 'nom');
  const description = descriptionSociale(saisie.description);
  await stockageDe(options).transaction(async (d) => {
    await verifierCreation(d, usagerId, 'club', clubId);
    await d.social.modifierClub(clubId, nom, description);
  });
}

export async function supprimerClubCree(usagerId: string, clubId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await verifierCreation(d, usagerId, 'club', clubId);
    await d.signalements.marquerCiblesSupprimees(await retirerClub(d, clubId));
  });
}

export async function modifierChallenge(
  usagerId: string,
  challengeId: string,
  saisie: { titre: string; description: string; debut: string; fin: string },
  options?: OptionsStockage,
): Promise<void> {
  const titre = nomSocial(saisie.titre, 'titre');
  const description = descriptionSociale(saisie.description);
  if (!estDateIso(saisie.debut) || !estDateIso(saisie.fin) || saisie.fin < saisie.debut) {
    throw ErreurMetier.traduite('social.periodInvalid');
  }
  await stockageDe(options).transaction(async (d) => {
    await verifierCreation(d, usagerId, 'challenge', challengeId);
    await d.social.modifierChallenge(challengeId, { titre, description, debut: saisie.debut, fin: saisie.fin });
  });
}

export async function supprimerChallengeCree(
  usagerId: string,
  challengeId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await verifierCreation(d, usagerId, 'challenge', challengeId);
    await d.social.supprimerChallenge(challengeId);
    await d.signalements.marquerCiblesSupprimees({ challenges: [challengeId] });
  });
}

export async function modifierEvenement(
  usagerId: string,
  evenementId: string,
  saisie: { titre: string; lieu: string; debutLe: string; description: string },
  options?: OptionsStockage,
): Promise<void> {
  const titre = nomSocial(saisie.titre, 'titre');
  const lieu = nomSocial(saisie.lieu, 'lieu');
  const description = descriptionSociale(saisie.description);
  if (!estDateIso(saisie.debutLe)) throw ErreurMetier.traduite('social.dateInvalid');
  await stockageDe(options).transaction(async (d) => {
    await verifierCreation(d, usagerId, 'evenement', evenementId);
    await d.social.modifierEvenement(evenementId, { titre, lieu, debutLe: saisie.debutLe, description });
  });
}

export async function supprimerEvenementCree(
  usagerId: string,
  evenementId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await verifierCreation(d, usagerId, 'evenement', evenementId);
    await d.social.supprimerEvenement(evenementId);
    await d.signalements.marquerCiblesSupprimees({ evenements: [evenementId] });
  });
}
