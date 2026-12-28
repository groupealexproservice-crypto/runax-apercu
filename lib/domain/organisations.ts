/**
 * Organisations (docs/organisations.md) : qui agit sur qui, le dernier compte qui administre, l'échéance d'une invitation.
 *
 * Un rôle ne vaut que dans son organisation, et n'ouvre rien ailleurs : ni journal, ni santé, ni messages, ni suivi d'une
 * personne. Un rôle de club, de coach ou de marque n'en donne aucun ici.
 */
import { nettoyerTexte, type Resultat } from './validation';

export const ROLES_ORGANISATION = ['administration', 'gestion', 'membre'] as const;
export type RoleOrganisation = (typeof ROLES_ORGANISATION)[number];

export function estRoleOrganisation(valeur: string): valeur is RoleOrganisation {
  return (ROLES_ORGANISATION as readonly string[]).includes(valeur);
}

export const NOM_ORGANISATION_MIN = 2;
export const NOM_ORGANISATION_MAX = 80;
/** Membres et invitations en attente, ensemble. */
export const PLACES_ORGANISATION_MAX = 500;
export const INVITATION_ORGANISATION_JOURS = 14;
export const JOURNAL_ORGANISATION_JOURS = 365;

/** Gestes gardés au journal d'une organisation. Refuser une invitation n'en est pas un : la personne ne doit rien à personne. */
export const GESTES_ORGANISATION = [
  'invitation',
  'invitation-retiree',
  'arrivee',
  'role',
  'depart',
  'retrait',
  'nom',
] as const;
export type GesteOrganisation = (typeof GESTES_ORGANISATION)[number];

/** Nom, rôles, journal : l'administration seule. */
export function administre(role: RoleOrganisation): boolean {
  return role === 'administration';
}

/** Voit la liste des membres et les invitations en attente. */
export function gere(role: RoleOrganisation): boolean {
  return role !== 'membre';
}

/** Inviter à ce rôle, retirer une invitation à ce rôle, retirer une personne qui a ce rôle. */
export function agitSur(role: RoleOrganisation, vise: RoleOrganisation): boolean {
  return administre(role) || (gere(role) && vise === 'membre');
}

/** Vrai si ce compte est le seul à administrer : son départ ou un rôle plus bas laisserait l'organisation sans personne. */
export function administreSeul(
  membres: readonly { usagerId: string; role: RoleOrganisation }[],
  usagerId: string,
): boolean {
  const administration = membres.filter(({ role }) => administre(role));
  return administration.length === 1 && administration[0]?.usagerId === usagerId;
}

export function finInvitation(maintenant: Date): string {
  return new Date(maintenant.getTime() + INVITATION_ORGANISATION_JOURS * 24 * 60 * 60 * 1000).toISOString();
}

export function invitationOuverte(invitation: { expireLe: string }, maintenant: Date): boolean {
  return invitation.expireLe > maintenant.toISOString();
}

export function validerNomOrganisation(brut: string): Resultat<string> {
  const nom = nettoyerTexte(brut);
  const longueur = [...nom].length;
  return longueur >= NOM_ORGANISATION_MIN && longueur <= NOM_ORGANISATION_MAX
    ? { ok: true, valeur: nom }
    : {
        ok: false,
        erreurs: [
          { champ: 'nom', message: `Le nom compte de ${NOM_ORGANISATION_MIN} à ${NOM_ORGANISATION_MAX} caractères.` },
        ],
      };
}
