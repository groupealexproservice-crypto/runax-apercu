/**
 * Clubs : adresse, accès, rangs, invitations, publications, sorties à heure dite et régularité. Fonctions pures.
 *
 * - Un club se voit selon son accès : par tous, par les membres du site, ou par ses seuls membres. Le lieu, l'heure et
 *   les noms restent à ses membres dans tous les cas (lib/serveur/clubs.ts).
 * - Personne n'agit sur un rang égal ou supérieur au sien, ni ne donne un rang égal au sien.
 * - Un club ne classe pas au kilomètre : il compte les semaines courues. Une course par semaine suffit.
 */
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { SLUG_MAX, slugDepuis } from './campagnes';
import { sansDoublons } from './doublons';
import { debutDuJour, instantDe } from './fuseaux';
import type { SortieClassement } from './social';
import { echec, nettoyerTexte, premierDuMois, reussi, type Resultat } from './validation';

/** Qui voit le club : tout le monde, les membres du site (connectés), ou ses membres et les personnes invitées. */
export const ACCES_CLUB = ['public', 'membres', 'prive'] as const;
export type AccesClub = (typeof ACCES_CLUB)[number];
/** Accès d'un nouveau club, et des clubs créés avant ce réglage. */
export const ACCES_PAR_DEFAUT: AccesClub = 'membres';

export function estAccesClub(valeur: string): valeur is AccesClub {
  return (ACCES_CLUB as readonly string[]).includes(valeur);
}

/** Qui publie dans le club : son encadrement (administrateurs et animateurs), ou tous ses membres. */
export const PUBLICATION_CLUB = ['equipe', 'membres'] as const;
export type PublicationClub = (typeof PUBLICATION_CLUB)[number];

export function estPublicationClub(valeur: string): valeur is PublicationClub {
  return (PUBLICATION_CLUB as readonly string[]).includes(valeur);
}

export const ROLES_CLUB = ['admin', 'animateur', 'membre'] as const;
export type RoleClub = (typeof ROLES_CLUB)[number];

export function estRoleClub(valeur: string): valeur is RoleClub {
  return (ROLES_CLUB as readonly string[]).includes(valeur);
}

/** Réponse à une sortie : elle annonce une présence. La présence réelle n'est jamais relevée. */
export const REPONSES_SORTIE = ['oui', 'peut-etre', 'non'] as const;
export type ReponseSortie = (typeof REPONSES_SORTIE)[number];

export function estReponseSortie(valeur: string): valeur is ReponseSortie {
  return (REPONSES_SORTIE as readonly string[]).includes(valeur);
}

export const FUSEAU_CLUB_PAR_DEFAUT = 'America/Montreal';
/** Une transaction écrit au plus un avis par membre : la taille d'un club est bornée. */
export const MEMBRES_CLUB_MAX = 500;
export const PUBLICATION_MAX = 1000;
/** Publications montrées sur la page du club, les plus récentes d'abord. */
export const PUBLICATIONS_AFFICHEES = 20;
export const DUREES_INVITATION = [1, 7, 30] as const;
export const PLACES_INVITATION_MAX = 100;
export const INVITATIONS_ACTIVES_MAX = 20;

/** Adresses que les pages du site occupent sous /clubs. */
export const adressesReservees: readonly string[] = ['invitation', 'nouveau', 'gestion'];

/**
 * Adresse lisible d'un nouveau club, tirée de son nom. Déjà prise, ou réservée, elle reçoit un numéro. Elle ne change
 * plus ensuite, même si le nom change : un lien partagé reste bon. Un nom sans lettre latine donne « club ».
 */
export function adresseDeClub(nom: string, prises: ReadonlySet<string>): string {
  const tiree = slugDepuis(nom);
  const base = tiree.length < 3 ? 'club' : tiree;
  const libre = (adresse: string) => !prises.has(adresse) && !adressesReservees.includes(adresse);
  if (libre(base)) return base;
  for (let numero = 2; ; numero++) {
    const suffixe = `-${numero}`;
    const adresse = base.slice(0, SLUG_MAX - suffixe.length).replace(/-+$/, '') + suffixe;
    if (libre(adresse)) return adresse;
  }
}

