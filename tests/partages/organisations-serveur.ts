/**
 * Organisations, jouées sur les deux stockages : espace fermé, invitation acceptée par la personne seule, matrice des rôles,
 * dernier compte qui administre, deux envois à la fois, isolation entre organisations, aucune donnée d'une personne en plus,
 * export, suppression du compte, conservation et reprise d'une copie.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import {
  INVITATION_ORGANISATION_JOURS,
  JOURNAL_ORGANISATION_JOURS,
  PLACES_ORGANISATION_MAX,
  ROLES_ORGANISATION,
  type RoleOrganisation,
} from '@/lib/domain/organisations';
import { espaceCoachPour } from '@/lib/serveur/coaching';
import { profilPublic, sortieCommunautaire } from '@/lib/serveur/communaute';
import { exporterDonnees, retirerCompte, supprimerCompte } from '@/lib/serveur/comptes';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie, journalPourCoach, sortiePourLecteur } from '@/lib/serveur/journal';
import {
  accepterInvitationOrganisation,
  changerRoleOrganisation,
  creerOrganisation,
  designerAdministration,
  ErreurOrganisation,
  fermerOrganisation,
  inviterDansOrganisation,
  mesOrganisations,
  organisationsPourEquipe,
  pageOrganisation,
  quitterOrganisation,
  refuserInvitationOrganisation,
  renommerOrganisation,
  retirerDeOrganisation,
  retirerInvitationOrganisation,
  suspendreOrganisations,
} from '@/lib/serveur/organisations';
import { purgerDonneesExpirees } from '@/lib/serveur/taches';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const JOUR_MS = 24 * 60 * 60 * 1000;
const DEBUT = new Date('2026-12-28T10:00:00.000Z');

export function suiteOrganisations(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const au = (jours: number) => ({ stockage, maintenant: new Date(DEBUT.getTime() + jours * JOUR_MS) });
  const lire = <T>(lecture: (d: Depots) => Promise<T>) => stockage.lire(lecture);
  const roles = async (organisationId: string) =>
    Object.fromEntries(
      (await lire((d) => d.organisationMembres.liste({ organisationId }))).map(({ usagerId, role }) => [
        usagerId,
        role,
      ]),
    );
  const gestes = async (organisationId: string) =>
    (await lire((d) => d.organisationGestes.liste({ organisationId }))).map(({ geste }) => geste);
  /** Motif du refus d'un geste, ou « fait ». */
  const issue = async (geste: Promise<unknown>): Promise<string> => {
    try {
      await geste;
      return 'fait';
    } catch (erreur) {
      if (erreur instanceof ErreurOrganisation) return erreur.raison;
      throw erreur;
    }
  };
  /** Crée une organisation administrée par `administre`, puis y fait entrer les autres, chacun à son rôle. */
  const organisation = async (
    administre: string,
    autres: Partial<Record<string, RoleOrganisation>> = {},
    nom = 'Organisation fictive',
  ): Promise<string> => {
    const id = await creerOrganisation(EQUIPE, { nom, administration: `test-${administre}` }, au(0));
    await accepterInvitationOrganisation(administre, id, au(0));
    for (const [usagerId, role] of Object.entries(autres)) {
      await inviterDansOrganisation(administre, id, { pseudo: `test-${usagerId}`, role: role ?? '' }, au(0));
      await accepterInvitationOrganisation(usagerId, id, au(0));
    }
    return id;
  };

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      ...['equipe', 'alix', 'gina', 'maud', 'nora', 'omar', 'zoe'].map((id) => usagerDeTest(id)),
    );
    vi.stubEnv('RUNAX_ORGANISATIONS', 'true');
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await base.fermer();
  });

  describe('espace fermé', () => {
    it('sans la variable, ou avec une autre valeur que « true », rien ne se crée, ne se lit ni ne se rejoint', async () => {
      const id = await organisation('alix', { maud: 'membre' });
      await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(0));
      for (const valeur of [undefined, '', 'false', '1', 'oui', 'TRUE']) {
        vi.stubEnv('RUNAX_ORGANISATIONS', valeur);
        expect(await mesOrganisations('alix', au(1))).toEqual({ membre: [], invitations: [], fermees: [] });
        expect(await mesOrganisations('nora', au(1))).toEqual({ membre: [], invitations: [], fermees: [] });
        expect(await pageOrganisation('alix', id, au(1))).toBeNull();
        const refuses = [
          creerOrganisation(EQUIPE, { nom: 'Autre', administration: 'test-omar' }, au(1)),
          designerAdministration(EQUIPE, id, 'test-omar', au(1)),
          fermerOrganisation(EQUIPE, id, false, au(1)),
          accepterInvitationOrganisation('nora', id, au(1)),
          inviterDansOrganisation('alix', id, { pseudo: 'test-omar', role: 'membre' }, au(1)),
          retirerInvitationOrganisation('alix', id, 'nora', au(1)),
          changerRoleOrganisation('alix', id, 'maud', 'gestion', au(1)),
          retirerDeOrganisation('alix', id, 'maud', au(1)),
          renommerOrganisation('alix', id, 'Autre nom', au(1)),
        ];
        expect(await Promise.all(refuses.map(issue)), String(valeur)).toEqual(refuses.map(() => 'ferme'));
      }
      expect(await roles(id)).toEqual({ alix: 'administration', maud: 'membre' });
    });

    it('refuser une invitation et partir restent possibles, même pour la dernière personne qui administre', async () => {
      const id = await organisation('alix', { maud: 'membre' });
      await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(0));
      vi.stubEnv('RUNAX_ORGANISATIONS', 'false');
      await refuserInvitationOrganisation('nora', id, au(1));
      await quitterOrganisation('alix', id, au(1));
      await quitterOrganisation('maud', id, au(1));
      expect(await lire((d) => d.organisationInvitations.liste())).toEqual([]);
      expect(await roles(id)).toEqual({});
    });
  });

  describe('création par l’équipe', () => {
    it('une personne hors de l’équipe ne crée, ne désigne, ne ferme ni ne lit la liste', async () => {
      const id = await organisation('alix');
      for (const vue of [
        { usagerId: 'alix', estAdmin: false },
        { usagerId: null, estAdmin: false },
      ] satisfies Vue[]) {
        for (const geste of [
          () => creerOrganisation(vue, { nom: 'Autre', administration: 'test-alix' }, au(1)),
          () => designerAdministration(vue, id, 'test-alix', au(1)),
          () => fermerOrganisation(vue, id, true, au(1)),
          () => organisationsPourEquipe(vue, au(1)),
        ]) {
          await expect(geste()).rejects.toBeInstanceOf(ErreurMetier);
        }
      }
      expect(await lire((d) => d.organisations.compter())).toBe(1);
    });

    it('personne n’est membre avant d’avoir accepté, et l’équipe ne lit que des nombres', async () => {
      const id = await creerOrganisation(EQUIPE, { nom: '  Club du midi ', administration: 'TEST-Alix' }, au(0));
      expect(await roles(id)).toEqual({});
      expect(await mesOrganisations('alix', au(1))).toMatchObject({
        membre: [],
        invitations: [{ organisationId: id, nom: 'Club du midi', role: 'administration' }],
      });
      await accepterInvitationOrganisation('alix', id, au(1));
      const equipe = await organisationsPourEquipe(EQUIPE, au(1));
      expect(equipe).toEqual([
        {
          id,
          nom: 'Club du midi',
          creeLe: DEBUT.toISOString(),
          fermeeLe: null,
          membres: { administration: 1, gestion: 0, membre: 0 },
        },
      ]);
      expect(await issue(creerOrganisation(EQUIPE, { nom: 'x', administration: 'test-alix' }, au(1)))).toBe('nom');
      expect(await issue(creerOrganisation(EQUIPE, { nom: 'Autre', administration: 'inconnu' }, au(1)))).toBe(
        'personne',
      );
      expect(await lire((d) => d.organisations.compter())).toBe(1);
      const journal = (await lire((d) => d.audit.recents(50))).filter(({ cibleType }) => cibleType === 'organisation');
      expect(journal).toMatchObject([{ action: 'organisation.creer', acteurId: 'equipe', cibleId: id }]);
    });

    it('une organisation fermée ne se lit plus, se quitte, puis revient telle quelle quand l’équipe la rouvre', async () => {
      const id = await organisation('alix', { gina: 'gestion', maud: 'membre' });
      await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(0));
      await fermerOrganisation(EQUIPE, id, true, au(1));
      await fermerOrganisation(EQUIPE, id, true, au(2));
      expect(await pageOrganisation('alix', id, au(2))).toBeNull();
      expect((await mesOrganisations('alix', au(2))).membre).toEqual([]);
      expect(await issue(inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(2)))).toBe(
        'ferme',
      );
      await quitterOrganisation('maud', id, au(2));
      await fermerOrganisation(EQUIPE, id, false, au(3));
      // L'invitation envoyée avant la fermeture ne sert plus.
      expect(await issue(accepterInvitationOrganisation('nora', id, au(3)))).toBe('invitation');
      expect((await pageOrganisation('alix', id, au(3)))?.membres?.map(({ pseudo }) => pseudo)).toEqual([
        'test-alix',
        'test-gina',
      ]);
      const journal = (await lire((d) => d.audit.recents(50))).filter(({ cibleId }) => cibleId === id);
      expect(journal.map(({ action }) => action).toSorted()).toEqual([
        'organisation.creer',
        'organisation.fermer',
        'organisation.rouvrir',
      ]);
    });

    it('fermée, elle ne dit plus que son nom à ses membres, le temps qu’ils partent', async () => {
      const id = await organisation('alix', { maud: 'membre' });
      await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(0));
      expect((await mesOrganisations('maud', au(1))).fermees).toEqual([]);
      await fermerOrganisation(EQUIPE, id, true, au(2));
      const fermee = { membre: [], invitations: [], fermees: [{ id, nom: 'Organisation fictive' }] };
      expect(await mesOrganisations('maud', au(3))).toEqual(fermee);
      // Invitée seulement, ou étrangère : elle n'en lit rien.
      for (const usagerId of ['nora', 'omar']) expect((await mesOrganisations(usagerId, au(3))).fermees).toEqual([]);
      await quitterOrganisation('maud', id, au(3));
      expect((await mesOrganisations('maud', au(3))).fermees).toEqual([]);
      expect(await mesOrganisations('alix', au(3))).toEqual(fermee);
    });

    it('ne prend pas le nom du site, ni à la création ni ensuite', async () => {
      const id = await organisation('alix');
      for (const nom of ['RUNAX', 'Équipe Rünax', 'B.E.N.E.X officiel']) {
        const creation = creerOrganisation(EQUIPE, { nom, administration: 'test-omar' }, au(1));
        expect(await issue(creation), nom).toBe('reserve');
        expect(await issue(renommerOrganisation('alix', id, nom, au(1))), nom).toBe('reserve');
      }
      expect((await lire((d) => d.organisations.liste())).map(({ nom }) => nom)).toEqual(['Organisation fictive']);
    });
  });

  describe('invitation', () => {
    it('ne vaut que pour le compte invité : transmise à quelqu’un d’autre, elle n’ouvre rien', async () => {
      const id = await organisation('alix');
      await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'gestion' }, au(0));
      for (const autre of ['omar', 'zoe', 'equipe']) {
        expect(await issue(accepterInvitationOrganisation(autre, id, au(1)))).toBe('invitation');
      }
      expect(await issue(accepterInvitationOrganisation('nora', 'organisation-inconnue', au(1)))).toBe('invitation');
      await accepterInvitationOrganisation('nora', id, au(1));
      expect(await roles(id)).toEqual({ alix: 'administration', nora: 'gestion' });
    });

    it('sert une fois : après un départ ou un retrait, l’ancienne ne fait pas revenir', async () => {
      const id = await organisation('alix', { nora: 'membre', maud: 'membre' });
      // Un second envoi du même formulaire ne change rien.
      await accepterInvitationOrganisation('nora', id, au(1));
      await quitterOrganisation('nora', id, au(1));
      await retirerDeOrganisation('alix', id, 'maud', au(1));
      expect(await issue(accepterInvitationOrganisation('nora', id, au(1)))).toBe('invitation');
      expect(await issue(accepterInvitationOrganisation('maud', id, au(1)))).toBe('invitation');
      expect(await gestes(id)).toEqual([
        'arrivee',
        'invitation',
        'arrivee',
        'invitation',
        'arrivee',
        'depart',
        'retrait',
      ]);
    });

    it('expire à la seconde près, disparaît des listes, et une nouvelle repart pour quatorze jours', async () => {
      const id = await organisation('alix');
      await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(0));
      const fin = INVITATION_ORGANISATION_JOURS;
      expect((await mesOrganisations('nora', au(fin - 0.001))).invitations).toHaveLength(1);
      expect((await mesOrganisations('nora', au(fin))).invitations).toEqual([]);
      expect((await pageOrganisation('alix', id, au(fin)))?.invitations).toEqual([]);
      expect(await issue(accepterInvitationOrganisation('nora', id, au(fin)))).toBe('invitation');
      await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'gestion' }, au(fin));
      await accepterInvitationOrganisation('nora', id, au(fin + 1));
      expect(await roles(id)).toEqual({ alix: 'administration', nora: 'gestion' });
    });

    it('retirée ou refusée, elle ne sert plus ; le refus ne laisse aucune trace au journal', async () => {
      const id = await organisation('alix');
      for (const pseudo of ['test-nora', 'test-omar']) {
        await inviterDansOrganisation('alix', id, { pseudo, role: 'membre' }, au(0));
      }
      await retirerInvitationOrganisation('alix', id, 'nora', au(1));
      await refuserInvitationOrganisation('omar', id, au(1));
      for (const invite of ['nora', 'omar']) {
        expect(await issue(accepterInvitationOrganisation(invite, id, au(1)))).toBe('invitation');
        expect(await issue(retirerInvitationOrganisation('alix', id, invite, au(1)))).toBe('invitation');
      }
      expect(await gestes(id)).toEqual(['arrivee', 'invitation', 'invitation', 'invitation-retiree']);
    });

    it('un pseudo inconnu et une personne qui a bloqué celle qui invite donnent la même réponse', async () => {
      const id = await organisation('alix');
      await stockage.transaction((d) =>
        d.blocages.inserer({ auteurId: 'omar', cibleId: 'alix', creeLe: DEBUT.toISOString() }),
      );
      const refus = async (pseudo: string) =>
        issue(inviterDansOrganisation('alix', id, { pseudo, role: 'membre' }, au(1)));
      expect(await refus('test-omar')).toBe('personne');
      expect(await refus('test-personne')).toBe('personne');
      expect(await refus('')).toBe('personne');
      expect(await refus('test-alix')).toBe('deja');
    });

    it('une adresse à confirmer n’entre pas', async () => {
      const id = await organisation('alix');
      await insererUsagers(stockage, { ...usagerDeTest('neuf'), courrielVerifieLe: null });
      await inviterDansOrganisation('alix', id, { pseudo: 'test-neuf', role: 'membre' }, au(0));
      await expect(accepterInvitationOrganisation('neuf', id, au(1))).rejects.toBeInstanceOf(ErreurMetier);
      expect(await roles(id)).toEqual({ alix: 'administration' });
    });

    it('membres et invitations en attente se partagent les places', async () => {
      const id = await organisation('alix');
      const comptes = Array.from({ length: PLACES_ORGANISATION_MAX - 2 }, (_, i) => usagerDeTest(`place-${i}`));
      await insererUsagers(stockage, ...comptes);
      await stockage.transaction(async (d) => {
        for (const { id: usagerId } of comptes) {
          await d.organisationMembres.inserer({
            organisationId: id,
            usagerId,
            role: 'membre',
            rejointLe: DEBUT.toISOString(),
            suspenduLe: null,
          });
        }
      });
      // Une seule place reste : deux invitations envoyées en même temps ne la prennent pas toutes les deux.
      const inviter = (pseudo: string) => issue(inviterDansOrganisation('alix', id, { pseudo, role: 'membre' }, au(1)));
      expect((await Promise.all(['test-nora', 'test-omar'].map(inviter))).toSorted()).toEqual(['complet', 'fait']);
      const [prise] = await lire((d) => d.organisationInvitations.liste({ organisationId: id }));
      // Changer le rôle d'une invitation en attente ne demande pas de place en plus.
      expect(await inviter(`test-${prise?.usagerId}`)).toBe('fait');
    });
  });

  describe('rôles', () => {
    /** Rôles sur lesquels chaque rôle peut agir : inviter, retirer une invitation, retirer une personne. */
    const PORTEE: Record<RoleOrganisation, readonly RoleOrganisation[]> = {
      administration: ['administration', 'gestion', 'membre'],
      gestion: ['membre'],
      membre: [],
    };

    it.each(ROLES_ORGANISATION.flatMap((role) => ROLES_ORGANISATION.map((vise) => ({ role, vise }))))(
      '$role envers $vise : inviter, retirer une invitation, retirer, changer de rôle',
      async ({ role, vise }) => {
        const id = await organisation('alix', { gina: role, maud: vise });
        await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: vise }, au(0));
        const attendu = PORTEE[role].includes(vise) ? 'fait' : 'droit';
        const inviter = { pseudo: 'test-omar', role: vise };
        expect(await issue(inviterDansOrganisation('gina', id, inviter, au(1)))).toBe(attendu);
        expect(await issue(retirerInvitationOrganisation('gina', id, 'nora', au(1)))).toBe(attendu);
        // Seule l'administration change un rôle et le nom.
        const seule = role === 'administration' ? 'fait' : 'droit';
        const autre = vise === 'membre' ? 'gestion' : 'membre';
        expect(await issue(changerRoleOrganisation('gina', id, 'maud', autre, au(1)))).toBe(seule);
        expect(await issue(renommerOrganisation('gina', id, 'Nouveau nom', au(1)))).toBe(seule);
        await stockage.transaction((d) =>
          d.organisationMembres.modifier({ organisationId: id, usagerId: 'maud' }, { role: vise }),
        );
        expect(await issue(retirerDeOrganisation('gina', id, 'maud', au(1)))).toBe(attendu);
        expect(Object.keys(await roles(id)).includes('maud')).toBe(attendu !== 'fait');
      },
    );

    it('la gestion ne remplace pas l’invitation d’une future administration par une simple', async () => {
      const id = await organisation('alix', { gina: 'gestion' });
      await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'administration' }, au(0));
      const abaisser = { pseudo: 'test-nora', role: 'membre' };
      expect(await issue(inviterDansOrganisation('gina', id, abaisser, au(1)))).toBe('droit');
      await accepterInvitationOrganisation('nora', id, au(1));
      expect((await roles(id)).nora).toBe('administration');
    });

    it('un rôle inventé est refusé, par qui que ce soit', async () => {
      const id = await organisation('alix', { maud: 'membre' });
      for (const role of ['', 'proprietaire', 'admin', 'ADMINISTRATION', '__proto__']) {
        expect(await issue(inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role }, au(1)))).toBe('droit');
        expect(await issue(changerRoleOrganisation('alix', id, 'maud', role, au(1)))).toBe('droit');
      }
    });

    it('chaque rôle ne lit que sa part : trois rubriques pour l’administration, deux pour la gestion, aucune pour un membre', async () => {
      const id = await organisation('alix', { gina: 'gestion', maud: 'membre' });
      await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(0));
      const [alix, gina, maud] = await Promise.all(
        ['alix', 'gina', 'maud'].map((usagerId) => pageOrganisation(usagerId, id, au(1))),
      );
      expect(alix?.membres).toHaveLength(3);
      expect(alix?.invitations?.map(({ pseudo }) => pseudo)).toEqual(['test-nora']);
      expect(alix?.journal).toHaveLength(6);
      expect(gina).toMatchObject({ membres: alix?.membres, invitations: alix?.invitations, journal: null });
      expect(maud).toEqual({
        id,
        nom: 'Organisation fictive',
        role: 'membre',
        rejointLe: DEBUT.toISOString(),
        administration: ['test-alix'],
        membres: null,
        invitations: null,
        journal: null,
      });
    });
  });

  describe('dernière personne qui administre', () => {
    it('ne part ni ne baisse son rôle tant que d’autres membres restent, puis part après avoir confié le rôle', async () => {
      const id = await organisation('alix', { gina: 'gestion', maud: 'membre' });
      expect(await issue(quitterOrganisation('alix', id, au(1)))).toBe('dernier');
      expect(await issue(changerRoleOrganisation('alix', id, 'alix', 'membre', au(1)))).toBe('dernier');
      // Elle ne se retire pas elle-même par le geste fait pour les autres.
      expect(await issue(retirerDeOrganisation('alix', id, 'alix', au(1)))).toBe('membre');
      await changerRoleOrganisation('alix', id, 'gina', 'administration', au(1));
      await quitterOrganisation('alix', id, au(1));
      expect(await roles(id)).toEqual({ gina: 'administration', maud: 'membre' });
    });

    it('seule dans l’organisation, elle part librement', async () => {
      const id = await organisation('alix');
      await quitterOrganisation('alix', id, au(1));
      expect(await roles(id)).toEqual({});
    });

    it('deux personnes qui administrent partent, se rétrogradent ou se retirent en même temps : il en reste une', async () => {
      const duel = async (geste: (id: string, moi: string, autre: string) => Promise<void>) => {
        const id = await organisation('alix', { gina: 'administration', maud: 'membre' });
        const issues = await Promise.all([issue(geste(id, 'alix', 'gina')), issue(geste(id, 'gina', 'alix'))]);
        const restent = Object.values(await roles(id)).filter((role) => role === 'administration');
        return { issues: issues.toSorted(), restent: restent.length };
      };
      expect(await duel((id, moi) => quitterOrganisation(moi, id, au(1)))).toEqual({
        issues: ['dernier', 'fait'],
        restent: 1,
      });
      expect(await duel((id, moi) => changerRoleOrganisation(moi, id, moi, 'membre', au(1)))).toEqual({
        issues: ['dernier', 'fait'],
        restent: 1,
      });
      expect(await duel((id, moi, autre) => retirerDeOrganisation(moi, id, autre, au(1)))).toEqual({
        issues: ['fait', 'inconnue'],
        restent: 1,
      });
    });

    it('son compte supprimé, personne n’est promu ; l’équipe désigne quelqu’un, qui accepte', async () => {
      const id = await organisation('alix', { maud: 'membre' });
      expect(await issue(designerAdministration(EQUIPE, id, 'test-maud', au(1)))).toBe('administree');
      await supprimerCompte('alix', { ...au(1), journal: { info: () => undefined } });
      expect(await roles(id)).toEqual({ maud: 'membre' });
      expect((await pageOrganisation('maud', id, au(1)))?.administration).toEqual([]);
      await designerAdministration(EQUIPE, id, 'test-nora', au(1));
      await designerAdministration(EQUIPE, id, 'test-maud', au(1));
      expect(await issue(accepterInvitationOrganisation('nora', id, au(1)))).toBe('invitation');
      expect(await roles(id)).toEqual({ maud: 'membre' });
      await accepterInvitationOrganisation('maud', id, au(1));
      expect(await roles(id)).toEqual({ maud: 'administration' });
    });
  });

  it('deux envois à la fois : une seule arrivée, une seule invitation', async () => {
    const id = await organisation('alix', { gina: 'gestion' });
    const inviter = { pseudo: 'test-nora', role: 'membre' };
    await Promise.all(['alix', 'gina'].map((moi) => inviterDansOrganisation(moi, id, inviter, au(0))));
    expect(await lire((d) => d.organisationInvitations.compter({ organisationId: id }))).toBe(1);
    expect(await Promise.all([1, 2, 3].map(() => issue(accepterInvitationOrganisation('nora', id, au(1)))))).toEqual([
      'fait',
      'fait',
      'fait',
    ]);
    expect((await gestes(id)).filter((geste) => geste === 'arrivee')).toHaveLength(3);
    expect(await roles(id)).toEqual({ alix: 'administration', gina: 'gestion', nora: 'membre' });
  });

  it('accepter pendant que l’invitation est retirée : la personne est membre ou ne l’est pas, jamais entre les deux', async () => {
    for (const ordre of [0, 1]) {
      const id = await organisation('alix');
      await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(0));
      const envois = [
        () => issue(accepterInvitationOrganisation('nora', id, au(1))),
        () => issue(retirerInvitationOrganisation('alix', id, 'nora', au(1))),
      ];
      const issues = await Promise.all((ordre === 0 ? envois : envois.toReversed()).map((envoi) => envoi()));
      expect(issues.toSorted()).toEqual(['fait', 'invitation']);
      const membre = Object.keys(await roles(id)).includes('nora');
      expect((await gestes(id)).at(-1)).toBe(membre ? 'arrivee' : 'invitation-retiree');
      expect(await lire((d) => d.organisationInvitations.compter({ organisationId: id }))).toBe(0);
    }
  });

  it('supprimer son compte pendant une invitation ou une acceptation ne laisse rien derrière', async () => {
    const id = await organisation('alix', { gina: 'administration' });
    await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(0));
    const issues = await Promise.allSettled([
      supprimerCompte('nora', { ...au(1), journal: { info: () => undefined } }),
      accepterInvitationOrganisation('nora', id, au(1)),
      inviterDansOrganisation('gina', id, { pseudo: 'test-nora', role: 'gestion' }, au(1)),
    ]);
    expect(issues[0]?.status).toBe('fulfilled');
    for (const suite of issues.slice(1)) {
      if (suite.status === 'rejected') expect(suite.reason).toBeInstanceOf(ErreurMetier);
    }
    expect(await roles(id)).toEqual({ alix: 'administration', gina: 'administration' });
    expect(await lire((d) => d.organisationInvitations.liste())).toEqual([]);
    const traces = await lire((d) => d.organisationGestes.liste());
    expect(traces.some(({ acteurId, cibleId }) => acteurId === 'nora' || cibleId === 'nora')).toBe(false);
  });

  it('viser un compte en cours de suppression donne un refus écrit, jamais une erreur de la base', async () => {
    const visees = {
      inviter: (id: string) => inviterDansOrganisation('alix', id, { pseudo: 'test-omar', role: 'membre' }, au(1)),
      accepter: (id: string) => accepterInvitationOrganisation('nora', id, au(1)),
      'retirer son invitation': (id: string) => retirerInvitationOrganisation('alix', id, 'zoe', au(1)),
      'changer son rôle': (id: string) => changerRoleOrganisation('alix', id, 'gina', 'gestion', au(1)),
      'retirer la personne': (id: string) => retirerDeOrganisation('alix', id, 'maud', au(1)),
    };
    const comptes = ['omar', 'nora', 'zoe', 'gina', 'maud'];
    const id = await organisation('alix', { gina: 'membre', maud: 'membre' });
    for (const pseudo of ['test-nora', 'test-zoe']) {
      await inviterDansOrganisation('alix', id, { pseudo, role: 'membre' }, au(0));
    }
    const refus: Record<string, string> = {};
    for (const [index, [nom, geste]] of Object.entries(visees).entries()) {
      // La suppression tient déjà le compte ; le geste arrive, puis elle se termine.
      let tenu = () => {};
      let finir = () => {};
      const compteTenu = new Promise<void>((suite) => (tenu = suite));
      const signal = new Promise<void>((suite) => (finir = suite));
      const suppression = stockage.transaction(async (d) => {
        await d.usagers.verrouiller(comptes[index]!);
        tenu();
        await signal;
        await retirerCompte(d, comptes[index]!, au(1).maintenant);
      });
      await compteTenu;
      const reponse = issue(geste(id));
      await new Promise((suite) => setTimeout(suite, 50));
      finir();
      await suppression;
      refus[nom] = await reponse.catch((erreur: Error) => erreur.message);
    }
    expect(refus).toEqual({
      ...{ inviter: 'personne', accepter: 'invitation', 'retirer son invitation': 'invitation' },
      ...{ 'changer son rôle': 'membre', 'retirer la personne': 'membre' },
    });
    expect(await roles(id)).toEqual({ alix: 'administration' });
    expect(await lire((d) => d.organisationInvitations.liste())).toEqual([]);
  });

  it('l’organisation d’autrui se comporte comme une organisation inconnue, pour chaque lecture et chaque geste', async () => {
    const a = await organisation('alix', { maud: 'membre' }, 'Organisation A');
    const b = await organisation('omar', { nora: 'membre' }, 'Organisation B');
    await inviterDansOrganisation('omar', b, { pseudo: 'test-zoe', role: 'membre' }, au(0));
    const etat = () =>
      lire(async (d) => [await d.organisationMembres.liste(), await d.organisationInvitations.liste()]);
    const avant = await etat();
    for (const moi of ['alix', 'zoe', 'equipe']) {
      for (const id of [b, 'organisation-inconnue']) {
        expect(await pageOrganisation(moi, id, au(1))).toBeNull();
        const refus = [
          inviterDansOrganisation(moi, id, { pseudo: 'test-gina', role: 'membre' }, au(1)),
          retirerInvitationOrganisation(moi, id, 'zoe', au(1)),
          changerRoleOrganisation(moi, id, 'nora', 'administration', au(1)),
          retirerDeOrganisation(moi, id, 'nora', au(1)),
          quitterOrganisation(moi, id, au(1)),
          renommerOrganisation(moi, id, 'Nom pris', au(1)),
        ];
        expect(await Promise.all(refus.map(issue))).toEqual(refus.map(() => 'inconnue'));
      }
    }
    // Depuis la sienne, une personne de l'autre organisation n'est pas membre.
    expect(await issue(retirerDeOrganisation('alix', a, 'nora', au(1)))).toBe('membre');
    expect(await issue(changerRoleOrganisation('alix', a, 'nora', 'gestion', au(1)))).toBe('membre');
    expect(await issue(retirerInvitationOrganisation('alix', a, 'zoe', au(1)))).toBe('invitation');
    expect((await mesOrganisations('alix', au(1))).membre.map(({ nom }) => nom)).toEqual(['Organisation A']);
    expect(await etat()).toEqual(avant);
  });

  it('administrer une organisation n’ouvre rien du journal, de la santé ni du suivi de ses membres', async () => {
    const id = await organisation('alix', { maud: 'membre' });
    await insererUsagers(stockage, usagerDeTest('coach'));
    await stockage.transaction(async (d) => {
      await d.coachs.inserer({ usagerId: 'coach', accordeLe: DEBUT.toISOString(), accordeParId: 'equipe' });
      await d.affectations.inserer({
        id: 'suivi-maud',
        coachId: 'coach',
        athleteId: 'maud',
        statut: 'active',
        proposeeLe: DEBUT.toISOString(),
        proposeeParId: 'equipe',
        repondueLe: DEBUT.toISOString(),
        termineeLe: null,
      });
    });
    const sortie = await creerSortie(
      'maud',
      {
        type: 'facile',
        sport: 'course',
        terrain: null,
        deniveleM: null,
        ressenti: '',
        rpe: 6,
        date: '2026-12-28',
        titre: 'Sortie privée de Maud',
        notes: 'Note confidentielle',
        // Un nombre à virgule : aucun identifiant tiré au hasard ne peut le contenir.
        distanceM: 5512.5,
        dureeS: 1800,
      },
      'saisie',
      au(1),
    );
    const lectures = async (moi: string) => {
      const vue: Vue = { usagerId: moi, estAdmin: false };
      return [
        await sortiePourLecteur({ id: moi, estAdmin: false }, sortie, au(1)),
        await sortieCommunautaire(vue, sortie, au(1)),
        await profilPublic(vue, 'test-maud', au(1)),
        await journalPourCoach(moi, 'maud', au(1)),
        await espaceCoachPour(moi, 'suivi-maud', au(1)),
      ];
    };
    expect(await lectures('alix')).toEqual([null, null, null, null, null]);
    expect(await lectures('alix')).toEqual(await lectures('zoe'));
    // Témoin : les mêmes lectures répondent bien à qui y a droit.
    expect((await lectures('coach')).filter((lecture) => lecture !== null)).toHaveLength(3);
    // Un rôle de coach n'ouvre pas l'organisation non plus.
    expect(await pageOrganisation('coach', id, au(1))).toBeNull();
    const page = await pageOrganisation('alix', id, au(1));
    expect(page?.membres?.map((membre) => Object.keys(membre).toSorted())).toEqual(
      page?.membres?.map(() => ['pseudo', 'rejointLe', 'role', 'usagerId']),
    );
    expect(JSON.stringify(page)).not.toMatch(/@example\.test|confidentielle|Sortie privée|5512\.5/);
  });

  it('l’export dit les rôles, les invitations et les gestes de la personne, sans nommer quelqu’un d’autre', async () => {
    const id = await organisation('alix', { maud: 'membre' });
    await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'gestion' }, au(0));
    await changerRoleOrganisation('alix', id, 'maud', 'gestion', au(1));
    const section = async (usagerId: string) =>
      (await exporterDonnees(usagerId, au(1)))?.organisations as Record<string, unknown[]>;
    const maud = await section('maud');
    expect(maud.membre).toEqual([
      { organisation: 'Organisation fictive', role: 'gestion', rejointLe: DEBUT.toISOString(), suspenduLe: null },
    ]);
    expect(maud.gestes).toEqual([
      expect.objectContaining({ geste: 'arrivee', par: 'vous' }),
      expect.objectContaining({ geste: 'invitation', par: 'une autre personne' }),
      expect.objectContaining({ geste: 'role', role: 'gestion', par: 'une autre personne' }),
    ]);
    expect((await section('nora')).invitations).toEqual([
      expect.objectContaining({ organisation: 'Organisation fictive', role: 'gestion' }),
    ]);
    expect(await section('zoe')).toEqual({ membre: [], invitations: [], gestes: [] });
    for (const usagerId of ['maud', 'nora']) {
      expect(JSON.stringify(await section(usagerId))).not.toMatch(/alix|zoe/);
    }
  });

  it('la suppression du compte efface le rôle et l’invitation, et retire le nom du journal', async () => {
    const id = await organisation('alix', { maud: 'membre' });
    await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(0));
    for (const usagerId of ['maud', 'nora']) {
      await supprimerCompte(usagerId, { ...au(1), journal: { info: () => undefined } });
    }
    expect(await roles(id)).toEqual({ alix: 'administration' });
    expect(await lire((d) => d.organisationInvitations.liste())).toEqual([]);
    const page = await pageOrganisation('alix', id, au(1));
    expect(page?.journal).toHaveLength(4);
    expect(page?.journal?.flatMap(({ acteur, cible }) => [acteur, cible]).filter((nom) => nom !== null)).toEqual(
      expect.not.arrayContaining(['test-maud', 'test-nora']),
    );
  });

  it('une invitation part à son échéance et le journal après douze mois, sans toucher aux membres', async () => {
    const id = await organisation('alix');
    await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'membre' }, au(0));
    const purge = async (jours: number) => {
      const { invitationsOrganisation, journalOrganisation } = await purgerDonneesExpirees(au(jours));
      return [invitationsOrganisation, journalOrganisation];
    };
    expect(await purge(INVITATION_ORGANISATION_JOURS - 0.001)).toEqual([0, 0]);
    expect(await purge(INVITATION_ORGANISATION_JOURS)).toEqual([1, 0]);
    expect(await purge(JOURNAL_ORGANISATION_JOURS)).toEqual([0, 0]);
    expect(await purge(JOURNAL_ORGANISATION_JOURS + 1)).toEqual([0, 2]);
    expect(await roles(id)).toEqual({ alix: 'administration' });
  });

  it('à la reprise d’une copie, tout est suspendu sans être effacé, et rien ne revient sans une nouvelle invitation', async () => {
    const id = await organisation('alix', { gina: 'gestion', maud: 'membre' });
    await inviterDansOrganisation('alix', id, { pseudo: 'test-nora', role: 'administration' }, au(0));
    const instant = au(1).maintenant.toISOString();
    const suspendre = (ecrire: boolean) => stockage.transaction((d) => suspendreOrganisations(d, instant, ecrire));
    const lignes = () =>
      lire(async (d) => [
        await d.organisations.compter(),
        await d.organisationMembres.compter(),
        await d.organisationInvitations.compter(),
        await d.organisationGestes.compter(),
      ]);
    const avant = await lignes();
    // Compter n'écrit rien : une organisation ouverte, trois appartenances, une invitation.
    expect(await suspendre(false)).toBe(5);
    expect(await pageOrganisation('alix', id, au(1))).not.toBeNull();
    expect(await suspendre(true)).toBe(5);
    expect(await suspendre(true)).toBe(0);
    expect(await lignes()).toEqual(avant);
    expect(await roles(id)).toEqual({ alix: 'administration', gina: 'gestion', maud: 'membre' });
    // Rouverte par l'équipe, l'organisation ne rend aucun rôle et ne montre personne.
    await fermerOrganisation(EQUIPE, id, false, au(2));
    for (const usagerId of ['alix', 'gina', 'maud']) {
      expect(await pageOrganisation(usagerId, id, au(2))).toBeNull();
      expect((await mesOrganisations(usagerId, au(2))).membre).toMatchObject([{ id, suspendu: true }]);
      expect(await issue(accepterInvitationOrganisation(usagerId, id, au(2)))).toBe('invitation');
      const inviter = { pseudo: 'test-omar', role: 'membre' };
      expect(await issue(inviterDansOrganisation(usagerId, id, inviter, au(2)))).toBe('inconnue');
    }
    expect(await issue(accepterInvitationOrganisation('nora', id, au(2)))).toBe('invitation');
    expect((await organisationsPourEquipe(EQUIPE, au(2)))[0]?.membres).toEqual({
      administration: 0,
      gestion: 0,
      membre: 0,
    });
    // Suspendue, une personne peut partir ; une autre revient au rôle qu'on lui propose, pas à l'ancien.
    await quitterOrganisation('maud', id, au(2));
    await designerAdministration(EQUIPE, id, 'test-gina', au(2));
    await accepterInvitationOrganisation('gina', id, au(2));
    await inviterDansOrganisation('gina', id, { pseudo: 'test-alix', role: 'membre' }, au(2));
    await accepterInvitationOrganisation('alix', id, au(2));
    const page = await pageOrganisation('gina', id, au(2));
    expect(page?.membres?.map(({ pseudo, role }) => [pseudo, role]).toSorted()).toEqual([
      ['test-alix', 'membre'],
      ['test-gina', 'administration'],
    ]);
  });
}
