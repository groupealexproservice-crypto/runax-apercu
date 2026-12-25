/**
 * Règles communes aux clubs, aux challenges entre membres et aux événements : qui voit quoi, qui crée, ce qui part avec
 * une personne, et le circuit de signalement. Les clubs eux-mêmes sont dans ./clubs.ts, leurs sorties dans
 * ./sorties-club.ts.
 */
import { randomUUID } from 'node:crypto';
import { FUSEAU_CLUB_PAR_DEFAUT, rangDans, type AccesClub } from '@/lib/domain/clubs';
import { profilVisible, type Blocage, type Vue } from '@/lib/domain/communaute';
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
import type { ChallengeStocke, EvenementSportifStocke } from './modele';

type ChampNom = 'nom' | 'titre' | 'lieu';
const CLE_LONGUEUR = { nom: 'social.nameLength', titre: 'social.titleLength', lieu: 'social.placeLength' } as const;

/** Nom, titre ou lieu nettoyé ; sinon un refus traduit (longueur, ou nom du site repris). */
export function nomSocial(brut: string, champ: ChampNom): string {
  const resultat = validerNomSocial(brut, champ);
  if (resultat.ok) return resultat.valeur;
  if (champ !== 'lieu' && reprendNomDuSite(brut)) throw ErreurMetier.traduite('social.nameReserved');
  throw ErreurMetier.traduite(CLE_LONGUEUR[champ], { max: NOM_SOCIAL_MAX });
}

export function descriptionSociale(brut: string): string {
  const resultat = validerDescriptionSociale(brut);
  if (!resultat.ok) throw ErreurMetier.traduite('social.descriptionLength', { max: DESCRIPTION_SOCIALE_MAX });
  return resultat.valeur;
}

/**
 * Seul un compte à l'adresse confirmée crée un club, un challenge ou un événement : un compte jetable ne peut pas
 * remplir la communauté de contenus (verrou posé sur le compte jusqu'à la fin de la transaction).
 */
export async function verifierCreateur(d: Depots, usagerId: string): Promise<void> {
  if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('social.accountMissing');
  const usager = await d.usagers.parId(usagerId);
  if (!usager) throw ErreurMetier.traduite('social.accountMissing');
  if (usager.courrielVerifieLe === null) throw ErreurMetier.traduite('social.emailUnconfirmed');
}

/** Ce qui ouvre un contenu à une personne ; `club` : celui qui le réserve à ses membres, null sinon. */
export interface Acces {
  /** Personnes qu'elle bloque ou qui la bloquent. */
  bloques: ReadonlySet<string>;
  /** Elle en est déjà : membre du club, ou inscrite au challenge ou à l'événement. */
  participe: boolean;
  club: { masque: boolean; membre: boolean } | null;
}

/**
 * Règle commune aux listes, aux pages, aux inscriptions et aux signalements : rien de masqué, rien de créé par une
 * personne bloquée, un club privé seulement pour ses membres, comme le challenge, la sortie ou la publication d'un club.
 * Après un blocage, une personne déjà inscrite garde la page : c'est là qu'elle peut partir.
 */
export function estOuvert(
  contenu: { masque: boolean; createurId: string; clubId?: string | null; acces?: AccesClub },
  acces: Acces,
): boolean {
  if (contenu.masque) return false;
  if ((contenu.acces === 'prive' || acces.bloques.has(contenu.createurId)) && !acces.participe) return false;
  return !contenu.clubId || (acces.club !== null && acces.club.membre && !acces.club.masque);
}

/**
 * La page d'un contenu, pour la personne qui vient de le quitter : encore ouverte, fermée pour elle (son créateur la
 * bloque, ou elle le bloque), ou disparue avec le club dont elle était le seul membre.
 */
export type PageApresDepart = 'ouverte' | 'fermee' | 'supprimee';

export async function pageApresDepart(
  d: Depots,
  usagerId: string,
  type: TypeSocial,
  id: string,
): Promise<PageApresDepart> {
  return (await contenuSocialVisible(d, usagerId, type, id)) ? 'ouverte' : 'fermee';
}

