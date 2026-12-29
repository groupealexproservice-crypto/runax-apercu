/**
 * Organisations (docs/organisations.md) : ce que lit une personne qui en fait partie, ses gestes, et ceux de l'équipe.
 *
 * **Espace fermé** tant que RUNAX_ORGANISATIONS n'est pas « true » : rien ne s'y crée, ne s'y lit ni ne s'y rejoint. Partir et
 * refuser restent toujours possibles.
 *
 * Confidentialité : une organisation ne connaît d'une personne que son pseudo, son rôle et sa date d'arrivée. Aucune autre
 * règle d'accès du site ne lit ces tables (tests/unit/organisations.test.ts). L'organisation d'autrui se comporte comme une
 * organisation inconnue.
 */
import { randomUUID } from 'node:crypto';
import type { ActionAudit } from '@/lib/domain/audit';
import { normaliserPseudo } from '@/lib/domain/comptes';
import type { Vue } from '@/lib/domain/communaute';
import {
  administre,
  administreSeul,
  agitSur,
  estRoleOrganisation,
  finInvitation,
  gere,
  invitationOuverte,
  PLACES_ORGANISATION_MAX,
  ROLES_ORGANISATION,
  validerNomOrganisation,
  type GesteOrganisation,
  type RoleOrganisation,
} from '@/lib/domain/organisations';
import { reprendNomDuSite } from '@/lib/domain/social';
import type { Locale } from '@/lib/i18n/locales';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';
import { exigerEquipe } from './acces-equipe';
import { noterEvenement } from './audit';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { InvitationOrganisationStockee, MembreOrganisationStocke, OrganisationStockee } from './modele-decrit';
import { exigerAdresseConfirmee } from './securite-compte';
import { idsBloques } from './social';

/** Ouverture de l'espace, décidée hors du code. Absente ou autre que « true » : fermé. */
export const organisationsOuvertes = (): boolean => process.env.RUNAX_ORGANISATIONS?.trim() === 'true';

export type RefusOrganisation = keyof (typeof textesOrganisations)['fr']['refus'];

/** Refus montré à une personne connectée, dans la langue de sa page. */
export class ErreurOrganisation extends ErreurMetier {
  readonly raison: RefusOrganisation;

  constructor(raison: RefusOrganisation) {
    super(textesOrganisations.fr.refus[raison]);
    this.raison = raison;
  }

  override dans(langue: Locale): string {
    return textesOrganisations[langue].refus[this.raison];
  }
}

function exigerOuverte(): void {
  if (!organisationsOuvertes()) throw new ErreurOrganisation('ferme');
}

/** Les appartenances qui comptent : suspendue par une reprise, une personne n'est ni lue, ni comptée, ni autorisée. */
const EN_COURS = { suspenduLe: null } as const;

/** L'organisation, verrouillée, et l'appartenance de la personne, même suspendue. Un seul refus : inconnue. */
async function appartenance(
  d: Depots,
  organisationId: string,
  usagerId: string,
): Promise<{ organisation: OrganisationStockee; moi: MembreOrganisationStocke }> {
  const organisation = await d.organisations.trouver({ id: organisationId }, { verrouiller: true });
  const moi = organisation && (await d.organisationMembres.trouver({ organisationId, usagerId }));
  if (!organisation || !moi) throw new ErreurOrganisation('inconnue');
  return { organisation, moi };
}

/** Geste de la gestion : espace et organisation ouverts, puis rôle. L'organisation est verrouillée. */
async function pourGerer(d: Depots, organisationId: string, usagerId: string): Promise<MembreOrganisationStocke> {
  exigerOuverte();
  const { organisation, moi } = await appartenance(d, organisationId, usagerId);
  if (moi.suspenduLe !== null) throw new ErreurOrganisation('inconnue');
  if (organisation.fermeeLe !== null) throw new ErreurOrganisation('ferme');
  if (!gere(moi.role)) throw new ErreurOrganisation('droit');
  return moi;
}

/**
 * Retient un compte jusqu'à la fin du geste : sa suppression passe avant ou après, jamais pendant. Faux s'il n'existe plus. À
 * appeler une fois l'organisation verrouillée et avant ses invitations : tous les gestes attendent dans le même ordre.
 */
const retenirCompte = (d: Depots, usagerId: string): Promise<boolean> =>
  d.usagers.verrouiller(usagerId, { sansCle: true });

