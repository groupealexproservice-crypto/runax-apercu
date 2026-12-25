/**
 * Clubs (étape 3, docs/clubs.md) : catalogue, page, réglages, rangs, invitations et publications. Les règles pures sont
 * dans lib/domain/clubs.ts, les sorties dans ./sorties-club.ts, les avis dans ./avis.ts.
 *
 * Confidentialité : sans être membre, on lit le nom, la description, le titre et le jour des sorties, et l'effectif à
 * partir de SEUIL_PUBLIC membres. Le lieu, l'heure, les noms et les publications restent aux membres. Deux personnes en
 * blocage ne se voient pas sur la page du club ; seule la gestion, réservée à l'administration, montre tous les membres :
 * bloquer une responsable ne met pas à l'abri d'un retrait.
 *
 * Chaque geste verrouille le club : deux adhésions, deux départs ou un départ et une publication se suivent.
 */
import { randomUUID } from 'node:crypto';
import { SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import {
  ACCES_PAR_DEFAUT,
  administre,
  adresseDeClub,
  encadre,
  estAccesClub,
  estPublicationClub,
  estRoleClub,
  etatInvitation,
  FUSEAU_CLUB_PAR_DEFAUT,
  HORS_DU_CLUB,
  INVITATIONS_ACTIVES_MAX,
  MEMBRES_CLUB_MAX,
  peutChangerRole,
  peutPublier,
  peutRetirerMembre,
  peutSupprimerPublication,
  PLACES_INVITATION_MAX,
  PUBLICATION_MAX,
  PUBLICATIONS_AFFICHEES,
  rangDans,
  regulariteClub,
  SEMAINES_REGULARITE,
  validerInvitation,
  validerPublication,
  type AccesClub,
  type EtatInvitation,
  type RangClub,
  type RoleClub,
} from '@/lib/domain/clubs';
import { estFuseau, jourDans } from '@/lib/domain/fuseaux';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { autresMembres, prevenir } from './avis';
import { ErreurConflit, maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { ClubStocke, MembreClubStocke } from './modele';
import type { InvitationClubStockee } from './modele-decrit';
import { exigerAdresseConfirmee } from './securite-compte';
import { empreinteJeton, nouveauJeton } from './sessions';
import {
  contenuSocialVisible,
  descriptionSociale,
  estOuvert,
  idsBloques,
  nomsVus,
  nomSocial,
  pageApresDepart,
  partirDuClub,
  retirerClub,
  verifierCreateur,
  verifierCreation,
  type NomVu,
  type PageApresDepart,
} from './social';
import { sortiesAVenir, type SortieDeClub } from './sorties-club';

export interface SaisieClub {
  nom: string;
  description: string;
  /** Réglages ; absents, ceux du club, ou les réglages par défaut d'un nouveau club. */
  acces?: string;
  publication?: string;
  fuseau?: string;
}

type ReglagesClub = Pick<ClubStocke, 'nom' | 'description' | 'acces' | 'publication' | 'fuseau'>;

function reglagesValides(
  saisie: SaisieClub,
  actuels: Pick<ClubStocke, 'acces' | 'publication' | 'fuseau'>,
): ReglagesClub {
  const { acces = actuels.acces, publication = actuels.publication, fuseau = actuels.fuseau } = saisie;
  if (!estAccesClub(acces)) throw ErreurMetier.traduite('clubs.accessInvalid');
  if (!estPublicationClub(publication)) throw ErreurMetier.traduite('clubs.postingInvalid');
  if (!estFuseau(fuseau)) throw ErreurMetier.traduite('clubs.zoneInvalid');
  return {
    nom: nomSocial(saisie.nom, 'nom'),
    description: descriptionSociale(saisie.description),
    acces,
    publication,
    fuseau,
  };
}

/** Nouveau club, avec son créateur pour premier membre. */
export async function creerClub(
  usagerId: string,
  saisie: SaisieClub,
  options?: OptionsStockage,
): Promise<{ id: string; slug: string }> {
  const reglages = reglagesValides(saisie, {
    acces: ACCES_PAR_DEFAUT,
    publication: 'equipe',
    fuseau: FUSEAU_CLUB_PAR_DEFAUT,
  });
  const id = randomUUID();
  const creeLe = maintenantDe(options).toISOString();
  for (let essai = 0; ; essai++) {
    try {
      return await stockageDe(options).transaction(async (d) => {
        await verifierCreateur(d, usagerId);
        const slug = adresseDeClub(reglages.nom, new Set((await d.social.clubs()).map((club) => club.slug)));
        await d.social.insererClub({ id, slug, ...reglages, createurId: usagerId, creeLe, masque: false });
        await d.social.ajouterMembre({ clubId: id, usagerId, role: 'admin', rejointLe: creeLe, avis: true });
        return { id, slug };
      });
    } catch (erreur) {
      // Deux clubs du même nom créés en même temps : le second reprend avec le numéro suivant.
      if (!(erreur instanceof ErreurConflit) || essai >= 3) throw erreur;
    }
  }
}

/** Le club, verrouillé, et le rang de cette personne. Refusé s'il n'est plus là pour elle. */
async function clubDe(d: Depots, clubId: string, usagerId: string): Promise<{ club: ClubStocke; rang: RangClub }> {
  const club = await d.social.club(clubId, { verrouiller: true });
  if (!club || club.masque) throw ErreurMetier.traduite('social.clubUnavailable');
  return { club, rang: rangDans(club, await d.social.membre(clubId, usagerId)) };
}

export async function modifierClub(
  usagerId: string,
  clubId: string,
  saisie: SaisieClub,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const { club, rang } = await clubDe(d, clubId, usagerId);
    if (!administre(rang)) throw ErreurMetier.traduite('clubs.notAllowed');
    await d.social.modifierClub(clubId, reglagesValides(saisie, club));
  });
}

