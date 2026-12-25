/**
 * Clubs (étape 3) : accès, rangs, invitations, publications, sorties, avis et rappels, joués sur chaque adaptateur de
 * stockage : fichier JSON dans tests/unit, PostgreSQL dans tests/postgres.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TypeAvis } from '@/lib/domain/avis';
import { INVITATIONS_ACTIVES_MAX, RANG_CREATEUR, type RoleClub } from '@/lib/domain/clubs';
import type { Vue } from '@/lib/domain/communaute';
import { avisDe, enregistrerReglages, marquerAvisLus, reglagesDe } from '@/lib/serveur/avis';
import {
  accepterInvitation,
  adresseDuClub,
  catalogueClubs,
  changerRole,
  creerClub,
  creerInvitation,
  ecouterClub,
  gestionClub,
  leverExclusion,
  lireInvitation,
  mesClubs,
  modifierClub,
  pageClub,
  publier,
  quitterClub,
  rejoindreClub,
  retirerInvitation,
  retirerMembreDuClub,
  supprimerClubCree,
  supprimerPublication,
  type SaisieClub,
} from '@/lib/serveur/clubs';
import { signaler, signalementsPourEquipe, traiterSignalement } from '@/lib/serveur/communaute';
import { bloquer, exporterDonnees, modifierProfil, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerEnvoiMemoire } from '@/lib/serveur/courriel/memoire';
import { traiterFileCourriels } from '@/lib/serveur/file-courriels';
import { creerSortie, definirPartage } from '@/lib/serveur/journal';
import { decisionsPourAuteur } from '@/lib/serveur/moderation';
import { pageEvenement, rejoindreEvenement } from '@/lib/serveur/social';
import {
  annulerSortie,
  modifierSortieClub,
  pageSortieClub,
  prochainesSortiesDe,
  proposerSortie,
  rappelerSorties,
  repondreSortie,
  supprimerSortieClub,
  type SaisieSortieClub,
} from '@/lib/serveur/sorties-club';
import { purgerDonneesExpirees } from '@/lib/serveur/taches';
import { COURSE, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

/** Mercredi 23 décembre 2026, 10 h à Montréal. */
const MAINTENANT = new Date('2026-12-23T15:00:00Z');
const TOUS = ['createur', 'ana', 'boris', 'carla', 'driss', 'eva'];
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const vueDe = (usagerId: string): Vue => ({ usagerId, estAdmin: false });
/** Dimanche 27 décembre, 9 h à Montréal : 14 h UTC. */
const DIMANCHE: SaisieSortieClub = {
  titre: 'Footing du dimanche',
  lieu: 'Parc du quartier',
  debutLe: '2026-12-27',
  heure: '09:00',
  description: 'Allure facile, on attend tout le monde.',
};

const SANS_DETAIL = { deniveleM: null, notes: '', ressenti: '', rpe: null } as const;