async function noter(
  d: Depots,
  organisationId: string,
  geste: GesteOrganisation,
  acteurId: string | null,
  options: OptionsStockage | undefined,
  vise: { cibleId?: string; role?: RoleOrganisation } = {},
): Promise<void> {
  await d.organisationGestes.inserer({
    id: randomUUID(),
    organisationId,
    geste,
    acteurId,
    cibleId: vise.cibleId ?? null,
    role: vise.role ?? null,
    creeLe: maintenantDe(options).toISOString(),
  });
}

/** Nom enregistrable. Il ne reprend pas celui du site : une invitation passerait pour officielle. */
function nomRetenu(brut: string): string {
  const nom = validerNomOrganisation(brut);
  if (!nom.ok) throw new ErreurOrganisation('nom');
  if (reprendNomDuSite(nom.valeur)) throw new ErreurOrganisation('reserve');
  return nom.valeur;
}

async function pseudosDe(d: Depots, ids: readonly (string | null)[]): Promise<(id: string | null) => string | null> {
  const comptes = await d.usagers.parIds([...new Set(ids.filter((id) => id !== null))]);
  const noms = new Map(comptes.map(({ id, pseudo }) => [id, pseudo]));
  return (id) => (id === null ? null : (noms.get(id) ?? null));
}

// Lectures.

export interface MesOrganisations {
  /** `suspendu` : il faut une nouvelle invitation pour revenir ; partir reste possible. */
  membre: { id: string; nom: string; role: RoleOrganisation; rejointLe: string; suspendu: boolean }[];
  invitations: { organisationId: string; nom: string; role: RoleOrganisation; expireLe: string }[];
  /** Fermées par l'équipe : plus rien ne s'y lit, et partir reste possible. */
  fermees: { id: string; nom: string }[];
}

/** Organisations de la personne et invitations à son nom, encore valables. */
export async function mesOrganisations(usagerId: string, options?: OptionsStockage): Promise<MesOrganisations> {
  if (!organisationsOuvertes()) return { membre: [], invitations: [], fermees: [] };
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const membre = await d.organisationMembres.liste({ usagerId });
    const invitations = (await d.organisationInvitations.liste({ usagerId })).filter((i) =>
      invitationOuverte(i, maintenant),
    );
    const organisations = await d.organisations.liste({
      id: [...membre, ...invitations].map(({ organisationId }) => organisationId),
    });
    const noms = new Map(organisations.filter((o) => o.fermeeLe === null).map(({ id, nom }) => [id, nom]));
    const siennes = new Set(membre.map(({ organisationId }) => organisationId));
    return {
      fermees: organisations
        .filter((o) => o.fermeeLe !== null && siennes.has(o.id))
        .map(({ id, nom }) => ({ id, nom })),
      membre: membre.flatMap(({ organisationId: id, role, rejointLe, suspenduLe }) => {
        const nom = noms.get(id);
        return nom === undefined ? [] : [{ id, nom, role, rejointLe, suspendu: suspenduLe !== null }];
      }),
      invitations: invitations.flatMap(({ organisationId, role, expireLe }) => {
        const nom = noms.get(organisationId);
        return nom === undefined ? [] : [{ organisationId, nom, role, expireLe }];
      }),
    };
  });
}

export interface PageOrganisation {
  id: string;
  nom: string;
  role: RoleOrganisation;
  rejointLe: string;
  /** Pseudos des personnes qui administrent : à qui parler. */
  administration: string[];
  /** Pour la gestion et l'administration. */
  membres: { usagerId: string; pseudo: string; role: RoleOrganisation; rejointLe: string }[] | null;
  invitations: { usagerId: string; pseudo: string; role: RoleOrganisation; expireLe: string }[] | null;
  /** Pour l'administration. Un compte supprimé n'y a plus de nom. */
  journal:
    | {
        geste: GesteOrganisation;
        acteur: string | null;
        cible: string | null;
        role: RoleOrganisation | null;
        creeLe: string;
      }[]
    | null;
}