/** Rang d'une personne dans un club : créateur 3, administrateur 2, animateur 1, membre 0 ; -1 hors du club. */
export type RangClub = number;
const RANG_DU_ROLE: Readonly<Record<RoleClub, RangClub>> = { admin: 2, animateur: 1, membre: 0 };
export const RANG_CREATEUR: RangClub = 3;
export const HORS_DU_CLUB: RangClub = -1;

export function rangDans(
  club: { createurId: string },
  membre: { usagerId: string; role: RoleClub } | null | undefined,
): RangClub {
  if (!membre) return HORS_DU_CLUB;
  return membre.usagerId === club.createurId ? RANG_CREATEUR : RANG_DU_ROLE[membre.role];
}

/** Encadrement : propose les sorties, invite, publie. */
export function encadre(rang: RangClub): boolean {
  return rang >= RANG_DU_ROLE.animateur;
}

/** Administration : règle le club, nomme et retire des membres. */
export function administre(rang: RangClub): boolean {
  return rang >= RANG_DU_ROLE.admin;
}

export function peutChangerRole(moi: RangClub, cible: RangClub, nouveau: RoleClub): boolean {
  return administre(moi) && cible > HORS_DU_CLUB && cible < moi && RANG_DU_ROLE[nouveau] < moi;
}

export function peutRetirerMembre(moi: RangClub, cible: RangClub): boolean {
  return administre(moi) && cible > HORS_DU_CLUB && cible < moi;
}

export function peutPublier(rang: RangClub, reglage: PublicationClub): boolean {
  return encadre(rang) || (rang > HORS_DU_CLUB && reglage === 'membres');
}

export function peutSupprimerPublication(p: { moi: RangClub; auteur: RangClub; estAuteur: boolean }): boolean {
  if (p.moi === HORS_DU_CLUB) return false;
  return p.estAuteur || (encadre(p.moi) && p.moi > p.auteur);
}

/** Modifier, annuler ou supprimer une sortie : qui l'a proposée, tant qu'il encadre, et l'administration du club. */
export function peutGererSortie(moi: RangClub, estAuteur: boolean): boolean {
  return administre(moi) || (encadre(moi) && estAuteur);
}

export interface InvitationValidee {
  jours: number;
  places: number;
}

/** Durée et nombre de personnes d'une invitation. */
export function validerInvitation(jours: string, places: string): Resultat<InvitationValidee> {
  const duree = DUREES_INVITATION.find((d) => String(d) === jours);
  const nombre = /^\d{1,3}$/.test(places) ? Number(places) : 0;
  if (duree === undefined) return echec([{ champ: 'jours', message: 'Choisissez une durée proposée.' }]);
  if (nombre < 1 || nombre > PLACES_INVITATION_MAX) {
    return echec([{ champ: 'places', message: `Indiquez de 1 à ${PLACES_INVITATION_MAX} personnes.` }]);
  }
  return reussi({ jours: duree, places: nombre });
}

/** Forme du jeton d'un lien d'invitation (lib/serveur/sessions.ts, « nouveauJeton »). */
export function estJetonInvitation(valeur: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(valeur);
}

export type EtatInvitation = 'valable' | 'expiree' | 'complete';

export function etatInvitation(
  invitation: { expireLe: string; places: number; utilisees: number },
  maintenant: Date,
): EtatInvitation {
  if (Date.parse(invitation.expireLe) <= maintenant.getTime()) return 'expiree';
  return invitation.utilisees >= invitation.places ? 'complete' : 'valable';
}

export function validerPublication(brut: string): Resultat<string> {
  const texte = nettoyerTexte(brut, true);
  if (texte.length === 0 || texte.length > PUBLICATION_MAX) {
    return echec([{ champ: 'texte', message: `Écrivez de 1 à ${PUBLICATION_MAX} caractères.` }]);
  }
  return reussi(texte);
}

export const HEURE_REGLE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/** Heure « HH:MM » d'un champ de formulaire ; vide, elle est absente (null). */
export function validerHeure(brut: string): Resultat<string | null> {
  const heure = brut.trim();
  if (heure === '') return reussi(null);
  if (!HEURE_REGLE.test(heure)) return echec([{ champ: 'heure', message: 'Indiquez une heure, de 00:00 à 23:59.' }]);
  return reussi(heure);
}