export async function supprimerClubCree(usagerId: string, clubId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await verifierCreation(d, usagerId, 'club', clubId);
    await d.signalements.marquerCiblesSupprimees(await retirerClub(d, clubId));
  });
}

/** Entrée dans un club verrouillé, par sa page ou par une invitation. */
async function ajouterAuClub(d: Depots, clubId: string, usagerId: string, maintenant: Date): Promise<void> {
  await exigerConfirmation(d, usagerId);
  if (await d.clubExclusions.trouver({ clubId, usagerId })) throw ErreurMetier.traduite('clubs.excluded');
  if ((await d.social.membres(clubId)).length >= MEMBRES_CLUB_MAX) {
    throw ErreurMetier.traduite('clubs.full', { max: MEMBRES_CLUB_MAX });
  }
  await d.social.ajouterMembre({
    clubId,
    usagerId,
    role: 'membre',
    rejointLe: maintenant.toISOString(),
    avis: true,
  });
}

/** Un club montre des lieux de rendez-vous : on y entre avec une adresse confirmée. */
async function exigerConfirmation(d: Depots, usagerId: string): Promise<void> {
  try {
    await exigerAdresseConfirmee(d, usagerId);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) throw ErreurMetier.traduite('clubs.emailUnconfirmed');
    throw erreur;
  }
}

export async function rejoindreClub(usagerId: string, clubId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await d.social.club(clubId, { verrouiller: true });
    // Ni masqué, ni privé, ni créé par une personne bloquée : sinon « pas disponible », sans dire pourquoi.
    if (!(await contenuSocialVisible(d, usagerId, 'club', clubId))) {
      throw ErreurMetier.traduite('social.clubUnavailable');
    }
    if (await d.social.membre(clubId, usagerId)) throw ErreurMetier.traduite('social.clubAlreadyMember');
    await ajouterAuClub(d, clubId, usagerId, maintenantDe(options));
  });
}

export async function quitterClub(
  usagerId: string,
  clubId: string,
  options?: OptionsStockage,
): Promise<PageApresDepart> {
  return stockageDe(options).transaction(async (d) => {
    await d.social.club(clubId, { verrouiller: true });
    if (!(await d.social.membre(clubId, usagerId))) throw ErreurMetier.traduite('social.clubNotMember');
    const retraits = await partirDuClub(d, clubId, usagerId);
    await d.signalements.marquerCiblesSupprimees(retraits);
    return retraits.clubs.length > 0 ? 'supprimee' : pageApresDepart(d, usagerId, 'club', clubId);
  });
}

/** Avis d'un club, coupés ou rétablis par un de ses membres (lib/domain/avis.ts : ce qu'un club coupé dit encore). */
export async function ecouterClub(
  usagerId: string,
  clubId: string,
  avis: boolean,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.social.membre(clubId, usagerId))) throw ErreurMetier.traduite('social.clubNotMember');
    await d.social.modifierMembre(clubId, usagerId, { avis });
  });
}