/** Page d'une organisation, selon le rôle. Null : inconnue, fermée, ou la personne n'en fait pas partie. */
export async function pageOrganisation(
  usagerId: string,
  organisationId: string,
  options?: OptionsStockage,
): Promise<PageOrganisation | null> {
  if (!organisationsOuvertes()) return null;
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const organisation = await d.organisations.trouver({ id: organisationId, fermeeLe: null });
    const moi = organisation && (await d.organisationMembres.trouver({ ...EN_COURS, organisationId, usagerId }));
    if (!moi) return null;
    const [gestion, administration] = [gere(moi.role), administre(moi.role)];
    const membres = await d.organisationMembres.liste(
      gestion ? { ...EN_COURS, organisationId } : { ...EN_COURS, organisationId, role: 'administration' },
    );
    const invitations = gestion
      ? (await d.organisationInvitations.liste({ organisationId })).filter((i) => invitationOuverte(i, maintenant))
      : [];
    const gestes = administration ? await d.organisationGestes.liste({ organisationId }, { recentes: true }) : [];
    const pseudo = await pseudosDe(d, [
      ...[...membres, ...invitations].map((ligne) => ligne.usagerId),
      ...gestes.flatMap(({ acteurId, cibleId }) => [acteurId, cibleId]),
    ]);
    const nomme = <T extends { usagerId: string }>(ligne: T) => ({ ...ligne, pseudo: pseudo(ligne.usagerId) ?? '' });
    return {
      id: organisation.id,
      nom: organisation.nom,
      role: moi.role,
      rejointLe: moi.rejointLe,
      administration: membres.filter(({ role }) => administre(role)).map((membre) => nomme(membre).pseudo),
      membres: gestion ? membres.map(({ usagerId, role, rejointLe }) => nomme({ usagerId, role, rejointLe })) : null,
      invitations: gestion
        ? invitations.map(({ usagerId, role, expireLe }) => nomme({ usagerId, role, expireLe }))
        : null,
      journal: administration
        ? gestes.map(({ geste, acteurId, cibleId, role, creeLe }) => ({
            geste,
            acteur: pseudo(acteurId),
            cible: pseudo(cibleId),
            role,
            creeLe,
          }))
        : null,
    };
  });
}

// Invitations : au nom d'un compte. Aucun lien ne circule, donc transmettre une invitation n'ouvre rien.

const ecrireInvitation = async (
  d: Depots,
  organisationId: string,
  usagerId: string,
  role: RoleOrganisation,
  options: OptionsStockage | undefined,
): Promise<void> => {
  const maintenant = maintenantDe(options);
  const invitation: InvitationOrganisationStockee = {
    organisationId,
    usagerId,
    role,
    creeLe: maintenant.toISOString(),
    expireLe: finInvitation(maintenant),
  };
  await d.organisationInvitations.enregistrer(invitation);
};

/** Invite un compte par son pseudo. Une nouvelle invitation remplace la précédente. */
export async function inviterDansOrganisation(
  moiId: string,
  organisationId: string,
  saisie: { pseudo: string; role: string },
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const moi = await pourGerer(d, organisationId, moiId);
    const { role } = saisie;
    if (!estRoleOrganisation(role) || !agitSur(moi.role, role)) throw new ErreurOrganisation('droit');
    const invite = await d.usagers.parPseudoNormalise(normaliserPseudo(saisie.pseudo));
    // Un compte absent et une personne qui a bloqué celle qui invite donnent la même réponse.
    if (!invite || (await idsBloques(d, moiId)).has(invite.id)) throw new ErreurOrganisation('personne');
    if (!(await retenirCompte(d, invite.id))) throw new ErreurOrganisation('personne');
    if (await d.organisationMembres.trouver({ ...EN_COURS, organisationId, usagerId: invite.id })) {
      throw new ErreurOrganisation('deja');
    }
    const existante = await d.organisationInvitations.trouver({ organisationId, usagerId: invite.id });
    if (existante && !agitSur(moi.role, existante.role)) throw new ErreurOrganisation('droit');
    const places =
      (await d.organisationMembres.compter({ ...EN_COURS, organisationId })) +
      (await d.organisationInvitations.compter({ organisationId })) -
      (existante ? 1 : 0);
    if (places >= PLACES_ORGANISATION_MAX) throw new ErreurOrganisation('complet');
    await ecrireInvitation(d, organisationId, invite.id, role, options);
    await noter(d, organisationId, 'invitation', moiId, options, { cibleId: invite.id, role });
  });
}

