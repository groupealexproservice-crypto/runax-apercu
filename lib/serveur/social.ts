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
import { ErreurConflit, maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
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

/** Clubs qu'une personne peut voir : ni masqués, ni créés par une personne qu'elle bloque ou qui la bloque. */
export async function clubsVisibles(lecteurId: string, options?: OptionsStockage): Promise<ClubStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const bloques = await idsBloques(d, lecteurId);
    return (await d.social.clubs()).filter((club) => !club.masque && !bloques.has(club.createurId));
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

export async function quitterClub(usagerId: string, clubId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const membre = await d.social.membre(clubId, usagerId);
    if (!membre) throw ErreurMetier.traduite('social.clubNotMember');
    const supprime = await partirDuClub(d, clubId, usagerId);
    if (supprime) await d.signalements.marquerCiblesSupprimees(supprime);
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
 * devient le créateur et un administrateur. Un club sans autre membre est retiré, avec ses challenges. Renvoie ce qui a
 * été retiré, ou null.
 */
export async function partirDuClub(d: Depots, clubId: string, usagerId: string): Promise<RetraitsSociaux | null> {
  const club = await d.social.club(clubId);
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
  if (autres.length === 0) {
    const challenges = (await d.social.challenges()).filter((challenge) => challenge.clubId === clubId);
    await d.social.supprimerClub(clubId);
    return { clubs: [clubId], challenges: challenges.map((challenge) => challenge.id), evenements: [] };
  }
  await d.social.retirerMembre(clubId, usagerId);
  const dernierAdmin = moi?.role === 'admin' && !autres.some((membre) => membre.role === 'admin');
  const heritier = autres[0];
  if ((club.createurId === usagerId || dernierAdmin) && heritier) await d.social.confierClub(clubId, heritier.usagerId);
  return null;
}

/**
 * Suppression d'un compte : chaque club suit la règle de départ (partirDuClub) ; un club dont la personne est créatrice
 * sans en être membre passe aussi au membre le plus ancien. Ses challenges et événements partent avec le compte.
 * Renvoie ce qui est retiré, pour marquer les signalements visant ces contenus.
 */
export async function retirerSocialDe(d: Depots, usagerId: string): Promise<RetraitsSociaux> {
  const retraits: RetraitsSociaux = { clubs: [], challenges: [], evenements: [] };
  const ajouter = (r: RetraitsSociaux | null) => {
    if (!r) return;
    retraits.clubs.push(...r.clubs);
    retraits.challenges.push(...r.challenges);
    retraits.evenements.push(...r.evenements);
  };
  for (const adhesion of await d.social.clubsDuMembre(usagerId))
    ajouter(await partirDuClub(d, adhesion.clubId, usagerId));
  for (const club of await d.social.clubs()) {
    if (club.createurId !== usagerId) continue;
    const heritier = (await d.social.membres(club.id))
      .map((membre, rang) => ({ membre, rang }))
      .sort((a, b) => a.membre.rejointLe.localeCompare(b.membre.rejointLe) || a.rang - b.rang)[0]?.membre;
    if (heritier) await d.social.confierClub(club.id, heritier.usagerId);
    else {
      ajouter({
        clubs: [club.id],
        challenges: (await d.social.challenges()).filter((c) => c.clubId === club.id).map((c) => c.id),
        evenements: [],
      });
      await d.social.supprimerClub(club.id);
    }
  }
  ajouter({
    clubs: [],
    challenges: (await d.social.challenges()).filter((c) => c.createurId === usagerId).map((c) => c.id),
    evenements: (await d.social.evenements()).filter((e) => e.createurId === usagerId).map((e) => e.id),
  });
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

/** Challenges qu'une personne peut voir (contenuSocialVisible) : un challenge de club seulement si elle en est membre. */
export async function challengesVisibles(lecteurId: string, options?: OptionsStockage): Promise<ChallengeStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const visibles: ChallengeStocke[] = [];
    for (const challenge of await d.social.challenges()) {
      if (await contenuSocialVisible(d, lecteurId, 'challenge', challenge.id)) visibles.push(challenge);
    }
    return visibles;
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
    await verifierCreateur(d, usagerId);
    if (saisie.clubId !== '') {
      const club = await d.social.club(saisie.clubId);
      const membre = club ? await d.social.membre(club.id, usagerId) : null;
      if (!club || club.masque || !membre) throw ErreurMetier.traduite('social.challengeClubRequired');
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
    const challenge = await d.social.challenge(challengeId);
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
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const participants = await d.social.participantsChallenge(challengeId);
    if (!participants.some((p) => p.usagerId === usagerId)) throw ErreurMetier.traduite('social.challengeNotIn');
    await d.social.retirerParticipantChallenge(challengeId, usagerId);
  });
}

/** Événements qu'une personne peut voir : ni masqués, ni créés par une personne qu'elle bloque ou qui la bloque. */
export async function evenementsVisibles(
  lecteurId: string,
  options?: OptionsStockage,
): Promise<EvenementSportifStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const bloques = await idsBloques(d, lecteurId);
    return (await d.social.evenements()).filter((evenement) => !evenement.masque && !bloques.has(evenement.createurId));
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
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const participants = await d.social.participantsEvenement(evenementId);
    if (!participants.some((p) => p.usagerId === usagerId)) throw ErreurMetier.traduite('social.eventNotIn');
    await d.social.retirerParticipantEvenement(evenementId, usagerId);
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
    const membres = (await d.social.membres(clubId)).filter((membre) => !bloques.has(membre.usagerId));
    const sorties = [];
    for (const membre of membres) {
      const journal = await d.sorties.deAuteur(membre.usagerId);
      for (const sortie of journal) {
        // Les sorties Strava ne sont jamais montrées aux membres, classements compris (conditions de l'API Strava).
        if (sortie.origine === 'strava') continue;
        sorties.push({
          auteurId: sortie.auteurId,
          date: sortie.date,
          distanceM: sortie.distanceM,
          partage: sortie.partage,
          masquee: sortie.masquee,
        });
      }
    }
    return avecPseudos(
      d,
      classementDistance(
        membres.map((membre) => membre.usagerId),
        sorties,
        debut,
        fin,
      ),
    );
  });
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
    const participants = (await d.social.participantsChallenge(challengeId)).filter(
      (participant) => !bloques.has(participant.usagerId),
    );
    const sorties = [];
    for (const participant of participants) {
      const journal = await d.sorties.deAuteur(participant.usagerId);
      for (const sortie of journal) {
        // Les sorties Strava ne sont jamais montrées aux membres, classements compris (conditions de l'API Strava).
        if (sortie.origine === 'strava') continue;
        sorties.push({
          auteurId: sortie.auteurId,
          date: sortie.date,
          distanceM: sortie.distanceM,
          partage: sortie.partage,
          masquee: sortie.masquee,
        });
      }
    }
    return avecPseudos(
      d,
      classementDistance(
        participants.map((participant) => participant.usagerId),
        sorties,
        challenge.debut,
        challenge.fin,
      ),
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
export async function contenuSocial(d: Depots, type: TypeSocial, id: string): Promise<ContenuSocial | null> {
  if (type === 'club') {
    const club = await d.social.club(id);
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
    const challenge = await d.social.challenge(id);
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
  const evenement = await d.social.evenement(id);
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

/**
 * Ce qu'une personne connectée peut voir d'un club, d'un challenge ou d'un événement : rien de masqué, rien de créé par
 * une personne qu'elle bloque ou qui la bloque, et un challenge de club seulement si elle est membre de ce club (et que
 * le club n'est pas masqué). Null sinon, sans dire pourquoi.
 */
export async function contenuSocialVisible(
  d: Depots,
  lecteurId: string,
  type: TypeSocial,
  id: string,
): Promise<ContenuSocial | null> {
  const contenu = await contenuSocial(d, type, id);
  if (!contenu || contenu.masque) return null;
  if ((await idsBloques(d, lecteurId)).has(contenu.createurId)) return null;
  if (contenu.clubId !== null) {
    if (await clubMasque(d, contenu.clubId)) return null;
    if (!(await d.social.membre(contenu.clubId, lecteurId))) return null;
  }
  return contenu;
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
  const contenu = await contenuSocial(d, type, id);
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
    const challenges = (await d.social.challenges()).filter((c) => c.clubId === clubId).map((c) => c.id);
    await d.social.supprimerClub(clubId);
    await d.signalements.marquerCiblesSupprimees({ clubs: [clubId], challenges });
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