/** Le membre visé par un geste de l'administration, et les deux rangs. */
async function membreVise(d: Depots, clubId: string, moiId: string, cibleId: string) {
  const { club, rang } = await clubDe(d, clubId, moiId);
  if (!administre(rang)) throw ErreurMetier.traduite('clubs.notAllowed');
  const cible = await d.social.membre(clubId, cibleId);
  if (!cible) throw ErreurMetier.traduite('clubs.memberGone');
  return { rang, cible, rangCible: rangDans(club, cible) };
}

export async function changerRole(
  moiId: string,
  clubId: string,
  cibleId: string,
  role: string,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const { rang, cible, rangCible } = await membreVise(d, clubId, moiId, cibleId);
    if (!estRoleClub(role) || !peutChangerRole(rang, rangCible, role)) {
      throw ErreurMetier.traduite('clubs.rankTooHigh');
    }
    if (cible.role === role) return;
    await d.social.modifierMembre(clubId, cibleId, { role });
    // Un simple membre n'invite pas : ses liens s'arrêtent avec son rôle.
    if (role === 'membre') await d.clubInvitations.supprimer({ clubId, creeParId: cibleId });
    await prevenir(d, { type: 'club-role', clubId, evenementId: null }, [cibleId], maintenant);
  });
}

/** Retire un membre : il ne revient pas, même invité, tant que l'administration ne lève pas le retrait. */
export async function retirerMembreDuClub(
  moiId: string,
  clubId: string,
  cibleId: string,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const { rang, rangCible } = await membreVise(d, clubId, moiId, cibleId);
    if (!peutRetirerMembre(rang, rangCible)) throw ErreurMetier.traduite('clubs.rankTooHigh');
    await d.signalements.marquerCiblesSupprimees(await partirDuClub(d, clubId, cibleId));
    await d.clubExclusions.enregistrer({ clubId, usagerId: cibleId, excluLe: maintenant.toISOString() });
    await prevenir(d, { type: 'club-retrait', clubId, evenementId: null }, [cibleId], maintenant);
  });
}

export async function leverExclusion(
  moiId: string,
  clubId: string,
  cibleId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const { rang } = await clubDe(d, clubId, moiId);
    if (!administre(rang)) throw ErreurMetier.traduite('clubs.notAllowed');
    await d.clubExclusions.supprimer({ clubId, usagerId: cibleId });
  });
}

/**
 * Lien d'invitation. Le jeton n'est rendu qu'ici : le serveur n'en garde que l'empreinte. L'encadrement invite dans tous
 * les clubs ; dans un club privé, c'est la seule entrée.
 */
export async function creerInvitation(
  usagerId: string,
  clubId: string,
  saisie: { jours: string; places: string },
  options?: OptionsStockage,
): Promise<{ id: string; jeton: string; expireLe: string }> {
  const validation = validerInvitation(saisie.jours, saisie.places);
  if (!validation.ok) {
    throw validation.erreurs[0]?.champ === 'jours'
      ? ErreurMetier.traduite('clubs.invitationDays')
      : ErreurMetier.traduite('clubs.invitationPlaces', { max: PLACES_INVITATION_MAX });
  }
  const { jours, places } = validation.valeur;
  const maintenant = maintenantDe(options);
  const expireLe = new Date(maintenant.getTime() + jours * 24 * 60 * 60 * 1000).toISOString();
  const id = randomUUID();
  const jeton = nouveauJeton();
  await stockageDe(options).transaction(async (d) => {
    const { rang } = await clubDe(d, clubId, usagerId);
    if (!encadre(rang)) throw ErreurMetier.traduite('clubs.notAllowed');
    const enCours = (await d.clubInvitations.liste({ clubId })).filter(
      (invitation) => etatInvitation(invitation, maintenant) === 'valable',
    );
    if (enCours.length >= INVITATIONS_ACTIVES_MAX) {
      throw ErreurMetier.traduite('clubs.invitationsMax', { max: INVITATIONS_ACTIVES_MAX });
    }
    await d.clubInvitations.inserer({
      id,
      clubId,
      creeParId: usagerId,
      empreinte: empreinteJeton(jeton),
      creeLe: maintenant.toISOString(),
      expireLe,
      places,
      utilisees: 0,
    });
  });
  return { id, jeton, expireLe };
}