export async function retirerInvitationOrganisation(
  moiId: string,
  organisationId: string,
  inviteId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const moi = await pourGerer(d, organisationId, moiId);
    const cle = { organisationId, usagerId: inviteId };
    const presente = await retenirCompte(d, inviteId);
    const invitation = presente && (await d.organisationInvitations.trouver(cle));
    if (!invitation) throw new ErreurOrganisation('invitation');
    if (!agitSur(moi.role, invitation.role)) throw new ErreurOrganisation('droit');
    await d.organisationInvitations.supprimer(cle);
    await noter(d, organisationId, 'invitation-retiree', moiId, options, { cibleId: inviteId, role: invitation.role });
  });
}

/** Accepte l'invitation faite à ce compte. Un second envoi ne change rien : la personne est déjà membre. */
export async function accepterInvitationOrganisation(
  usagerId: string,
  organisationId: string,
  options?: OptionsStockage,
): Promise<void> {
  exigerOuverte();
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    // L'organisation d'abord : un retrait ou une fermeture au même moment passe avant ou après, jamais pendant.
    const organisation = await d.organisations.trouver({ id: organisationId }, { verrouiller: true });
    if (!(await retenirCompte(d, usagerId))) throw new ErreurOrganisation('invitation');
    const cle = { organisationId, usagerId };
    const invitation = await d.organisationInvitations.trouver(cle, { verrouiller: true });
    const membre = await d.organisationMembres.trouver(cle);
    const present = membre !== null && membre.suspenduLe === null;
    if (present && !invitation) return;
    if (!organisation || organisation.fermeeLe !== null || !invitation || !invitationOuverte(invitation, maintenant)) {
      throw new ErreurOrganisation('invitation');
    }
    await exigerAdresseConfirmee(d, usagerId);
    const { role } = invitation;
    await d.organisationInvitations.supprimer(cle);
    if (present) await d.organisationMembres.modifier(cle, { role });
    else {
      await d.organisationMembres.enregistrer({ ...cle, role, rejointLe: maintenant.toISOString(), suspenduLe: null });
    }
    await noter(d, organisationId, present ? 'role' : 'arrivee', usagerId, options, { cibleId: usagerId, role });
  });
}

/** Refuse une invitation, même si l'espace a fermé. Le journal de l'organisation n'en dit rien. */
export async function refuserInvitationOrganisation(
  usagerId: string,
  organisationId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction((d) => d.organisationInvitations.supprimer({ organisationId, usagerId }));
}

// Rôles et départs.

export async function changerRoleOrganisation(
  moiId: string,
  organisationId: string,
  cibleId: string,
  role: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const moi = await pourGerer(d, organisationId, moiId);
    if (!administre(moi.role) || !estRoleOrganisation(role)) throw new ErreurOrganisation('droit');
    if (!(await retenirCompte(d, cibleId))) throw new ErreurOrganisation('membre');
    const membres = await d.organisationMembres.liste({ ...EN_COURS, organisationId });
    const cible = membres.find(({ usagerId }) => usagerId === cibleId);
    if (!cible) throw new ErreurOrganisation('membre');
    if (cible.role === role) return;
    if (administreSeul(membres, cibleId)) throw new ErreurOrganisation('dernier');
    await d.organisationMembres.modifier({ organisationId, usagerId: cibleId }, { role });
    await noter(d, organisationId, 'role', moiId, options, { cibleId, role });
  });
}

/** Retire une autre personne. Pour soi, c'est un départ. */
export async function retirerDeOrganisation(
  moiId: string,
  organisationId: string,
  cibleId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const moi = await pourGerer(d, organisationId, moiId);
    const cle = { organisationId, usagerId: cibleId };
    if (cibleId === moiId || !(await retenirCompte(d, cibleId))) throw new ErreurOrganisation('membre');
    const cible = await d.organisationMembres.trouver({ ...EN_COURS, ...cle });
    if (!cible) throw new ErreurOrganisation('membre');
    if (!agitSur(moi.role, cible.role)) throw new ErreurOrganisation('droit');
    await d.organisationMembres.supprimer(cle);
    await noter(d, organisationId, 'retrait', moiId, options, { cibleId, role: cible.role });
  });
}

/**
 * Quitte une organisation, même fermée. Le seul compte qui administre passe d'abord ce rôle à quelqu'un ; s'il est aussi le
 * dernier membre, ou si l'organisation est fermée, il part librement.
 */