/** Ce qu'un départ retire, pour marquer les signalements. */
export interface RetraitsSociaux {
  clubs: string[];
  challenges: string[];
  evenements: string[];
  publications: string[];
}
const RIEN: RetraitsSociaux = { clubs: [], challenges: [], evenements: [], publications: [] };

function ajouterRetraits(...retraits: readonly RetraitsSociaux[]): RetraitsSociaux {
  return {
    clubs: retraits.flatMap((r) => r.clubs),
    challenges: retraits.flatMap((r) => r.challenges),
    evenements: retraits.flatMap((r) => r.evenements),
    publications: retraits.flatMap((r) => r.publications),
  };
}

/**
 * Départ d'un membre : il quitte le club, en est retiré, ou supprime son compte. Le club garde un responsable : si le
 * créateur ou le dernier administrateur part, le club passe au plus haut rang, et à rang égal au membre le plus ancien
 * (date d'adhésion, puis ordre d'ajout), qui en devient le créateur et un administrateur. Un club sans autre membre est
 * retiré, avec tout ce qu'il contient.
 *
 * Les sorties que la personne proposait restent au club, sous le nom de son responsable. Ce qui est à elle part :
 * réponses aux sorties, participation aux challenges du club, publications, invitations et avis de ce club. Le club est
 * verrouillé : deux départs simultanés se suivent.
 */
export async function partirDuClub(d: Depots, clubId: string, usagerId: string): Promise<RetraitsSociaux> {
  const club = await d.social.club(clubId, { verrouiller: true });
  const membres = await d.social.membres(clubId);
  const moi = membres.find((membre) => membre.usagerId === usagerId);
  if (!club) {
    await d.social.retirerMembre(clubId, usagerId);
    return RIEN;
  }
  const autres = membres
    .map((membre, ordre) => ({ membre, ordre, rang: rangDans(club, membre) }))
    .filter(({ membre }) => membre.usagerId !== usagerId)
    .sort((a, b) => b.rang - a.rang || a.membre.rejointLe.localeCompare(b.membre.rejointLe) || a.ordre - b.ordre)
    .map(({ membre }) => membre);
  const premier = autres[0];
  if (!premier) return retirerClub(d, clubId);
  await d.social.retirerParticipationsDuClub(clubId, usagerId);
  await d.social.retirerMembre(clubId, usagerId);
  const dernierAdmin = moi?.role === 'admin' && !autres.some((membre) => membre.role === 'admin');
  const confie = club.createurId === usagerId || dernierAdmin;
  if (confie) await d.social.confierClub(clubId, premier.usagerId);
  const responsable = confie ? premier.usagerId : club.createurId;
  for (const sortie of await d.social.evenementsDuClub(clubId)) {
    // Une sortie masquée par l'équipe n'est transmise à personne, comme un club masqué.
    if (sortie.createurId !== usagerId || sortie.masque) continue;
    await d.social.modifierEvenement(sortie.id, { createurId: responsable });
  }
  const publications = (await d.clubPublications.liste({ clubId, auteurId: usagerId })).map((p) => p.id);
  await d.clubPublications.supprimer({ clubId, auteurId: usagerId });
  await d.clubInvitations.supprimer({ clubId, creeParId: usagerId });
  await d.avis.supprimer({ clubId, usagerId });
  return { ...RIEN, publications };
}

/** Retire un club avec ce qu'il contient : membres, challenges, sorties, publications, invitations et avis. */
export async function retirerClub(d: Depots, clubId: string): Promise<RetraitsSociaux> {
  const challenges = (await d.social.challenges()).filter((challenge) => challenge.clubId === clubId);
  const evenements = await d.social.evenementsDuClub(clubId);
  const publications = await d.clubPublications.liste({ clubId });
  await d.social.supprimerClub(clubId);
  return {
    clubs: [clubId],
    challenges: challenges.map((challenge) => challenge.id),
    evenements: evenements.map((sortie) => sortie.id),
    publications: publications.map((publication) => publication.id),
  };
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
  const retraits: RetraitsSociaux[] = [];
  const ids = new Set([
    ...(await d.social.clubsDuMembre(usagerId)).map((membre) => membre.clubId),
    ...(await d.social.clubs()).filter((club) => club.createurId === usagerId).map((club) => club.id),
  ]);
  for (const id of [...ids].sort()) {
    const club = await d.social.club(id, { verrouiller: true });
    if (!club) continue;
    const seul = club.masque && club.createurId === usagerId;
    retraits.push(seul ? await retirerClub(d, id) : await partirDuClub(d, id, usagerId));
  }
  return ajouterRetraits(...retraits);
}