/** Retire une invitation : la sienne, ou n'importe laquelle pour l'administration du club. */
export async function retirerInvitation(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const invitation = await d.clubInvitations.trouver({ id });
    const rang = invitation && (await clubDe(d, invitation.clubId, usagerId)).rang;
    if (!invitation || rang === null || !(administre(rang) || (encadre(rang) && invitation.creeParId === usagerId))) {
      throw ErreurMetier.traduite('clubs.invitationGone');
    }
    await d.clubInvitations.supprimer({ id });
  });
}

export interface InvitationLue {
  club: { nom: string; description: string };
  /** « exclu » : la personne a été retirée du club ; « deja » : elle en est membre. */
  etat: EtatInvitation | 'exclu' | 'deja';
  /** Adresse du club, pour un membre. */
  slug: string | null;
}

/** Ce que montre la page d'une invitation. L'ouvrir ne change rien, et ne dit pas qui invite. Null : lien inconnu. */
export async function lireInvitation(
  lecteurId: string | null,
  jeton: string,
  options?: OptionsStockage,
): Promise<InvitationLue | null> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const invitation = await d.clubInvitations.trouver({ empreinte: empreinteJeton(jeton) });
    const club = invitation && (await d.social.club(invitation.clubId));
    if (!club || club.masque) return null;
    const membre = lecteurId !== null && (await d.social.membre(club.id, lecteurId)) !== null;
    const exclu =
      lecteurId !== null && (await d.clubExclusions.trouver({ clubId: club.id, usagerId: lecteurId })) !== null;
    return {
      club: { nom: club.nom, description: club.description },
      etat: membre ? 'deja' : exclu ? 'exclu' : etatInvitation(invitation, maintenant),
      slug: membre ? club.slug : null,
    };
  });
}

/** Entre dans le club par une invitation. Renvoie l'adresse du club ; un membre y revient sans prendre de place. */
export async function accepterInvitation(usagerId: string, jeton: string, options?: OptionsStockage): Promise<string> {
  const maintenant = maintenantDe(options);
  const empreinte = empreinteJeton(jeton);
  const invalide = ErreurMetier.traduite('clubs.invitationInvalid');
  return stockageDe(options).transaction(async (d) => {
    const lue = await d.clubInvitations.trouver({ empreinte });
    if (!lue) throw invalide;
    // Le club d'abord ; l'invitation se relit sous ce verrou : la dernière place ne se prend qu'une fois.
    const club = await d.social.club(lue.clubId, { verrouiller: true });
    const invitation = await d.clubInvitations.trouver({ empreinte }, { verrouiller: true });
    if (!club || club.masque || !invitation) throw invalide;
    if (await d.social.membre(club.id, usagerId)) return club.slug;
    if ((await idsBloques(d, usagerId)).has(club.createurId)) throw invalide;
    if (etatInvitation(invitation, maintenant) !== 'valable') throw invalide;
    await ajouterAuClub(d, club.id, usagerId, maintenant);
    await d.clubInvitations.modifier({ id: invitation.id }, { utilisees: invitation.utilisees + 1 });
    return club.slug;
  });
}

/** Publication dans un club, par son encadrement ou par tous ses membres selon le réglage. Renvoie son identifiant. */
export async function publier(
  usagerId: string,
  clubId: string,
  texteBrut: string,
  options?: OptionsStockage,
): Promise<string> {
  const texte = validerPublication(texteBrut);
  const maintenant = maintenantDe(options);
  const id = randomUUID();
  await stockageDe(options).transaction(async (d) => {
    const { club, rang } = await clubDe(d, clubId, usagerId);
    if (!peutPublier(rang, club.publication)) throw ErreurMetier.traduite('clubs.postNotAllowed');
    if (!texte.ok) throw ErreurMetier.traduite('clubs.postLength', { max: PUBLICATION_MAX });
    await d.clubPublications.inserer({
      id,
      clubId,
      auteurId: usagerId,
      texte: texte.valeur,
      creeLe: maintenant.toISOString(),
      masque: false,
    });
    const autres = await autresMembres(d, clubId, usagerId);
    await prevenir(d, { type: 'publication', clubId, evenementId: null }, autres, maintenant);
  });
  return id;
}

