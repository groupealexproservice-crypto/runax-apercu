/**
 * Sorties d'un club (docs/clubs.md) : un événement réservé à ses membres, à une heure dite, dans le fuseau du club. Chacun
 * répond oui, peut-être ou non ; la présence réelle n'est jamais relevée. Qui est attendu apprend un changement de lieu,
 * de jour ou d'heure, une annulation, et reçoit un rappel dans les vingt-quatre heures d'avant (./avis.ts).
 */
import { randomUUID } from 'node:crypto';
import {
  debutSortie,
  encadre,
  estReponseSortie,
  peutGererSortie,
  rangDans,
  validerHeure,
  type ReponseSortie,
} from '@/lib/domain/clubs';
import { dateDuJour, ajouterJoursIso, estDateIso } from '@/lib/domain/validation';
import { autresMembres, prevenir } from './avis';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { ClubStocke, EvenementSportifStocke } from './modele';
import { contenuSocialVisible, descriptionSociale, idsBloques, nomsVus, nomSocial, type NomVu } from './social';

const JOUR_MS = 24 * 60 * 60 * 1000;
/** Une sortie se propose au plus un an d'avance : au-delà, une faute de frappe sur l'année est plus probable. */
const AVANCE_MAX_MS = 366 * JOUR_MS;

export interface SaisieSortieClub {
  titre: string;
  lieu: string;
  debutLe: string;
  heure: string;
  description: string;
}

type Champs = Pick<EvenementSportifStocke, 'titre' | 'lieu' | 'debutLe' | 'description'> & { heure: string };

function champsValides(saisie: SaisieSortieClub, fuseau: string, maintenant: Date): Champs {
  const titre = nomSocial(saisie.titre, 'titre');
  const lieu = nomSocial(saisie.lieu, 'lieu');
  const description = descriptionSociale(saisie.description);
  if (!estDateIso(saisie.debutLe)) throw ErreurMetier.traduite('social.dateInvalid');
  const heure = validerHeure(saisie.heure);
  if (!heure.ok || heure.valeur === null) throw ErreurMetier.traduite('clubs.runHour');
  const champs = { titre, lieu, debutLe: saisie.debutLe, heure: heure.valeur, description };
  const avance = Date.parse(debutSortie({ ...champs, fuseau })) - maintenant.getTime();
  if (avance <= 0) throw ErreurMetier.traduite('clubs.runPast');
  if (avance > AVANCE_MAX_MS) throw ErreurMetier.traduite('clubs.runFar');
  return champs;
}

const commencee = (sortie: EvenementSportifStocke, maintenant: Date) =>
  Date.parse(debutSortie(sortie)) <= maintenant.getTime();

/** Propose une sortie au club ; la personne qui propose répond « oui ». Renvoie son identifiant. */
export async function proposerSortie(
  usagerId: string,
  clubId: string,
  saisie: SaisieSortieClub,
  options?: OptionsStockage,
): Promise<string> {
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  const id = randomUUID();
  await stockageDe(options).transaction(async (d) => {
    const club = await d.social.club(clubId, { verrouiller: true });
    if (!club || club.masque) throw ErreurMetier.traduite('social.clubUnavailable');
    if (!encadre(rangDans(club, await d.social.membre(clubId, usagerId)))) {
      throw ErreurMetier.traduite('clubs.notAllowed');
    }
    await d.social.insererEvenement({
      id,
      ...champsValides(saisie, club.fuseau, maintenant),
      createurId: usagerId,
      creeLe: instant,
      masque: false,
      clubId,
      fuseau: club.fuseau,
      annuleLe: null,
      rappeleLe: null,
    });
    await d.social.ajouterParticipantEvenement({ evenementId: id, usagerId, rejointLe: instant, reponse: 'oui' });
    const autres = await autresMembres(d, clubId, usagerId);
    await prevenir(d, { type: 'sortie-nouvelle', clubId, evenementId: id }, autres, maintenant);
  });
  return id;
}

/** La sortie et son club, verrouillés dans cet ordre (le club d'abord, comme un départ). */
async function sortieVerrouillee(d: Depots, id: string) {
  const clubId = (await d.social.evenement(id))?.clubId ?? null;
  const club = clubId === null ? null : await d.social.club(clubId, { verrouiller: true });
  const sortie = await d.social.evenement(id, { verrouiller: true });
  if (!club || club.masque || !sortie || sortie.masque) throw ErreurMetier.traduite('clubs.runGone');
  return { club, sortie };
}

/** La même, pour une personne qui peut la gérer. */
async function sortieAGerer(d: Depots, usagerId: string, id: string) {
  const { club, sortie } = await sortieVerrouillee(d, id);
  const rang = rangDans(club, await d.social.membre(club.id, usagerId));
  if (!peutGererSortie(rang, sortie.createurId === usagerId)) throw ErreurMetier.traduite('clubs.notAllowed');
  return { club, sortie };
}

/** Personnes attendues : celles qui ont répondu oui ou peut-être, sauf l'auteur du geste. */
async function attendues(d: Depots, evenementId: string, sauf: string | null): Promise<string[]> {
  return (await d.social.participantsEvenement(evenementId))
    .filter((p) => p.reponse !== 'non' && p.usagerId !== sauf)
    .map((p) => p.usagerId);
}