export async function quitterOrganisation(
  usagerId: string,
  organisationId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const { organisation, moi } = await appartenance(d, organisationId, usagerId);
    const membres = await d.organisationMembres.liste({ ...EN_COURS, organisationId });
    const ouverte = organisationsOuvertes() && organisation.fermeeLe === null;
    if (ouverte && membres.length > 1 && administreSeul(membres, usagerId)) throw new ErreurOrganisation('dernier');
    await d.organisationMembres.supprimer({ organisationId, usagerId });
    await noter(d, organisationId, 'depart', usagerId, options, { cibleId: usagerId, role: moi.role });
  });
}

export async function renommerOrganisation(
  moiId: string,
  organisationId: string,
  brut: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const moi = await pourGerer(d, organisationId, moiId);
    if (!administre(moi.role)) throw new ErreurOrganisation('droit');
    await d.organisations.modifier({ id: organisationId }, { nom: nomRetenu(brut) });
    await noter(d, organisationId, 'nom', moiId, options);
  });
}

// Équipe : elle crée une organisation, désigne qui l'administre, la ferme et la rouvre. Elle n'y entre pas.

const tracer = (d: Depots, action: ActionAudit, acteurId: string, cibleId: string, options?: OptionsStockage) =>
  noterEvenement(
    d,
    { action, acteurId, acteurRole: 'administrateur', cibleType: 'organisation', cibleId },
    maintenantDe(options),
  );

async function inviterAdministration(d: Depots, organisationId: string, pseudo: string, options?: OptionsStockage) {
  const compte = await d.usagers.parPseudoNormalise(normaliserPseudo(pseudo));
  if (!compte || !(await retenirCompte(d, compte.id))) throw new ErreurOrganisation('personne');
  await ecrireInvitation(d, organisationId, compte.id, 'administration', options);
}

/** Crée une organisation, et invite la personne qui l'administrera. Personne n'en est membre avant d'avoir accepté. */
export async function creerOrganisation(
  vue: Vue,
  saisie: { nom: string; administration: string },
  options?: OptionsStockage,
): Promise<string> {
  const acteurId = exigerEquipe(vue);
  exigerOuverte();
  const nom = nomRetenu(saisie.nom);
  const id = randomUUID();
  await stockageDe(options).transaction(async (d) => {
    const creeLe = maintenantDe(options).toISOString();
    await d.organisations.inserer({ id, nom, creeLe, fermeeLe: null });
    await inviterAdministration(d, id, saisie.administration, options);
    await tracer(d, 'organisation.creer', acteurId, id, options);
  });
  return id;
}

/** Invite une personne à administrer une organisation qui n'a plus personne pour le faire. */
export async function designerAdministration(
  vue: Vue,
  organisationId: string,
  pseudo: string,
  options?: OptionsStockage,
): Promise<void> {
  const acteurId = exigerEquipe(vue);
  exigerOuverte();
  await stockageDe(options).transaction(async (d) => {
    const organisation = await d.organisations.trouver({ id: organisationId }, { verrouiller: true });
    if (!organisation || organisation.fermeeLe !== null) throw new ErreurOrganisation('inconnue');
    if (await d.organisationMembres.trouver({ ...EN_COURS, organisationId, role: 'administration' })) {
      throw new ErreurOrganisation('administree');
    }
    // Une seule personne désignée à la fois.
    await d.organisationInvitations.supprimer({ organisationId, role: 'administration' });
    await inviterAdministration(d, organisationId, pseudo, options);
    await tracer(d, 'organisation.designer', acteurId, organisationId, options);
  });
}

/** Ferme : plus personne ne lit l'organisation ni n'y agit, et ses invitations en attente arrivent à leur terme. */
async function fermerDans(d: Depots, organisationId: string, instant: string): Promise<void> {
  await d.organisations.modifier({ id: organisationId }, { fermeeLe: instant });
  await d.organisationInvitations.modifier({ organisationId, expireLe: { min: instant } }, { expireLe: instant });
}