/** Retire une publication : la sienne, ou celle d'un rang inférieur. Masquée par l'équipe du site, elle reste contestable. */
export async function supprimerPublication(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  const partie = ErreurMetier.traduite('clubs.postGone');
  await stockageDe(options).transaction(async (d) => {
    const publication = await d.clubPublications.trouver({ id });
    if (!publication || publication.masque) throw partie;
    const { club, rang } = await clubDe(d, publication.clubId, usagerId);
    const auteur = rangDans(club, await d.social.membre(club.id, publication.auteurId));
    if (!peutSupprimerPublication({ moi: rang, auteur, estAuteur: publication.auteurId === usagerId })) throw partie;
    await d.clubPublications.supprimer({ id });
    await d.signalements.marquerCiblesSupprimees({ publications: [id] });
  });
}

/** Clubs que cette personne, ou un visiteur (null), peut ouvrir. */
async function clubsOuverts(d: Depots, lecteurId: string | null) {
  const adhesions = new Map(
    lecteurId === null ? [] : (await d.social.clubsDuMembre(lecteurId)).map((membre) => [membre.clubId, membre]),
  );
  const bloques = lecteurId === null ? new Set<string>() : await idsBloques(d, lecteurId);
  return (await d.social.clubs())
    .filter((club) => lecteurId !== null || club.acces === 'public')
    .filter((club) => estOuvert(club, { bloques, participe: adhesions.has(club.id), club: null }))
    .map((club) => ({ club, membre: adhesions.get(club.id) ?? null }));
}

/** Effectif montré : à tous à partir de SEUIL_PUBLIC membres, aux membres toujours. */
function effectifMontre(nombre: number, estMembre: boolean): number | null {
  return estMembre || nombre >= SEUIL_PUBLIC ? nombre : null;
}

export interface CarteClub {
  slug: string;
  nom: string;
  description: string;
  acces: AccesClub;
  effectif: number | null;
  /** Rôle de la personne ; null si elle n'en est pas membre. */
  role: RoleClub | null;
  estCreateur: boolean;
}

/** Catalogue : ses propres clubs d'abord, puis les autres, chacun par nom. */
export async function catalogueClubs(lecteurId: string | null, options?: OptionsStockage): Promise<CarteClub[]> {
  return stockageDe(options).lire(async (d) => {
    const effectifs = await d.social.effectifs();
    return (await clubsOuverts(d, lecteurId))
      .map(({ club, membre }) => ({
        slug: club.slug,
        nom: club.nom,
        description: club.description,
        acces: club.acces,
        effectif: effectifMontre(effectifs.get(club.id) ?? 0, membre !== null),
        role: membre?.role ?? null,
        estCreateur: club.createurId === lecteurId,
      }))
      .sort((a, b) => Number(b.role !== null) - Number(a.role !== null) || a.nom.localeCompare(b.nom, 'fr'));
  });
}