/** Instant du départ (ISO 8601, UTC) ; sans heure, le début de la journée dans le fuseau de la sortie. */
export function debutSortie(sortie: { debutLe: string; heure: string | null; fuseau: string }): string {
  return sortie.heure === null
    ? debutDuJour(sortie.debutLe, sortie.fuseau)
    : instantDe(sortie.debutLe, sortie.heure, sortie.fuseau);
}

/**
 * Départ d'une sortie dans la langue de la page : « dimanche 27 décembre 2026 à 09 h 00 », ou le jour seul sans l'heure.
 * L'heure est celle du club, telle qu'écrite : aucun fuseau n'entre dans le calcul.
 */
export function departEnClair(sortie: { debutLe: string; heure: string | null }, langue: Locale): string {
  const format = new Intl.DateTimeFormat(intlLocale[langue], {
    dateStyle: 'full',
    ...(sortie.heure === null ? {} : { timeStyle: 'short' }),
    timeZone: 'UTC',
  });
  const depart = format.format(new Date(`${sortie.debutLe}T${sortie.heure ?? '00:00'}:00.000Z`));
  return premierDuMois(depart.replace(' h ', '\u00a0h\u00a0'), langue);
}

/** Les trois morceaux d'une date de calendrier, pour un repère visuel : « dim. », « 27 », « déc. ». */
export function repereDuJour(jour: string, langue: Locale): { semaine: string; jour: string; mois: string } {
  const morceaux = new Intl.DateTimeFormat(intlLocale[langue], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).formatToParts(new Date(`${jour}T00:00:00.000Z`));
  const lire = (type: Intl.DateTimeFormatPartTypes) => morceaux.find((m) => m.type === type)?.value ?? '';
  return { semaine: lire('weekday'), jour: lire('day'), mois: lire('month') };
}

/** Longueur d'une présentation dans une carte du catalogue. */
const PRESENTATION_COURTE = 160;

/** Début d'une présentation, coupé entre deux mots : la page du club la donne en entier. */
export function presentationCourte(texte: string): string {
  const signes = [...texte];
  if (signes.length <= PRESENTATION_COURTE) return texte;
  const debut = signes.slice(0, PRESENTATION_COURTE + 1).join('');
  const entiers = debut.replace(/\s+\S*$/, '');
  return `${entiers.length < debut.length ? entiers : signes.slice(0, PRESENTATION_COURTE).join('')}…`;
}

export const SEMAINES_REGULARITE = 4;
const JOUR_MS = 24 * 60 * 60 * 1000;

export interface RangRegularite {
  usagerId: string;
  /** Semaines avec au moins une course partagée, sur les quatre dernières. */
  semaines: number;
  sorties: number;
}

/**
 * Régularité des quatre dernières semaines de sept jours, la dernière finissant le jour donné. Une course par semaine
 * suffit : ni les kilomètres, ni le nombre de sorties ne font passer devant quelqu'un. Seules comptent les courses à pied
 * partagées des membres donnés, chacune une fois.
 */
export function regulariteClub(
  membres: readonly string[],
  sorties: readonly SortieClassement[],
  fin: string,
): RangRegularite[] {
  const semaineDe = (date: string) => Math.floor((Date.parse(fin) - Date.parse(date)) / JOUR_MS / 7);
  return [...new Set(membres)]
    .map((usagerId): RangRegularite => {
      const siennes = sansDoublons(
        sorties.filter((sortie) => {
          const semaine = semaineDe(sortie.date);
          return (
            sortie.auteurId === usagerId &&
            sortie.sport === 'course' &&
            sortie.partage === 'membres' &&
            !sortie.masquee &&
            semaine >= 0 &&
            semaine < SEMAINES_REGULARITE
          );
        }),
      );
      return { usagerId, semaines: new Set(siennes.map((s) => semaineDe(s.date))).size, sorties: siennes.length };
    })
    .filter((rang) => rang.sorties > 0)
    .sort((a, b) => b.semaines - a.semaines || a.usagerId.localeCompare(b.usagerId));
}