export function suiteClubsServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  let minute = 0;

  /** Chaque appel avance d'une minute : l'ordre des adhésions suit l'ordre des appels. */
  const options = () => ({ stockage, maintenant: new Date(MAINTENANT.getTime() + minute++ * 60_000) });
  const a = (instant: string) => ({ stockage, maintenant: new Date(instant) });

  async function refus(appel: Promise<unknown>): Promise<string | null> {
    const erreur = await appel.catch((e: unknown) => e);
    if (!(erreur instanceof ErreurMetier)) throw new Error('Un refus était attendu.');
    return erreur.cle;
  }

  /** Club de « createur », et ces personnes dans ces rôles. */
  async function club(
    plus: Partial<SaisieClub> = {},
    membres: Readonly<Record<string, RoleClub>> = {},
  ): Promise<{ id: string; slug: string }> {
    const cree = await creerClub('createur', { nom: 'Les Foulées du matin', description: '', ...plus }, options());
    for (const [usagerId, role] of Object.entries(membres)) {
      if (plus.acces === 'prive') {
        const { jeton } = await creerInvitation('createur', cree.id, { jours: '1', places: '1' }, options());
        await accepterInvitation(usagerId, jeton, options());
      } else {
        await rejoindreClub(usagerId, cree.id, options());
      }
      if (role !== 'membre') await changerRole('createur', cree.id, usagerId, role, options());
    }
    return cree;
  }

  /** Avis de cette personne, les plus récents d'abord : « type » ou « type (lu) ». */
  const avis = async (usagerId: string): Promise<string[]> =>
    (await avisDe(usagerId, options())).map((x) => (x.lu ? `${x.type} (lu)` : x.type));
  const courrielsDe = async (usagerId: string) =>
    (await stockage.lire((d) => d.courriels.de(usagerId))).filter((c) => c.modele === 'avis-club').length;
  /** Les avis de rôle écrits par la préparation ne comptent pas. */
  const oublierLesAvis = () => stockage.transaction((d) => d.avis.supprimer({ usagerId: TOUS }));

  beforeEach(async () => {
    minute = 0;
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, ...[...TOUS, 'equipe'].map((id) => usagerDeTest(id)), {
      ...usagerDeTest('nouveau'),
      courrielVerifieLe: null,
    });
  });

  afterEach(async () => {
    await base.fermer();
  });

  describe('accès', () => {
    it('un club public se lit sans compte : ni lieu, ni heure, ni nom, et un effectif à partir de cinq', async () => {
      const { id, slug } = await club({ acces: 'public', description: 'Un club de quartier.' }, { ana: 'membre' });
      await proposerSortie('createur', id, DIMANCHE, options());
      const vue = await pageClub(null, slug, options());
      expect(vue).toMatchObject({
        club: { nom: 'Les Foulées du matin', description: 'Un club de quartier.', acces: 'public' },
        estMembre: false,
        effectif: null,
        membres: [],
        publications: [],
        regularite: [],
      });
      expect(vue?.sorties).toEqual([
        expect.objectContaining({ titre: 'Footing du dimanche', debutLe: '2026-12-27', lieu: null, heure: null }),
      ]);
      expect(JSON.stringify(vue)).not.toMatch(/Parc du quartier|09:00|test-|createur/);

      for (const qui of ['boris', 'carla', 'driss']) await rejoindreClub(qui, id, options());
      expect((await pageClub(null, slug, options()))?.effectif).toBe(5);
      expect((await catalogueClubs(null, options())).map((c) => [c.nom, c.effectif])).toEqual([
        ['Les Foulées du matin', 5],
      ]);
    });

    it('un club des membres du site se ferme aux visiteurs ; un club privé, à tous sauf ses membres', async () => {
      const ouvert = await club({ nom: 'Club des membres' });
      const prive = await club({ nom: 'Club privé', acces: 'prive' }, { ana: 'membre' });
      expect(await pageClub(null, ouvert.slug, options())).toBeNull();
      expect(await pageClub('boris', ouvert.slug, options())).toMatchObject({ estMembre: false });
      expect(await pageClub('boris', prive.slug, options())).toBeNull();
      expect(await pageClub('ana', prive.slug, options())).toMatchObject({ estMembre: true, effectif: 2 });
      expect(await refus(rejoindreClub('boris', prive.id, options()))).toBe('social.clubUnavailable');

      const noms = async (qui: string | null) => (await catalogueClubs(qui, options())).map((c) => c.nom);
      expect(await noms(null)).toEqual([]);
      expect(await noms('boris')).toEqual(['Club des membres']);
      // Ses propres clubs d'abord.
      expect(await noms('ana')).toEqual(['Club privé', 'Club des membres']);
      const roles = async (qui: string) =>
        (await catalogueClubs(qui, options())).map((c) => [c.nom, c.role, c.estCreateur]);
      expect(await roles('createur')).toEqual([
        ['Club des membres', 'admin', true],
        ['Club privé', 'admin', true],
      ]);
      expect(await roles('ana')).toEqual([
        ['Club privé', 'membre', false],
        ['Club des membres', null, false],
      ]);
      expect(await mesClubs('ana', options())).toEqual([{ id: prive.id, slug: prive.slug, nom: 'Club privé' }]);
      expect(await mesClubs('boris', options())).toEqual([]);
    });

    it('un club masqué par l’équipe se ferme à tous, même public et même à ses membres', async () => {
      const { id, slug } = await club({ acces: 'public' }, { ana: 'membre' });
      await proposerSortie('createur', id, DIMANCHE, options());
      await stockage.transaction((d) => d.social.masquerClub(id, true));
      for (const qui of [null, 'boris', 'ana', 'createur']) {
        expect(await pageClub(qui, slug, options())).toBeNull();
        expect(await catalogueClubs(qui, options())).toEqual([]);
      }
      expect(await mesClubs('ana', options())).toEqual([]);
      expect(await prochainesSortiesDe('ana', options())).toEqual([]);
    });

    it('le nom d’un membre ne mène à son profil que s’il l’a ouvert : fermé, le lien n’irait nulle part', async () => {
      const { id, slug } = await club({ publication: 'membres' }, { ana: 'membre', boris: 'membre' });
      const profil = { pseudo: 'test-boris', biographie: '', profilPublic: true };
      await modifierProfil('boris', profil, options());
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      await repondreSortie('boris', sortie, 'peut-etre', options());
      for (const qui of ['boris', 'createur']) {
        await publier(qui, id, 'Un mot.', options());
        const course = { ...COURSE, date: '2026-12-20', type: 'facile' as const, titre: 'Course', distanceM: 5000 };
        const courue = await creerSortie(qui, { ...course, dureeS: 1800, ...SANS_DETAIL }, 'saisie', options());
        await definirPartage(qui, courue, 'membres', true, options());
      }
      const ouverts = (noms: readonly { pseudo: string; profilOuvert: boolean }[]) =>
        Object.fromEntries(noms.map((n) => [n.pseudo, n.profilOuvert]));
      const vue = await pageClub('ana', slug, options());
      // Le sien s'ouvre toujours : c'est sa page.
      expect(ouverts(vue?.membres ?? [])).toEqual({ 'test-createur': false, 'test-ana': true, 'test-boris': true });
      expect(ouverts(vue?.publications ?? [])).toEqual({ 'test-createur': false, 'test-boris': true });
      expect(ouverts(vue?.regularite ?? [])).toEqual({ 'test-createur': false, 'test-boris': true });
      const rendezVous = await pageSortieClub('ana', sortie, options());
      expect(ouverts(rendezVous?.oui ?? [])).toEqual({ 'test-createur': false });
      expect(ouverts(rendezVous?.peutEtre ?? [])).toEqual({ 'test-boris': true });
    });

    it('l’adresse vient du nom, reste la même s’il change, et l’ancien lien y mène', async () => {
      const premier = await club();
      const second = await club();
      expect([premier.slug, second.slug]).toEqual(['les-foulees-du-matin', 'les-foulees-du-matin-2']);
      await modifierClub('createur', premier.id, { nom: 'Les Foulées du soir', description: '' }, options());
      expect((await pageClub('ana', premier.slug, options()))?.club.nom).toBe('Les Foulées du soir');
      expect(await adresseDuClub('ana', premier.id, options())).toBe('les-foulees-du-matin');
      // L'ancien lien d'un club fermé ne dit pas qu'il existe.
      const prive = await club({ acces: 'prive' });
      expect(await adresseDuClub('ana', prive.id, options())).toBeNull();
      expect(await adresseDuClub(null, premier.id, options())).toBeNull();
      expect(await adresseDuClub('ana', 'inconnu', options())).toBeNull();
    });

    it('entrer dans un club demande une adresse confirmée', async () => {
      const { id } = await club();
      expect(await refus(rejoindreClub('nouveau', id, options()))).toBe('clubs.emailUnconfirmed');
    });

    it('un réglage inconnu est refusé, et rien n’est écrit', async () => {
      const saisie = { nom: 'Club de test', description: '' };
      expect(await refus(creerClub('createur', { ...saisie, acces: 'secret' }, options()))).toBe('clubs.accessInvalid');
      expect(await refus(creerClub('createur', { ...saisie, publication: 'tous' }, options()))).toBe(
        'clubs.postingInvalid',
      );
      expect(await refus(creerClub('createur', { ...saisie, fuseau: 'Mars/Olympus' }, options()))).toBe(
        'clubs.zoneInvalid',
      );
      expect(await stockage.lire((d) => d.social.clubs())).toEqual([]);
    });
  });

  describe('rangs', () => {
    it('personne n’agit sur un rang égal ou supérieur au sien ; la personne concernée est prévenue', async () => {
      const { id, slug } = await club({}, { ana: 'admin', boris: 'admin', carla: 'animateur', driss: 'membre' });
      const role = async (qui: string) => (await stockage.lire((d) => d.social.membre(id, qui)))?.role;
      expect((await pageClub('createur', slug, options()))?.rang).toBe(RANG_CREATEUR);

      expect(await refus(changerRole('ana', id, 'boris', 'membre', options()))).toBe('clubs.rankTooHigh');
      expect(await refus(changerRole('ana', id, 'createur', 'membre', options()))).toBe('clubs.rankTooHigh');
      expect(await refus(changerRole('ana', id, 'driss', 'admin', options()))).toBe('clubs.rankTooHigh');
      expect(await refus(changerRole('carla', id, 'driss', 'animateur', options()))).toBe('clubs.notAllowed');
      expect(await refus(changerRole('eva', id, 'driss', 'animateur', options()))).toBe('clubs.notAllowed');
      expect(await refus(changerRole('ana', id, 'eva', 'animateur', options()))).toBe('clubs.memberGone');
      expect(await refus(retirerMembreDuClub('ana', id, 'boris', options()))).toBe('clubs.rankTooHigh');

      await oublierLesAvis();
      await changerRole('ana', id, 'driss', 'animateur', options());
      expect(await role('driss')).toBe('animateur');
      expect(await avis('driss')).toEqual(['club-role']);
      // Le même rôle une seconde fois : rien ne change, personne n'est prévenu.
      await marquerAvisLus('driss', options());
      await changerRole('ana', id, 'driss', 'animateur', options());
      expect(await avis('driss')).toEqual(['club-role (lu)']);
    });

    it('l’administration règle le club ; seul son créateur le supprime', async () => {
      const { id } = await club({}, { ana: 'admin', boris: 'animateur' });
      const saisie = { nom: 'Club réglé', description: 'Nouveau texte.', acces: 'public', publication: 'membres' };
      expect(await refus(modifierClub('boris', id, saisie, options()))).toBe('clubs.notAllowed');
      await modifierClub('ana', id, { ...saisie, fuseau: 'Europe/Paris' }, options());
      expect(await stockage.lire((d) => d.social.club(id))).toMatchObject({ ...saisie, fuseau: 'Europe/Paris' });
      expect(await refus(supprimerClubCree('ana', id, options()))).toBe('social.notCreator');
      const sortie = await proposerSortie('ana', id, DIMANCHE, options());
      await signaler(vueDe('boris'), { type: 'evenement', id: sortie, sortieId: null }, 'spam', '', options());
      await supprimerClubCree('createur', id, options());
      expect(await stockage.lire((d) => d.social.evenements())).toEqual([]);
      expect((await stockage.lire((d) => d.signalements.tous()))[0]?.cibleSupprimee).toBe(true);
    });

    it('une personne retirée le lit dans ses avis et ne revient pas, jusqu’à ce qu’on lève le retrait', async () => {
      const { id, slug } = await club({ publication: 'membres' }, { ana: 'admin', boris: 'membre' });
      const sortie = await proposerSortie('ana', id, DIMANCHE, options());
      await repondreSortie('boris', sortie, 'oui', options());
      await publier('boris', id, 'Bonjour à tous.', options());
      await oublierLesAvis();

      await retirerMembreDuClub('ana', id, 'boris', options());
      expect(await avis('boris')).toEqual(['club-retrait']);
      expect(await pageClub('boris', slug, options())).toMatchObject({ estMembre: false, exclu: true });
      expect(await stockage.lire((d) => d.social.participantsEvenement(sortie))).toHaveLength(1);
      expect(await stockage.lire((d) => d.clubPublications.liste({ clubId: id }))).toEqual([]);
      expect(await refus(rejoindreClub('boris', id, options()))).toBe('clubs.excluded');
      const { jeton } = await creerInvitation('ana', id, { jours: '7', places: '5' }, options());
      expect(await lireInvitation('boris', jeton, options())).toMatchObject({ etat: 'exclu' });
      expect(await refus(accepterInvitation('boris', jeton, options()))).toBe('clubs.excluded');

      expect((await gestionClub('ana', slug, options()))?.exclus).toEqual([
        { usagerId: 'boris', pseudo: 'test-boris', excluLe: expect.any(String) },
      ]);
      await leverExclusion('ana', id, 'boris', options());
      await rejoindreClub('boris', id, options());
      expect(await pageClub('boris', slug, options())).toMatchObject({ estMembre: true, exclu: false });
    });

    it('au départ du créateur, le club va au plus haut rang, et ses sorties y restent', async () => {
      const { id, slug } = await club({}, { ana: 'membre', boris: 'animateur', carla: 'admin' });
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      expect(await quitterClub('createur', id, options())).toBe('ouverte');
      expect((await stockage.lire((d) => d.social.club(id)))?.createurId).toBe('carla');
      expect((await stockage.lire((d) => d.social.evenement(sortie)))?.createurId).toBe('carla');
      expect((await pageClub('carla', slug, options()))?.rang).toBe(RANG_CREATEUR);
      // Un animateur part : ses sorties passent à la personne responsable du club.
      const autre = await proposerSortie('boris', id, { ...DIMANCHE, debutLe: '2027-01-03' }, options());
      await quitterClub('boris', id, options());
      expect((await stockage.lire((d) => d.social.evenement(autre)))?.createurId).toBe('carla');
    });

    it('un départ emporte les invitations de la personne ; sa sortie masquée par l’équipe n’est transmise à personne', async () => {
      const { id } = await club({}, { ana: 'animateur' });
      const { jeton } = await creerInvitation('ana', id, { jours: '7', places: '5' }, options());
      const visible = await proposerSortie('ana', id, DIMANCHE, options());
      const masquee = await proposerSortie('ana', id, DIMANCHE, options());
      await stockage.transaction((d) => d.social.masquerEvenement(masquee, true));
      await quitterClub('ana', id, options());
      expect(await refus(accepterInvitation('boris', jeton, options()))).toBe('clubs.invitationInvalid');
      const responsable = async (sortie: string) =>
        (await stockage.lire((d) => d.social.evenement(sortie)))?.createurId;
      expect(await responsable(visible)).toBe('createur');
      expect(await responsable(masquee)).toBe('ana');
    });

    it('la gestion montre à l’administration tous les membres, même après un blocage, et rien au simple membre', async () => {
      const { slug } = await club({}, { ana: 'membre', boris: 'animateur' });
      await bloquer('ana', 'createur', options());
      const gestion = await gestionClub('createur', slug, options());
      expect(gestion?.membres.map((m) => [m.pseudo, m.role, m.modifiable])).toEqual([
        ['test-createur', 'admin', false],
        ['test-boris', 'animateur', true],
        ['test-ana', 'membre', true],
      ]);
      expect(await gestionClub('ana', slug, options())).toBeNull();
      expect(await gestionClub('eva', slug, options())).toBeNull();
      // Un animateur invite ; il ne règle rien et ne retire personne.
      expect(await gestionClub('boris', slug, options())).toMatchObject({ administre: false, membres: [], exclus: [] });
      // Sur la page du club, deux personnes en blocage ne se voient pas.
      expect((await pageClub('ana', slug, options()))?.membres.map((m) => m.pseudo)).toEqual([
        'test-boris',
        'test-ana',
      ]);
    });
  });

  describe('invitations', () => {
    it('le lien n’est gardé nulle part, l’ouvrir n’engage à rien, l’accepter prend une place', async () => {
      const { id, slug } = await club({ acces: 'prive', description: 'Entre amis.' });
      const { jeton } = await creerInvitation('createur', id, { jours: '7', places: '2' }, options());
      expect(jeton).toMatch(/^[\w-]{43}$/);
      expect(JSON.stringify(await stockage.lire((d) => d.clubInvitations.liste({})))).not.toContain(jeton);

      const lue = await lireInvitation(null, jeton, options());
      expect(lue).toEqual({
        club: { nom: 'Les Foulées du matin', description: 'Entre amis.' },
        etat: 'valable',
        slug: null,
      });
      expect((await stockage.lire((d) => d.clubInvitations.liste({})))[0]?.utilisees).toBe(0);
      expect(await lireInvitation(null, 'jeton-inconnu', options())).toBeNull();

      expect(await refus(accepterInvitation('nouveau', jeton, options()))).toBe('clubs.emailUnconfirmed');
      expect(await accepterInvitation('ana', jeton, options())).toBe(slug);
      // Déjà membre : le lien ramène au club sans prendre de place.
      expect(await accepterInvitation('ana', jeton, options())).toBe(slug);
      expect(await lireInvitation('ana', jeton, options())).toMatchObject({ etat: 'deja', slug });
      expect((await stockage.lire((d) => d.clubInvitations.liste({})))[0]?.utilisees).toBe(1);
      await accepterInvitation('boris', jeton, options());
      expect(await lireInvitation('carla', jeton, options())).toMatchObject({ etat: 'complete' });
      expect(await refus(accepterInvitation('carla', jeton, options()))).toBe('clubs.invitationInvalid');
    });

    it('une invitation expire à l’heure dite', async () => {
      const { id } = await club();
      const { jeton, expireLe } = await creerInvitation(
        'createur',
        id,
        { jours: '1', places: '1' },
        a('2026-12-23T16:00:00Z'),
      );
      expect(expireLe).toBe('2026-12-24T16:00:00.000Z');
      expect(await lireInvitation(null, jeton, a('2026-12-24T15:59:59Z'))).toMatchObject({ etat: 'valable' });
      expect(await lireInvitation(null, jeton, a('2026-12-24T16:00:00Z'))).toMatchObject({ etat: 'expiree' });
      expect(await refus(accepterInvitation('ana', jeton, a('2026-12-24T16:00:00Z')))).toBe('clubs.invitationInvalid');
    });

    it('la dernière place ne se prend qu’une fois, même en même temps', async () => {
      const { id } = await club({ acces: 'prive' });
      const { jeton } = await creerInvitation('createur', id, { jours: '1', places: '1' }, options());
      const issues = await Promise.allSettled(
        ['ana', 'boris', 'carla'].map((qui) => accepterInvitation(qui, jeton, options())),
      );
      expect(issues.filter((i) => i.status === 'fulfilled')).toHaveLength(1);
      expect(await stockage.lire((d) => d.social.membres(id))).toHaveLength(2);
    });

    it('l’encadrement invite, chacun retire les siennes, et elles partent avec le rôle de leur auteur', async () => {
      const { id, slug } = await club({}, { ana: 'animateur', boris: 'membre', carla: 'admin' });
      expect(await refus(creerInvitation('boris', id, { jours: '1', places: '1' }, options()))).toBe(
        'clubs.notAllowed',
      );
      expect(await refus(creerInvitation('ana', id, { jours: '2', places: '1' }, options()))).toBe(
        'clubs.invitationDays',
      );
      expect(await refus(creerInvitation('ana', id, { jours: '1', places: '0' }, options()))).toBe(
        'clubs.invitationPlaces',
      );
      const deCarla = await creerInvitation('carla', id, { jours: '7', places: '10' }, options());
      const deAna = await creerInvitation('ana', id, { jours: '7', places: '10' }, options());
      const visibles = async (qui: string) => (await gestionClub(qui, slug, options()))?.invitations ?? [];
      // Un animateur ne voit que les siennes ; l'administration les voit toutes.
      expect((await visibles('ana')).map((i) => i.pseudo)).toEqual(['test-ana']);
      expect((await visibles('carla')).map((i) => i.pseudo)).toEqual(['test-carla', 'test-ana']);
      expect((await visibles('carla')).map((i) => i.id)).toEqual([deCarla.id, deAna.id]);
      expect(await refus(retirerInvitation('ana', deCarla.id, options()))).toBe('clubs.invitationGone');
      await retirerInvitation('carla', deCarla.id, options());
      expect(await lireInvitation(null, deCarla.jeton, options())).toBeNull();

      await changerRole('createur', id, 'ana', 'membre', options());
      expect(await lireInvitation(null, deAna.jeton, options())).toBeNull();
    });

    it('un club garde un nombre borné d’invitations en cours ; une invitation expirée libère sa place', async () => {
      const { id } = await club();
      for (let i = 0; i < INVITATIONS_ACTIVES_MAX; i++) {
        await creerInvitation('createur', id, { jours: '1', places: '1' }, a('2026-12-23T16:00:00Z'));
      }
      const encore = (instant: string) => creerInvitation('createur', id, { jours: '1', places: '1' }, a(instant));
      expect(await refus(encore('2026-12-23T17:00:00Z'))).toBe('clubs.invitationsMax');
      await encore('2026-12-24T17:00:00Z');
    });

    it('une invitation ne fait pas entrer dans le club d’une personne en blocage, et ne dit pas pourquoi', async () => {
      const { id } = await club({ acces: 'prive' });
      const { jeton } = await creerInvitation('createur', id, { jours: '1', places: '1' }, options());
      await bloquer('createur', 'ana', options());
      expect(await refus(accepterInvitation('ana', jeton, options()))).toBe('clubs.invitationInvalid');
      // La place reste libre pour quelqu'un d'autre.
      await accepterInvitation('boris', jeton, options());
    });

    it('l’invitation d’un club masqué par l’équipe ne mène plus à rien', async () => {
      const { id } = await club();
      const { jeton } = await creerInvitation('createur', id, { jours: '1', places: '1' }, options());
      await stockage.transaction((d) => d.social.masquerClub(id, true));
      expect(await lireInvitation('ana', jeton, options())).toBeNull();
      expect(await refus(accepterInvitation('ana', jeton, options()))).toBe('clubs.invitationInvalid');
    });
  });

  describe('publications', () => {
    it('l’encadrement publie, ou tous les membres si le club le choisit ; le club est prévenu', async () => {
      const { id, slug } = await club({}, { ana: 'animateur', boris: 'membre', carla: 'membre' });
      await oublierLesAvis();
      expect(await refus(publier('boris', id, 'Bonjour.', options()))).toBe('clubs.postNotAllowed');
      expect(await refus(publier('eva', id, 'Bonjour.', options()))).toBe('clubs.postNotAllowed');
      expect(await refus(publier('ana', id, '   ', options()))).toBe('clubs.postLength');
      await publier('ana', id, 'Rendez-vous à l’entrée nord.', options());
      await modifierClub(
        'createur',
        id,
        { nom: 'Les Foulées du matin', description: '', publication: 'membres' },
        options(),
      );
      await publier('boris', id, 'J’apporte de l’eau.', options());

      const vue = await pageClub('carla', slug, options());
      // Les plus récentes d'abord.
      expect(vue?.publications.map((p) => [p.pseudo, p.texte, p.supprimable])).toEqual([
        ['test-boris', 'J’apporte de l’eau.', false],
        ['test-ana', 'Rendez-vous à l’entrée nord.', false],
      ]);
      // Deux publications, un seul avis non lu ; aucun pour qui publie.
      expect(await avis('carla')).toEqual(['publication']);
      expect(await avis('boris')).toEqual(['publication']);
      expect((await pageClub('eva', slug, options()))?.publications).toEqual([]);
    });

    it('deux personnes en blocage ne lisent pas leurs publications, et n’en sont pas prévenues', async () => {
      const { id, slug } = await club({ publication: 'membres' }, { ana: 'membre', boris: 'membre' });
      await bloquer('ana', 'boris', options());
      await oublierLesAvis();
      await publier('boris', id, 'Un mot.', options());
      expect((await pageClub('ana', slug, options()))?.publications).toEqual([]);
      expect(await avis('ana')).toEqual([]);
      expect(await avis('createur')).toEqual(['publication']);
    });

    it('chacun retire les siennes ; l’encadrement, celles d’un rang inférieur', async () => {
      const { id } = await club({ publication: 'membres' }, { ana: 'animateur', boris: 'membre', carla: 'membre' });
      const deBoris = await publier('boris', id, 'De Boris.', options());
      const dAna = await publier('ana', id, 'D’Ana.', options());
      expect(await refus(supprimerPublication('carla', deBoris, options()))).toBe('clubs.postGone');
      expect(await refus(supprimerPublication('boris', dAna, options()))).toBe('clubs.postGone');
      await supprimerPublication('ana', deBoris, options());
      await supprimerPublication('createur', dAna, options());
      expect(await stockage.lire((d) => d.clubPublications.liste({}))).toEqual([]);
    });

    it('une publication signalée est masquée avec une décision, et seuls les membres peuvent la signaler', async () => {
      const { id, slug } = await club({ publication: 'membres' }, { ana: 'membre', boris: 'membre' });
      const publication = await publier('boris', id, 'Achetez mes chaussures.', options());
      const cible = { type: 'publication' as const, id: publication, sortieId: null };
      expect(await refus(signaler(vueDe('eva'), cible, 'spam', '', options()))).toBe('community.report.notFound');
      expect(await refus(signaler(vueDe('boris'), cible, 'spam', '', options()))).toBe('community.report.ownContent');
      expect(await signaler(vueDe('ana'), cible, 'spam', '', options())).toBe('envoye');
      const [signalement] = await signalementsPourEquipe(EQUIPE, options());
      expect(signalement?.cible).toMatchObject({
        type: 'publication',
        titre: 'Nouvelle publiée dans «\u00a0Les Foulées du matin\u00a0»',
        detail: 'Achetez mes chaussures.',
        auteur: 'test-boris',
      });
      const motifs = { regle: 'spam', explication: 'Publicité dans un club.' };
      await traiterSignalement(EQUIPE, signalement?.id ?? '', 'masquer', motifs, options());
      expect((await pageClub('ana', slug, options()))?.publications).toEqual([]);
      expect((await decisionsPourAuteur('boris', 'fr', options()))[0]?.contenu).toMatchObject({
        type: 'publication',
        disponible: true,
        extrait: 'Achetez mes chaussures.',
      });
      // Masquée, elle ne se retire plus : la décision doit rester lisible et contestable.
      expect(await refus(supprimerPublication('boris', publication, options()))).toBe('clubs.postGone');
    });
  });

  describe('sorties', () => {
    it('l’encadrement propose une sortie à une heure à venir ; son auteur y est, les autres sont prévenus', async () => {
      const { id, slug } = await club({}, { ana: 'animateur', boris: 'membre' });
      await oublierLesAvis();
      expect(await refus(proposerSortie('boris', id, DIMANCHE, options()))).toBe('clubs.notAllowed');
      expect(await refus(proposerSortie('ana', id, { ...DIMANCHE, heure: '' }, options()))).toBe('clubs.runHour');
      expect(await refus(proposerSortie('ana', id, { ...DIMANCHE, heure: '25:00' }, options()))).toBe('clubs.runHour');
      expect(
        await refus(proposerSortie('ana', id, { ...DIMANCHE, debutLe: '2026-12-23', heure: '09:59' }, options())),
      ).toBe('clubs.runPast');
      expect(await refus(proposerSortie('ana', id, { ...DIMANCHE, debutLe: '2028-01-01' }, options()))).toBe(
        'clubs.runFar',
      );

      const sortie = await proposerSortie('ana', id, DIMANCHE, options());
      expect(await avis('ana')).toEqual([]);
      expect(await avis('boris')).toEqual(['sortie-nouvelle']);
      expect((await pageClub('boris', slug, options()))?.sorties).toEqual([
        {
          id: sortie,
          titre: 'Footing du dimanche',
          debutLe: '2026-12-27',
          heure: '09:00',
          fuseau: 'America/Montreal',
          lieu: 'Parc du quartier',
          annulee: false,
          oui: 1,
          maReponse: null,
        },
      ]);
      expect(await pageSortieClub('eva', sortie, options())).toBeNull();
      expect(await pageEvenement('eva', sortie, options())).toBeNull();
    });

    it('chacun répond, change d’avis, et les noms ne vont qu’aux oui et aux peut-être', async () => {
      const { id } = await club({}, { ana: 'membre', boris: 'membre', carla: 'membre' });
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      await repondreSortie('ana', sortie, 'non', options());
      await repondreSortie('ana', sortie, 'oui', options());
      await repondreSortie('boris', sortie, 'peut-etre', options());
      await repondreSortie('carla', sortie, 'non', options());
      const vue = await pageSortieClub('ana', sortie, options());
      expect(vue).toMatchObject({ maReponse: 'oui', non: 1, gerable: false });
      expect(vue?.oui.map((n) => n.pseudo)).toEqual(['test-createur', 'test-ana']);
      expect(vue?.peutEtre.map((n) => n.pseudo)).toEqual(['test-boris']);
      expect(await refus(repondreSortie('ana', sortie, 'ouais', options()))).toBe('clubs.answerInvalid');
      expect(await refus(repondreSortie('eva', sortie, 'oui', options()))).toBe('clubs.runGone');
      // L'inscription des événements ouverts ne sert pas de porte de côté.
      expect(await refus(rejoindreEvenement('carla', sortie, options()))).toBe('social.eventUnavailable');
      // Commencée, une sortie ne prend plus de réponse.
      expect(await refus(repondreSortie('boris', sortie, 'oui', a('2026-12-27T14:00:00Z')))).toBe('clubs.runOver');
    });

    it('un changement de lieu, de jour ou d’heure prévient les oui et les peut-être ; un titre corrigé, personne', async () => {
      const { id } = await club({}, { ana: 'membre', boris: 'membre', carla: 'animateur', driss: 'animateur' });
      const sortie = await proposerSortie('carla', id, DIMANCHE, options());
      await repondreSortie('ana', sortie, 'oui', options());
      await repondreSortie('boris', sortie, 'non', options());
      await oublierLesAvis();
      // Un autre animateur ne touche pas à une sortie qui n'est pas la sienne ; l'administration, si.
      expect(await refus(modifierSortieClub('driss', sortie, DIMANCHE, options()))).toBe('clubs.notAllowed');
      await modifierSortieClub('carla', sortie, { ...DIMANCHE, titre: 'Footing tranquille' }, options());
      expect(await avis('ana')).toEqual([]);
      await modifierSortieClub('createur', sortie, { ...DIMANCHE, heure: '10:30' }, options());
      expect(await avis('ana')).toEqual(['sortie-modifiee']);
      expect(await avis('carla')).toEqual(['sortie-modifiee']);
      expect(await avis('boris')).toEqual([]);
      expect(await avis('createur')).toEqual([]);
      expect(await stockage.lire((d) => d.social.evenement(sortie))).toMatchObject({ heure: '10:30', rappeleLe: null });
    });

    it('une sortie s’annule avant de se supprimer, et les personnes attendues le savent', async () => {
      const { id, slug } = await club({}, { ana: 'membre', boris: 'membre' });
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      await repondreSortie('ana', sortie, 'peut-etre', options());
      await oublierLesAvis();
      expect(await refus(supprimerSortieClub('createur', sortie, options()))).toBe('clubs.runCancelFirst');
      expect(await refus(annulerSortie('ana', sortie, options()))).toBe('clubs.notAllowed');
      await annulerSortie('createur', sortie, options());
      expect(await avis('ana')).toEqual(['sortie-annulee']);
      expect(await avis('boris')).toEqual([]);
      // Annulée, elle reste affichée : une personne qui n'a pas lu son avis la voit barrée.
      expect((await pageClub('ana', slug, options()))?.sorties[0]).toMatchObject({ annulee: true });
      expect(await refus(repondreSortie('boris', sortie, 'oui', options()))).toBe('clubs.runCancelled');
      expect(await refus(modifierSortieClub('createur', sortie, DIMANCHE, options()))).toBe('clubs.runCancelled');
      // Elle rend l'adresse du club : la personne y revient.
      expect(await supprimerSortieClub('createur', sortie, options())).toBe(slug);
      expect(await stockage.lire((d) => d.social.evenement(sortie))).toBeNull();
      // Une sortie passée se supprime sans annulation.
      const passee = await proposerSortie('createur', id, DIMANCHE, options());
      await supprimerSortieClub('createur', passee, a('2026-12-27T14:00:01Z'));
      expect(await stockage.lire((d) => d.social.evenements())).toEqual([]);
    });

    it('le rappel part une fois, dans les vingt-quatre heures d’avant, à qui a répondu oui ou peut-être', async () => {
      const { id } = await club({}, { ana: 'membre', boris: 'membre', carla: 'membre', driss: 'membre' });
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      const annulee = await proposerSortie('createur', id, DIMANCHE, options());
      await repondreSortie('ana', sortie, 'oui', options());
      await repondreSortie('boris', sortie, 'peut-etre', options());
      await repondreSortie('carla', sortie, 'non', options());
      await repondreSortie('driss', annulee, 'oui', options());
      await annulerSortie('createur', annulee, options());
      await oublierLesAvis();
      // Départ dimanche à 14 h UTC : rien avant samedi 14 h.
      expect(await rappelerSorties(a('2026-12-26T13:59:59Z'))).toBe(0);
      expect(await rappelerSorties(a('2026-12-26T14:00:00Z'))).toBe(1);
      expect(await rappelerSorties(a('2026-12-26T14:01:00Z'))).toBe(0);
      expect(await avis('ana')).toEqual(['sortie-rappel']);
      expect(await avis('boris')).toEqual(['sortie-rappel']);
      expect(await avis('carla')).toEqual([]);
      expect(await avis('driss')).toEqual([]);
      // Une nouvelle heure mérite un nouveau rappel.
      await modifierSortieClub('createur', sortie, { ...DIMANCHE, heure: '15:00' }, a('2026-12-26T15:00:00Z'));
      expect(await rappelerSorties(a('2026-12-26T19:59:00Z'))).toBe(0);
      expect(await rappelerSorties(a('2026-12-26T20:00:00Z'))).toBe(1);
      // Commencée sans rappel (serveur arrêté) : trop tard, personne n'est prévenu.
      const tardive = await proposerSortie('createur', id, { ...DIMANCHE, debutLe: '2026-12-28' }, options());
      await repondreSortie('carla', tardive, 'oui', options());
      expect(await rappelerSorties(a('2026-12-28T14:00:00Z'))).toBe(0);
    });

    it('une sortie annulée ou un club masqué pendant la préparation du rappel ne préviennent personne', async () => {
      const { id } = await club({}, { ana: 'membre' });
      /** Le même stockage, avec un geste glissé entre la liste des sorties à rappeler et l'écriture des rappels. */
      const avec = (geste: () => Promise<unknown>): Stockage => ({
        type: stockage.type,
        lire: async (action) => {
          const lu = await stockage.lire(action);
          await geste();
          return lu;
        },
        transaction: (action) => stockage.transaction(action),
        fermer: () => stockage.fermer(),
      });
      const veille = new Date('2026-12-26T15:00:00Z');
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      await repondreSortie('ana', sortie, 'oui', options());
      const annule = avec(() => annulerSortie('createur', sortie, a('2026-12-26T14:59:00Z')));
      expect(await rappelerSorties({ stockage: annule, maintenant: veille })).toBe(0);
      const suivante = await proposerSortie('createur', id, DIMANCHE, options());
      await repondreSortie('ana', suivante, 'oui', options());
      const masque = avec(() => stockage.transaction((d) => d.social.masquerClub(id, true)));
      expect(await rappelerSorties({ stockage: masque, maintenant: veille })).toBe(0);
    });

    it('l’accueil montre les prochaines sorties des clubs de la personne, avec sa réponse', async () => {
      const { id } = await club({}, { ana: 'membre' });
      const autre = await club({ nom: 'Club du soir' }, { ana: 'membre' });
      const tard = await proposerSortie('createur', id, { ...DIMANCHE, debutLe: '2027-01-03' }, options());
      const tot = await proposerSortie('createur', autre.id, DIMANCHE, options());
      await repondreSortie('ana', tot, 'oui', options());
      expect((await prochainesSortiesDe('ana', options())).map((s) => [s.id, s.club, s.maReponse])).toEqual([
        [tot, 'Club du soir', 'oui'],
        [tard, 'Les Foulées du matin', null],
      ]);
      expect(await prochainesSortiesDe('eva', options())).toEqual([]);
    });
  });

  describe('avis', () => {
    const type = (t: TypeAvis) => t;

    it('un avis non lu ne se répète pas : il remonte ; lu, il laisse place au suivant', async () => {
      const { id } = await club({}, { ana: 'membre' });
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      await repondreSortie('ana', sortie, 'oui', options());
      await modifierSortieClub('createur', sortie, { ...DIMANCHE, heure: '10:00' }, options());
      await modifierSortieClub('createur', sortie, { ...DIMANCHE, heure: '11:00' }, options());
      expect(await avis('ana')).toEqual([type('sortie-modifiee'), type('sortie-nouvelle')]);
      await marquerAvisLus('ana', options());
      expect(await avis('ana')).toEqual(['sortie-modifiee (lu)', 'sortie-nouvelle (lu)']);
      await modifierSortieClub('createur', sortie, { ...DIMANCHE, heure: '12:00' }, options());
      expect(await avis('ana')).toEqual(['sortie-modifiee', 'sortie-modifiee (lu)', 'sortie-nouvelle (lu)']);
    });

    it('les réglages et le silence d’un club s’appliquent ; une sortie acceptée reste suivie', async () => {
      const { id } = await club({}, { ana: 'membre', boris: 'membre' });
      expect(await reglagesDe('ana', options())).toMatchObject({ nouvellesSorties: true, courriel: false });
      const reglages = {
        nouvellesSorties: false,
        changements: true,
        rappels: true,
        publications: true,
        challenges: true,
        rappelsChallenge: false,
        courriel: false,
      };
      await enregistrerReglages('ana', reglages, options());
      await enregistrerReglages('ana', { ...reglages, publications: false }, options());
      expect(await reglagesDe('ana', options())).toEqual({ ...reglages, publications: false });
      await ecouterClub('boris', id, false, options());
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      await publier('createur', id, 'Un mot.', options());
      expect(await avis('ana')).toEqual([]);
      expect(await avis('boris')).toEqual([]);
      await repondreSortie('boris', sortie, 'oui', options());
      await annulerSortie('createur', sortie, options());
      expect(await avis('boris')).toEqual(['sortie-annulee']);
      expect(await refus(ecouterClub('eva', id, false, options()))).toBe('social.clubNotMember');
    });

    it('aucun courriel sans demande ; avec elle, un seul par heure, et seulement pour ce qui presse', async () => {
      const { id } = await club({}, { ana: 'membre', boris: 'membre' });
      await enregistrerReglages('ana', { ...(await reglagesDe('ana', options())), courriel: true }, options());
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      expect(await courrielsDe('ana')).toBe(0);
      for (const qui of ['ana', 'boris']) await repondreSortie(qui, sortie, 'oui', options());
      await modifierSortieClub('createur', sortie, { ...DIMANCHE, heure: '10:00' }, options());
      await annulerSortie('createur', sortie, options());
      expect(await courrielsDe('ana')).toBe(1);
      expect(await courrielsDe('boris')).toBe(0);
    });

    it('un courriel de club ne nomme rien ; décoché, déjà lu ou club quitté, celui qui attendait ne part plus', async () => {
      const qui = ['ana', 'boris', 'carla', 'driss'];
      const { id } = await club({}, Object.fromEntries(qui.map((x) => [x, 'membre' as const])));
      const envoi = creerEnvoiMemoire();
      const regler = async (x: string, courriel: boolean) =>
        enregistrerReglages(x, { ...(await reglagesDe(x, options())), courriel }, options());
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      for (const x of qui) {
        await regler(x, true);
        await repondreSortie(x, sortie, 'oui', options());
      }
      await annulerSortie('createur', sortie, options());
      await regler('boris', false);
      await marquerAvisLus('carla', options());
      await quitterClub('driss', id, options());
      const bilan = await traiterFileCourriels({
        stockage,
        envoi,
        adresseSite: 'https://exemple.test',
        langues: ['fr', 'en'],
        horloge: () => options().maintenant,
        journal: { info: () => {}, warn: () => {} },
      });
      expect(bilan).toMatchObject({ envoyes: 1, annules: 3 });
      expect(envoi.messages.map((m) => m.a)).toEqual([usagerDeTest('ana').courriel]);
      const [message] = envoi.messages;
      expect(message?.texte).toContain('https://exemple.test/mon-espace/notifications');
      for (const detail of ['Foulées', DIMANCHE.titre, DIMANCHE.lieu, '27 décembre', 'dimanche', '9 h']) {
        expect(`${message?.sujet}\n${message?.texte}`).not.toContain(detail);
      }
    });

    it('un avis se tait quand ce dont il parle se ferme à la personne', async () => {
      const { id } = await club({}, { ana: 'membre', boris: 'membre' });
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      expect(await avis('ana')).toEqual(['sortie-nouvelle']);
      await quitterClub('ana', id, options());
      expect(await avis('ana')).toEqual([]);
      await stockage.transaction((d) => d.social.masquerEvenement(sortie, true));
      expect(await avis('boris')).toEqual([]);
    });

    it('les avis, les réponses aux sorties et les invitations partent à l’échéance prévue', async () => {
      const { id } = await club({}, { ana: 'membre' });
      const sortie = await proposerSortie('createur', id, DIMANCHE, options());
      await repondreSortie('ana', sortie, 'oui', options());
      await creerInvitation('createur', id, { jours: '1', places: '1' }, options());
      const purge = (instant: string) => purgerDonneesExpirees(a(instant));
      expect(await purge('2026-12-24T14:00:00Z')).toMatchObject({ avis: 0, reponsesClub: 0, invitations: 0 });
      expect(await purge('2026-12-25T00:00:00Z')).toMatchObject({ invitations: 1 });
      expect(await purge('2027-03-24T00:00:00Z')).toMatchObject({ avis: 1, reponsesClub: 0 });
      // La sortie du 27 décembre garde ses réponses quatre-vingt-dix jours.
      expect(await purge('2027-03-28T15:00:00Z')).toMatchObject({ reponsesClub: 2 });
      expect(await stockage.lire((d) => d.social.evenement(sortie))).not.toBeNull();
    });
  });

  describe('régularité et compte', () => {
    it('le club montre qui court chaque semaine, jamais qui court le plus', async () => {
      const { slug } = await club({}, { ana: 'membre', boris: 'membre', carla: 'membre' });
      const courir = async (auteur: string, date: string, distanceM: number, partage: 'membres' | 'prive') => {
        const saisie = { ...COURSE, date, type: 'facile' as const, titre: 'Course', distanceM, dureeS: 3000 };
        const id = await creerSortie(auteur, { ...saisie, ...SANS_DETAIL }, 'saisie', options());
        await definirPartage(auteur, id, partage, true, options());
      };
      await courir('ana', '2026-12-20', 42_195, 'membres');
      await courir('boris', '2026-12-12', 3000, 'membres');
      await courir('boris', '2026-12-21', 3000, 'membres');
      // Gardée pour soi, une course ne compte pas.
      await courir('carla', '2026-12-21', 9000, 'prive');
      expect((await pageClub('carla', slug, options()))?.regularite).toMatchObject([
        { pseudo: 'test-boris', semaines: 2, sorties: 2 },
        { pseudo: 'test-ana', semaines: 1, sorties: 1 },
      ]);
    });

    it('l’export donne ce que la personne a écrit et choisi ; la suppression emporte tout, sauf les sorties du club', async () => {
      const { id } = await club({ publication: 'membres' }, { ana: 'animateur', boris: 'membre' });
      const sortie = await proposerSortie('ana', id, DIMANCHE, options());
      await repondreSortie('boris', sortie, 'oui', options());
      await publier('ana', id, 'Mon mot.', options());
      await creerInvitation('ana', id, { jours: '7', places: '3' }, options());
      await enregistrerReglages('ana', { ...(await reglagesDe('ana', options())), rappels: false }, options());
      const exporte = (await exporterDonnees('ana', options())) as {
        communaute: Record<'clubs' | 'evenements', Record<string, unknown>[]>;
        vieDesClubs: Record<string, unknown>;
        notifications: Record<string, unknown>;
      };
      expect(exporte.communaute.clubs[0]).toMatchObject({ nom: 'Les Foulées du matin', role: 'animateur', avis: true });
      expect(exporte.communaute.evenements[0]).toMatchObject({
        club: 'Les Foulées du matin',
        heure: '09:00',
        reponse: 'oui',
      });
      expect(exporte.vieDesClubs).toMatchObject({
        publications: [{ club: 'Les Foulées du matin', texte: 'Mon mot.', masque: false }],
        invitations: [{ club: 'Les Foulées du matin', places: 3, utilisees: 0 }],
        retraits: [],
      });
      expect(exporte.notifications).toMatchObject({
        recues: [{ type: 'club-role', club: 'Les Foulées du matin', challenge: null }],
        reglages: { rappels: false },
      });
      expect(JSON.stringify(exporte)).not.toMatch(/test-boris|test-createur|empreinte/);

      await signaler(
        vueDe('boris'),
        { type: 'publication', id: await premierePublication(), sortieId: null },
        'spam',
        '',
        options(),
      );
      await supprimerCompte('ana', { ...options(), journal: { info: () => undefined } });
      expect((await stockage.lire((d) => d.social.evenement(sortie)))?.createurId).toBe('createur');
      expect(await stockage.lire((d) => d.clubPublications.liste({}))).toEqual([]);
      expect(await stockage.lire((d) => d.clubInvitations.liste({}))).toEqual([]);
      expect((await stockage.lire((d) => d.signalements.tous()))[0]?.cibleSupprimee).toBe(true);
    });

    const premierePublication = async () => (await stockage.lire((d) => d.clubPublications.liste({})))[0]?.id ?? '';
  });
}