/** Clubs dont cette personne est membre, par nom. */
export async function mesClubs(
  usagerId: string,
  options?: OptionsStockage,
): Promise<{ id: string; slug: string; nom: string }[]> {
  return stockageDe(options).lire(async (d) =>
    (await clubsOuverts(d, usagerId))
      .filter(({ membre }) => membre !== null)
      .map(({ club: { id, slug, nom } }) => ({ id, slug, nom }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
  );
}

/** Adresse lisible d'un club, à partir de l'identifiant des anciens liens ; null si la personne ne peut pas l'ouvrir. */
export async function adresseDuClub(
  lecteurId: string | null,
  id: string,
  options?: OptionsStockage,
): Promise<string | null> {
  return stockageDe(options).lire(async (d) => {
    const club = await d.social.club(id);
    return club && (await peutOuvrir(d, lecteurId, club)) ? club.slug : null;
  });
}

async function peutOuvrir(d: Depots, lecteurId: string | null, club: ClubStocke): Promise<boolean> {
  if (lecteurId === null) return club.acces === 'public' && !club.masque;
  return (await contenuSocialVisible(d, lecteurId, 'club', club.id)) !== null;
}

export interface PublicationAffichee extends NomVu {
  id: string;
  texte: string;
  creeLe: string;
  estAuteur: boolean;
  supprimable: boolean;
}

export interface PageClub {
  club: Pick<ClubStocke, 'id' | 'slug' | 'nom' | 'description' | 'acces' | 'publication' | 'fuseau'>;
  rang: RangClub;
  estMembre: boolean;
  estCreateur: boolean;
  /** Seul membre : son départ retire le club (partirDuClub). */
  estSeulMembre: boolean;
  /** Retirée du club par son administration. */
  exclu: boolean;
  /** Avis de ce club, pour un membre. */
  avis: boolean;
  effectif: number | null;
  sorties: SortieDeClub[];
  /** Vides pour qui n'est pas membre. */
  membres: (NomVu & { role: RoleClub; estCreateur: boolean })[];
  publications: PublicationAffichee[];
  regularite: (NomVu & { semaines: number; sorties: number })[];
  challenges: { id: string; titre: string; debut: string; fin: string }[];
}

/** Ce que la page d'un club montre à cette personne, ou à un visiteur ; null si elle ne peut pas l'ouvrir. */
export async function pageClub(
  lecteurId: string | null,
  slug: string,
  options?: OptionsStockage,
): Promise<PageClub | null> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const club = await d.social.clubParSlug(slug);
    if (!club || !(await peutOuvrir(d, lecteurId, club))) return null;
    const membres = await d.social.membres(club.id);
    const moi = membres.find((membre) => membre.usagerId === lecteurId) ?? null;
    const rang = rangDans(club, moi);
    const { id, nom, description, acces, publication, fuseau } = club;
    const commun = {
      club: { id, slug, nom, description, acces, publication, fuseau },
      rang,
      estCreateur: club.createurId === lecteurId,
      effectif: effectifMontre(membres.length, moi !== null),
      sorties: await sortiesAVenir(d, club, lecteurId, moi !== null, maintenant),
    };
    if (lecteurId === null || moi === null) {
      const exclu =
        lecteurId !== null && (await d.clubExclusions.trouver({ clubId: id, usagerId: lecteurId })) !== null;
      const vide = { membres: [], publications: [], regularite: [], challenges: [] };
      return { ...commun, ...vide, estMembre: false, estSeulMembre: false, exclu, avis: false };
    }
    const bloques = await idsBloques(d, lecteurId);
    const visibles = membres.filter((membre) => !bloques.has(membre.usagerId));
    // Les personnes en blocage sont déjà écartées : il ne reste qu'à savoir quels profils sont ouverts.
    const vue = { usagerId: lecteurId, estAdmin: false };
    const ids = visibles.map((membre) => membre.usagerId);
    const noms = await nomsVus(d, vue, ids, []);
    return {
      ...commun,
      estMembre: true,
      estSeulMembre: membres.length === 1,
      exclu: false,
      avis: moi.avis,
      membres: parRang(club, visibles).flatMap((membre) => {
        const nom = noms.get(membre.usagerId);
        return nom ? [{ ...nom, role: membre.role, estCreateur: membre.usagerId === club.createurId }] : [];
      }),
      publications: await publicationsDe(d, club, membres, { lecteurId, rang, noms }),
      regularite: await regulariteDe(d, club, noms, maintenant),
      challenges: (await d.social.challenges())
        .filter((c) => c.clubId === id && !c.masque && !bloques.has(c.createurId))
        .map((c) => ({ id: c.id, titre: c.titre, debut: c.debut, fin: c.fin })),
    };
  });
}

async function pseudosDe(d: Depots, membres: readonly MembreClubStocke[]): Promise<Map<string, string>> {
  return new Map((await d.usagers.parIds(membres.map((m) => m.usagerId))).map((u) => [u.id, u.pseudo]));
}

/** Du plus haut rang au plus bas ; à rang égal, dans l'ordre d'arrivée. */
function parRang(club: ClubStocke, membres: readonly MembreClubStocke[]): MembreClubStocke[] {
  return [...membres].sort((a, b) => rangDans(club, b) - rangDans(club, a) || a.rejointLe.localeCompare(b.rejointLe));
}

/** Les plus récentes, sans celles que l'équipe a masquées ni celles d'une personne en blocage avec le lecteur. */
async function publicationsDe(
  d: Depots,
  club: ClubStocke,
  membres: readonly MembreClubStocke[],
  lecteur: { lecteurId: string; rang: RangClub; noms: ReadonlyMap<string, NomVu> },
): Promise<PublicationAffichee[]> {
  const rangs = new Map(membres.map((membre) => [membre.usagerId, rangDans(club, membre)]));
  return (await d.clubPublications.liste({ clubId: club.id, masque: false }, { recentes: true }))
    .flatMap((p) => {
      const nom = lecteur.noms.get(p.auteurId);
      if (!nom) return [];
      const estAuteur = p.auteurId === lecteur.lecteurId;
      const auteur = rangs.get(p.auteurId) ?? HORS_DU_CLUB;
      const supprimable = peutSupprimerPublication({ moi: lecteur.rang, auteur, estAuteur });
      return [{ ...nom, id: p.id, texte: p.texte, creeLe: p.creeLe, estAuteur, supprimable }];
    })
    .slice(0, PUBLICATIONS_AFFICHEES);
}