/** Suppression d'un compte, le reste : ses challenges, ses événements et ses inscriptions. Renvoie ce qui est retiré. */
export async function retirerSocialDe(d: Depots, usagerId: string): Promise<RetraitsSociaux> {
  const retraits: RetraitsSociaux = {
    ...RIEN,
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

/** Événements ouverts à tous qu'une personne peut voir (estOuvert). Les sorties d'un club sont sur la page du club. */
export async function evenementsVisibles(
  lecteurId: string,
  options?: OptionsStockage,
): Promise<EvenementSportifStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const bloques = await idsBloques(d, lecteurId);
    const miens = new Set((await d.social.participationsEvenementsDe(lecteurId)).map((p) => p.evenementId));
    return (await d.social.evenements()).filter(
      (evenement) =>
        evenement.clubId === null && estOuvert(evenement, { bloques, participe: miens.has(evenement.id), club: null }),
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
      clubId: null,
      heure: null,
      fuseau: FUSEAU_CLUB_PAR_DEFAUT,
      annuleLe: null,
      rappeleLe: null,
    });
    await d.social.ajouterParticipantEvenement({ evenementId: id, usagerId, rejointLe: maintenant, reponse: 'oui' });
  });
  return id;
}

export async function rejoindreEvenement(
  usagerId: string,
  evenementId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const evenement = await d.social.evenement(evenementId, { verrouiller: true });
    // On répond à une sortie de club par oui, peut-être ou non (./sorties-club.ts).
    if (evenement?.clubId != null || !(await contenuSocialVisible(d, usagerId, 'evenement', evenementId))) {
      throw ErreurMetier.traduite('social.eventUnavailable');
    }
    try {
      await d.social.ajouterParticipantEvenement({
        evenementId,
        usagerId,
        rejointLe: maintenantDe(options).toISOString(),
        reponse: 'oui',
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

/** Personnes que le lecteur bloque, ou qui le bloquent. */
export async function idsBloques(
  d: { blocages: { impliquant(usagerId: string): Promise<{ auteurId: string; cibleId: string }[]> } },
  lecteurId: string,
): Promise<Set<string>> {
  const bloques = new Set<string>();
  for (const blocage of await d.blocages.impliquant(lecteurId)) {
    bloques.add(blocage.auteurId === lecteurId ? blocage.cibleId : blocage.auteurId);
  }
  return bloques;
}

/** Nom d'une personne, tel que le lecteur le voit. */
export interface NomVu {
  pseudo: string;
  /** Son profil s'ouvre à ce lecteur. Un profil est fermé au départ : son nom ne mène alors nulle part. */
  profilOuvert: boolean;
}

/** Noms de ces personnes, par identifiant. Un compte absent n'y est pas. */
export async function nomsVus(
  d: Pick<Depots, 'usagers'>,
  vue: Vue,
  ids: Iterable<string>,
  blocages: Blocage[],
): Promise<Map<string, NomVu>> {
  const comptes = await d.usagers.parIds([...new Set(ids)]);
  return new Map(
    comptes.map(({ id, pseudo, profilPublic }) => [
      id,
      { pseudo, profilOuvert: profilVisible({ id, profilPublic }, vue, blocages) },
    ]),
  );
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

/** Contenus que le circuit de signalement et de décision traite de la même façon (communaute.ts, moderation.ts). */
const TYPES_SOCIAUX = ['club', 'challenge', 'evenement', 'publication'] as const;
export type TypeSocial = (typeof TYPES_SOCIAUX)[number];

export function estTypeSocial(type: string): type is TypeSocial {
  return (TYPES_SOCIAUX as readonly string[]).includes(type);
}

export interface ContenuSocial {
  type: TypeSocial;
  id: string;
  /** Nom du club (le sien, ou celui où la publication est écrite), titre du challenge ou de l'événement. */
  titre: string;
  /** Description, ou texte de la publication. */
  description: string;
  createurId: string;
  masque: boolean;
  /** Club qui réserve ce contenu à ses membres ; null sinon. */
  clubId: string | null;
  /** Accès d'un club ; absent pour le reste. */
  acces?: AccesClub;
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
        acces: club.acces,
      }
    );
  }
  if (type === 'publication') {
    const publication = await d.clubPublications.trouver({ id }, options);
    if (!publication) return null;
    const club = await d.social.club(publication.clubId);
    return {
      type,
      id,
      titre: club?.nom ?? '',
      description: publication.texte,
      createurId: publication.auteurId,
      masque: publication.masque,
      clubId: publication.clubId,
    };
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
      clubId: evenement.clubId,
    }
  );
}

/** Masque ou rétablit un contenu (décision de l'équipe). */
export async function definirSocialMasque(d: Depots, type: TypeSocial, id: string, masque: boolean): Promise<void> {
  if (type === 'club') await d.social.masquerClub(id, masque);
  else if (type === 'challenge') await d.social.masquerChallenge(id, masque);
  else if (type === 'publication') await d.clubPublications.modifier({ id }, { masque });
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
  if (type === 'publication') return false;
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

/** Page d'un événement ouvert à tous ; la sortie d'un club a la sienne (./sorties-club.ts, pageSortieClub). */
export async function pageEvenement(
  lecteurId: string,
  id: string,
  options?: OptionsStockage,
): Promise<PageEvenement | null> {
  return stockageDe(options).lire(async (d) => {
    if (!(await contenuSocialVisible(d, lecteurId, 'evenement', id))) return null;
    const evenement = await d.social.evenement(id);
    if (!evenement || evenement.clubId !== null) return null;
    const participants = await d.social.participantsEvenement(id);
    return {
      evenement,
      participants: participants.length,
      participe: participants.some((item) => item.usagerId === lecteurId),
      estCreateur: evenement.createurId === lecteurId,
    };
  });
}

const CLE_INDISPONIBLE = {
  club: 'social.clubUnavailable',
  challenge: 'social.challengeUnavailable',
  evenement: 'social.eventUnavailable',
  publication: 'clubs.postGone',
} as const satisfies Record<TypeSocial, string>;

/**
 * Supprimer un club, ou modifier et supprimer un challenge ou un événement ouvert : seulement par la personne qui l'a créé, et seulement
 * tant qu'elle le voit (un contenu masqué par l'équipe ne se modifie pas). Les signalements d'un contenu supprimé
 * disent qu'il n'existe plus.
 */
export async function verifierCreation(
  d: Depots,
  usagerId: string,
  type: TypeSocial,
  id: string,
): Promise<ContenuSocial> {
  const contenu = await contenuSocial(d, type, id, { verrouiller: true });
  if (!contenu || contenu.masque) throw ErreurMetier.traduite(CLE_INDISPONIBLE[type]);
  if (contenu.createurId !== usagerId) throw ErreurMetier.traduite('social.notCreator');
  return contenu;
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

/** Un événement ouvert, à la personne qui l'a créé. La sortie d'un club suit d'autres règles (./sorties-club.ts). */
async function verifierEvenementOuvert(d: Depots, usagerId: string, evenementId: string): Promise<void> {
  const evenement = await verifierCreation(d, usagerId, 'evenement', evenementId);
  if (evenement.clubId !== null) throw ErreurMetier.traduite('social.eventUnavailable');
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
    await verifierEvenementOuvert(d, usagerId, evenementId);
    await d.social.modifierEvenement(evenementId, { titre, lieu, debutLe: saisie.debutLe, description });
  });
}

export async function supprimerEvenementCree(
  usagerId: string,
  evenementId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await verifierEvenementOuvert(d, usagerId, evenementId);
    await d.social.supprimerEvenement(evenementId);
    await d.signalements.marquerCiblesSupprimees({ evenements: [evenementId] });
  });
}