export async function modifierSortieClub(
  usagerId: string,
  id: string,
  saisie: SaisieSortieClub,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const { club, sortie } = await sortieAGerer(d, usagerId, id);
    if (sortie.annuleLe !== null) throw ErreurMetier.traduite('clubs.runCancelled');
    if (commencee(sortie, maintenant)) throw ErreurMetier.traduite('clubs.runOver');
    const champs = champsValides(saisie, sortie.fuseau, maintenant);
    const deplacee = champs.debutLe !== sortie.debutLe || champs.heure !== sortie.heure;
    // Une nouvelle heure mérite un nouveau rappel.
    await d.social.modifierEvenement(id, { ...champs, ...(deplacee ? { rappeleLe: null } : {}) });
    if (!deplacee && champs.lieu === sortie.lieu) return;
    const sujet = { type: 'sortie-modifiee', clubId: club.id, evenementId: id } as const;
    await prevenir(d, sujet, await attendues(d, id, usagerId), maintenant);
  });
}

/** Annule une sortie à venir. Elle reste affichée, barrée : une personne qui n'a pas lu son avis le voit sur la page. */
export async function annulerSortie(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const { club, sortie } = await sortieAGerer(d, usagerId, id);
    if (sortie.annuleLe !== null) throw ErreurMetier.traduite('clubs.runCancelled');
    if (commencee(sortie, maintenant)) throw ErreurMetier.traduite('clubs.runOver');
    await d.social.modifierEvenement(id, { annuleLe: maintenant.toISOString() });
    const sujet = { type: 'sortie-annulee', clubId: club.id, evenementId: id } as const;
    await prevenir(d, sujet, await attendues(d, id, usagerId), maintenant);
  });
}

/**
 * Supprime une sortie annulée ou passée, et renvoie l'adresse de son club. À venir, elle s'annule d'abord : personne
 * n'attend pour rien.
 */
export async function supprimerSortieClub(usagerId: string, id: string, options?: OptionsStockage): Promise<string> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const { club, sortie } = await sortieAGerer(d, usagerId, id);
    if (sortie.annuleLe === null && !commencee(sortie, maintenant)) {
      throw ErreurMetier.traduite('clubs.runCancelFirst');
    }
    await d.social.supprimerEvenement(id);
    await d.signalements.marquerCiblesSupprimees({ evenements: [id] });
    return club.slug;
  });
}

/** Répond à une sortie, ou change sa réponse, jusqu'au départ. */
export async function repondreSortie(
  usagerId: string,
  id: string,
  reponse: string,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    if (!estReponseSortie(reponse)) throw ErreurMetier.traduite('clubs.answerInvalid');
    const { sortie } = await sortieVerrouillee(d, id);
    if (!(await contenuSocialVisible(d, usagerId, 'evenement', id))) throw ErreurMetier.traduite('clubs.runGone');
    if (sortie.annuleLe !== null) throw ErreurMetier.traduite('clubs.runCancelled');
    if (commencee(sortie, maintenant)) throw ErreurMetier.traduite('clubs.runOver');
    if (await d.social.modifierReponse(id, usagerId, reponse)) return;
    const rejointLe = maintenant.toISOString();
    await d.social.ajouterParticipantEvenement({ evenementId: id, usagerId, rejointLe, reponse });
  });
}

/**
 * Rappels de la tâche planifiée : une fois par sortie et par heure de départ, aux personnes attendues, dans les
 * vingt-quatre heures d'avant. Une sortie déjà commencée n'est plus rappelée. Renvoie le nombre de sorties rappelées.
 */
export async function rappelerSorties(options?: OptionsStockage): Promise<number> {
  const maintenant = maintenantDe(options);
  const jour = dateDuJour(maintenant);
  const aRappeler = (sortie: EvenementSportifStocke) => {
    const reste = Date.parse(debutSortie(sortie)) - maintenant.getTime();
    return reste > 0 && reste <= JOUR_MS;
  };
  // Un jour de marge de chaque côté : le jour civil d'une sortie dépend de son fuseau.
  const candidates = await stockageDe(options).lire((d) =>
    d.social.sortiesARappeler(ajouterJoursIso(jour, -1), ajouterJoursIso(jour, 2)),
  );
  let rappelees = 0;
  for (const { id, clubId } of candidates.filter(aRappeler)) {
    if (clubId === null) continue;
    const rappelee = await stockageDe(options).transaction(async (d) => {
      const club = await d.social.club(clubId, { verrouiller: true });
      const sortie = await d.social.evenement(id, { verrouiller: true });
      if (!club || club.masque || !sortie || sortie.masque) return false;
      if (sortie.annuleLe !== null || sortie.rappeleLe !== null || !aRappeler(sortie)) return false;
      await d.social.modifierEvenement(id, { rappeleLe: maintenant.toISOString() });
      const sujet = { type: 'sortie-rappel', clubId, evenementId: id } as const;
      await prevenir(d, sujet, await attendues(d, id, null), maintenant);
      return true;
    });
    if (rappelee) rappelees++;
  }
  return rappelees;
}