/** Ferme une organisation, ou la rouvre. Fermée, chacun peut encore la quitter. */
export async function fermerOrganisation(
  vue: Vue,
  organisationId: string,
  fermer: boolean,
  options?: OptionsStockage,
): Promise<void> {
  const acteurId = exigerEquipe(vue);
  if (!fermer) exigerOuverte();
  await stockageDe(options).transaction(async (d) => {
    const organisation = await d.organisations.trouver({ id: organisationId }, { verrouiller: true });
    if (!organisation) throw new ErreurOrganisation('inconnue');
    if ((organisation.fermeeLe !== null) === fermer) return;
    if (fermer) await fermerDans(d, organisationId, maintenantDe(options).toISOString());
    else await d.organisations.modifier({ id: organisationId }, { fermeeLe: null });
    await tracer(d, fermer ? 'organisation.fermer' : 'organisation.rouvrir', acteurId, organisationId, options);
  });
}

export interface OrganisationPourEquipe {
  id: string;
  nom: string;
  creeLe: string;
  fermeeLe: string | null;
  /** Nombre de personnes par rôle. */
  membres: Record<RoleOrganisation, number>;
}

/** Pour l'équipe : des nombres, aucun nom de membre. */
export async function organisationsPourEquipe(vue: Vue, options?: OptionsStockage): Promise<OrganisationPourEquipe[]> {
  exigerEquipe(vue);
  return stockageDe(options).lire(async (d) => {
    const membres = await d.organisationMembres.liste(EN_COURS);
    return (await d.organisations.liste({}, { recentes: true })).map(({ id, nom, creeLe, fermeeLe }) => ({
      id,
      nom,
      creeLe,
      fermeeLe,
      membres: Object.fromEntries(
        ROLES_ORGANISATION.map((role) => [
          role,
          membres.filter((membre) => membre.organisationId === id && membre.role === role).length,
        ]),
      ) as Record<RoleOrganisation, number>,
    }));
  });
}

// Compte et reprise.

/** Ce que l'export dit des organisations de la personne. */
export async function organisationsPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>> {
  const membre = await d.organisationMembres.liste({ usagerId });
  const invitations = await d.organisationInvitations.liste({ usagerId });
  const faits = await d.organisationGestes.liste({ acteurId: usagerId });
  const subis = (await d.organisationGestes.liste({ cibleId: usagerId })).filter((g) => g.acteurId !== usagerId);
  const organisations = await d.organisations.liste({
    id: [...membre, ...invitations, ...faits, ...subis].map(({ organisationId }) => organisationId),
  });
  const noms = new Map(organisations.map(({ id, nom }) => [id, nom]));
  const nom = (id: string) => noms.get(id) ?? null;
  return {
    membre: membre.map((m) => ({
      organisation: nom(m.organisationId),
      role: m.role,
      rejointLe: m.rejointLe,
      suspenduLe: m.suspenduLe,
    })),
    invitations: invitations.map((i) => ({
      organisation: nom(i.organisationId),
      role: i.role,
      creeLe: i.creeLe,
      expireLe: i.expireLe,
    })),
    // Ce que la personne a fait dans une organisation, et ce qui l'a visée, sans nommer quelqu'un d'autre.
    gestes: [
      ...faits.map((g) => ({ ...g, par: 'vous' })),
      ...subis.map((g) => ({ ...g, par: 'une autre personne' })),
    ].map(({ organisationId, geste, role, creeLe, par }) => ({
      organisation: nom(organisationId),
      geste,
      role,
      creeLe,
      par,
    })),
  };
}

/**
 * Reprise d'une copie restaurée : la sauvegarde ne dit ni qui est parti depuis, ni quel rôle a été retiré. Chaque
 * organisation ouverte se ferme, chaque appartenance est suspendue et chaque invitation arrive à son terme. Rien n'est
 * effacé. Pour repartir, l'équipe rouvre l'organisation et désigne qui l'administre ; chacun revient en acceptant une
 * nouvelle invitation. Renvoie le nombre d'accès ouverts ; `ecrire` à faux les compte seulement.
 */
export async function suspendreOrganisations(d: Depots, instant: string, ecrire: boolean): Promise<number> {
  const ouvertes = await d.organisations.liste({ fermeeLe: null });
  const membres = await d.organisationMembres.compter(EN_COURS);
  const invitations = (await d.organisationInvitations.liste()).filter((i) => i.expireLe > instant).length;
  if (ecrire) {
    for (const { id } of ouvertes) await fermerDans(d, id, instant);
    if (membres > 0) await d.organisationMembres.modifier(EN_COURS, { suspenduLe: instant });
    if (invitations > 0)
      await d.organisationInvitations.modifier({ expireLe: { min: instant } }, { expireLe: instant });
  }
  return ouvertes.length + membres + invitations;
}