/** Régularité des quatre dernières semaines, d'après les seules courses que chacun partage avec les membres du site. */
async function regulariteDe(
  d: Depots,
  club: ClubStocke,
  noms: ReadonlyMap<string, NomVu>,
  maintenant: Date,
): Promise<PageClub['regularite']> {
  const ids = [...noms.keys()];
  const fin = jourDans(maintenant, club.fuseau);
  const debut = ajouterJoursIso(fin, 1 - 7 * SEMAINES_REGULARITE);
  const courses = await d.sorties.distancesPartagees(ids, debut, fin);
  // À égalité de semaines, l'ordre des noms : rien à y lire.
  return regulariteClub(ids, courses, fin)
    .flatMap(({ usagerId, semaines, sorties }) => {
      const nom = noms.get(usagerId);
      return nom ? [{ ...nom, semaines, sorties }] : [];
    })
    .sort((a, b) => b.semaines - a.semaines || a.pseudo.localeCompare(b.pseudo, 'fr'));
}

export interface GestionClub {
  club: PageClub['club'];
  rang: RangClub;
  administre: boolean;
  estCreateur: boolean;
  /** Tous les membres, pour l'administration ; `modifiable` : d'un rang inférieur au sien. */
  membres: { usagerId: string; pseudo: string; role: RoleClub; estCreateur: boolean; modifiable: boolean }[];
  exclus: { usagerId: string; pseudo: string; excluLe: string }[];
  /** Toutes pour l'administration, les siennes pour un animateur. */
  invitations: (Pick<InvitationClubStockee, 'id' | 'creeLe' | 'expireLe' | 'places' | 'utilisees'> & {
    pseudo: string;
    etat: EtatInvitation;
  })[];
}

/** Page de gestion d'un club, pour son encadrement ; null pour toute autre personne. */
export async function gestionClub(
  usagerId: string,
  slug: string,
  options?: OptionsStockage,
): Promise<GestionClub | null> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const club = await d.social.clubParSlug(slug);
    if (!club || club.masque) return null;
    const membres = await d.social.membres(club.id);
    const rang = rangDans(
      club,
      membres.find((membre) => membre.usagerId === usagerId),
    );
    if (!encadre(rang)) return null;
    const admin = administre(rang);
    const pseudos = await pseudosDe(d, membres);
    const exclusions = admin ? await d.clubExclusions.liste({ clubId: club.id }) : [];
    const exclus = new Map((await d.usagers.parIds(exclusions.map((x) => x.usagerId))).map((u) => [u.id, u.pseudo]));
    const invitations = await d.clubInvitations.liste(
      admin ? { clubId: club.id } : { clubId: club.id, creeParId: usagerId },
    );
    const { id, nom, description, acces, publication, fuseau } = club;
    return {
      club: { id, slug, nom, description, acces, publication, fuseau },
      rang,
      administre: admin,
      estCreateur: club.createurId === usagerId,
      membres: admin
        ? parRang(club, membres).map((membre) => ({
            usagerId: membre.usagerId,
            pseudo: pseudos.get(membre.usagerId) ?? '',
            role: membre.role,
            estCreateur: membre.usagerId === club.createurId,
            modifiable: peutRetirerMembre(rang, rangDans(club, membre)),
          }))
        : [],
      exclus: exclusions.map((x) => ({
        usagerId: x.usagerId,
        pseudo: exclus.get(x.usagerId) ?? '',
        excluLe: x.excluLe,
      })),
      invitations: invitations.map((i) => ({
        id: i.id,
        creeLe: i.creeLe,
        expireLe: i.expireLe,
        places: i.places,
        utilisees: i.utilisees,
        pseudo: pseudos.get(i.creeParId) ?? '',
        etat: etatInvitation(i, maintenant),
      })),
    };
  });
}