/** Une sortie sur la page de son club. Sans être membre, on n'en lit que le titre et le jour. */
export interface SortieDeClub {
  id: string;
  titre: string;
  debutLe: string;
  heure: string | null;
  fuseau: string;
  lieu: string | null;
  annulee: boolean;
  /** Nombre de « oui ». */
  oui: number | null;
  maReponse: ReponseSortie | null;
}

/** Sorties à venir d'un club, dans l'ordre des départs ; une sortie annulée reste jusqu'à son heure. */
export async function sortiesAVenir(
  d: Depots,
  club: ClubStocke,
  lecteurId: string | null,
  estMembre: boolean,
  maintenant: Date,
): Promise<SortieDeClub[]> {
  const bloques = lecteurId === null ? new Set<string>() : await idsBloques(d, lecteurId);
  const affichees: SortieDeClub[] = [];
  const sorties = (await d.social.evenementsDuClub(club.id))
    .filter((sortie) => !sortie.masque && !commencee(sortie, maintenant))
    .sort((a, b) => debutSortie(a).localeCompare(debutSortie(b)));
  for (const sortie of sorties) {
    const { id, titre, debutLe, fuseau } = sortie;
    const commun = { id, titre, debutLe, fuseau, annulee: sortie.annuleLe !== null };
    if (!estMembre) {
      if (bloques.has(sortie.createurId)) continue;
      affichees.push({ ...commun, heure: null, lieu: null, oui: null, maReponse: null });
      continue;
    }
    const reponses = await d.social.participantsEvenement(id);
    const maReponse = reponses.find((r) => r.usagerId === lecteurId)?.reponse ?? null;
    if (bloques.has(sortie.createurId) && maReponse === null) continue;
    const oui = reponses.filter((r) => r.reponse === 'oui').length;
    affichees.push({ ...commun, heure: sortie.heure, lieu: sortie.lieu, oui, maReponse });
  }
  return affichees;
}

/** Prochaines sorties des clubs d'une personne, pour l'accueil de Mon espace. */
export async function prochainesSortiesDe(
  usagerId: string,
  options?: OptionsStockage,
): Promise<(SortieDeClub & { club: string })[]> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const sorties: (SortieDeClub & { club: string })[] = [];
    for (const { clubId } of await d.social.clubsDuMembre(usagerId)) {
      const club = await d.social.club(clubId);
      if (!club || club.masque) continue;
      const siennes = await sortiesAVenir(d, club, usagerId, true, maintenant);
      sorties.push(...siennes.map((sortie) => ({ ...sortie, club: club.nom })));
    }
    return sorties.sort((a, b) => debutSortie(a).localeCompare(debutSortie(b)));
  });
}

export interface PageSortieClub {
  sortie: Pick<EvenementSportifStocke, 'id' | 'titre' | 'lieu' | 'debutLe' | 'heure' | 'fuseau' | 'description'>;
  club: { nom: string; slug: string };
  annulee: boolean;
  /** Commencée ou terminée : plus de réponse, plus de modification. */
  commencee: boolean;
  estAuteur: boolean;
  gerable: boolean;
  maReponse: ReponseSortie | null;
  /** Dans l'ordre des réponses ; les « non » ne sont que comptés. */
  oui: NomVu[];
  peutEtre: NomVu[];
  non: number;
}

/** Page d'une sortie, pour un membre du club ; null pour toute autre personne. */
export async function pageSortieClub(
  lecteurId: string,
  id: string,
  options?: OptionsStockage,
): Promise<PageSortieClub | null> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    if (!(await contenuSocialVisible(d, lecteurId, 'evenement', id))) return null;
    const sortie = await d.social.evenement(id);
    const club = sortie?.clubId ? await d.social.club(sortie.clubId) : null;
    if (!sortie || !club) return null;
    const bloques = await idsBloques(d, lecteurId);
    const reponses = await d.social.participantsEvenement(id);
    const visibles = reponses.filter((r) => !bloques.has(r.usagerId));
    const ids = visibles.map((r) => r.usagerId);
    const noms = await nomsVus(d, { usagerId: lecteurId, estAdmin: false }, ids, []);
    const nommes = (reponse: ReponseSortie) =>
      visibles.filter((r) => r.reponse === reponse).flatMap((r) => noms.get(r.usagerId) ?? []);
    const { titre, lieu, debutLe, heure, fuseau, description } = sortie;
    const estAuteur = sortie.createurId === lecteurId;
    return {
      sortie: { id, titre, lieu, debutLe, heure, fuseau, description },
      club: { nom: club.nom, slug: club.slug },
      annulee: sortie.annuleLe !== null,
      commencee: commencee(sortie, maintenant),
      estAuteur,
      gerable: peutGererSortie(rangDans(club, await d.social.membre(club.id, lecteurId)), estAuteur),
      maReponse: reponses.find((r) => r.usagerId === lecteurId)?.reponse ?? null,
      oui: nommes('oui'),
      peutEtre: nommes('peut-etre'),
      non: reponses.filter((r) => r.reponse === 'non').length,
    };
  });
}
