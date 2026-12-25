/**
 * Échanges entre membres (page d'une sortie partagée, profil), joués sur chaque adaptateur de stockage : fichier JSON dans
 * tests/unit, PostgreSQL dans tests/postgres.
 *
 * - Chaque refus que la personne peut lire garde sa clé : la page l'affiche dans sa langue.
 * - La raison choisie et les précisions d'un signalement arrivent telles quelles à l'équipe.
 * - Un blocage ferme aux deux personnes la page de l'autre et celles de ses sorties, jusqu'au déblocage.
 * - Une sortie ou un commentaire part avec le compte de son auteur : aucun contenu ne reste sans pseudo.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import type { SortieValidee } from '@/lib/domain/sorties';
import {
  commenter,
  filCommunautaire,
  profilPublic,
  signaler,
  sortieCommunautaire,
  type CibleDemandee,
} from '@/lib/serveur/communaute';
import { bloquer, debloquer, modifierProfil, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie, definirPartage } from '@/lib/serveur/journal';
import { COURSE, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const MAINTENANT = new Date('2026-12-13T15:00:00Z');
const AUTRICE: Vue = { usagerId: 'autrice', estAdmin: false };
const MEMBRE: Vue = { usagerId: 'membre', estAdmin: false };
const TEMOIN: Vue = { usagerId: 'temoin', estAdmin: false };
const ANONYME: Vue = { usagerId: null, estAdmin: false };

const SORTIE: SortieValidee = {
  date: '2026-12-10',
  type: 'facile',
  ...COURSE,
  titre: 'Sortie de test',
  distanceM: 8000,
  dureeS: 2700,
  deniveleM: 20,
  notes: 'Donnée de test, sans valeur réelle.',
  ressenti: '',
  rpe: null,
};

export function suiteCommunauteServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;

  const options = () => ({ stockage, maintenant: MAINTENANT });

  async function sortieDe(auteurId: string, partage: 'membres' | 'prive' = 'membres'): Promise<string> {
    const id = await creerSortie(auteurId, SORTIE, 'saisie', options());
    if (partage === 'membres') await definirPartage(auteurId, id, 'membres', true, options());
    return id;
  }

  async function commentaireDe(vue: Vue, sortieId: string): Promise<string> {
    await commenter(vue, sortieId, 'Commentaire de test.', options());
    const s = await stockage.lire((d) => d.sorties.parId(sortieId));
    return s?.commentaires.find((c) => c.auteurId === vue.usagerId)?.id ?? '';
  }

  /** Refus attendu : sa clé, son message français (journaux, équipe), puis celui de la page anglaise. */
  async function refus(appel: Promise<unknown>): Promise<(string | null)[]> {
    const erreur = await appel.catch((e: unknown) => e);
    if (!(erreur instanceof ErreurMetier)) throw new Error('Un refus était attendu.');
    return [erreur.cle, erreur.message, erreur.dans('en')];
  }

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      { ...usagerDeTest('autrice'), profilPublic: true, biographie: 'Présentation de test.' },
      { ...usagerDeTest('membre'), profilPublic: true },
      usagerDeTest('temoin'),
    );
  });

  afterEach(async () => {
    await base.fermer();
  });

  describe('refus, dans la langue de la page', () => {
    it('commenter une sortie fermée à la personne : le même refus, qui ne dit pas pourquoi', async () => {
      const attendu = [
        'community.comment.notAllowed',
        'Vous ne pouvez pas commenter cette sortie.',
        'You cannot comment on this run.',
      ];
      const partagee = await sortieDe('autrice');
      const privee = await sortieDe('autrice', 'prive');
      const demande = (vue: Vue, sortieId: string) => commenter(vue, sortieId, 'Commentaire de test.', options());
      expect(await refus(demande(MEMBRE, 'sortie-inconnue'))).toEqual(attendu);
      expect(await refus(demande(MEMBRE, privee))).toEqual(attendu);
      expect(await refus(demande(ANONYME, partagee))).toEqual(attendu);
      await bloquer('autrice', 'membre', options());
      expect(await refus(demande(MEMBRE, partagee))).toEqual(attendu);
      expect((await stockage.lire((d) => d.sorties.parId(partagee)))?.commentaires).toEqual([]);
    });

    it('signaler un contenu que la personne ne voit pas, le sien, ou sans session', async () => {
      const introuvable = ['community.report.notFound', 'Ce contenu est introuvable.', 'This content cannot be found.'];
      const sien = [
        'community.report.ownContent',
        'Vous ne pouvez pas signaler votre propre contenu.',
        'You cannot report your own content.',
      ];
      const partagee = await sortieDe('autrice');
      const privee = await sortieDe('autrice', 'prive');
      const commentaire = await commentaireDe(MEMBRE, partagee);
      const demande = (vue: Vue, cible: CibleDemandee) => signaler(vue, cible, 'spam', '', options());
      const sortie = (id: string): CibleDemandee => ({ type: 'sortie', id, sortieId: null });
      const membre = (id: string): CibleDemandee => ({ type: 'membre', id, sortieId: null });
      for (const cible of [
        sortie('sortie-inconnue'),
        sortie(privee),
        membre('membre-inconnu'),
        // Profil fermé : le même refus que pour un membre qui n'existe pas.
        membre('temoin'),
        // Commentaire inconnu, ou envoyé sans sa sortie.
        { type: 'commentaire', id: 'commentaire-inconnu', sortieId: partagee } as const,
        { type: 'commentaire', id: commentaire, sortieId: null } as const,
      ]) {
        expect(await refus(demande(MEMBRE, cible)), `${cible.type} ${cible.id}`).toEqual(introuvable);
      }
      expect(await refus(demande(AUTRICE, sortie(partagee)))).toEqual(sien);
      expect(await refus(demande(AUTRICE, membre('autrice')))).toEqual(sien);
      expect(await refus(demande(MEMBRE, { type: 'commentaire', id: commentaire, sortieId: partagee }))).toEqual(sien);
      expect(await refus(demande(ANONYME, sortie(partagee)))).toEqual([
        'community.report.signIn',
        'Connectez-vous pour signaler un contenu.',
        'Sign in to report content.',
      ]);
      for (const usagerId of ['autrice', 'membre', 'temoin']) {
        expect(await stockage.lire((d) => d.signalements.envoyesPar(usagerId))).toEqual([]);
      }
    });
  });

  describe('signalement', () => {
    it('la raison choisie et les précisions arrivent à l’équipe ; un second envoi ne compte pas', async () => {
      const partagee = await sortieDe('autrice');
      const commentaire = await commentaireDe(AUTRICE, partagee);
      const demandes: [CibleDemandee, string, string][] = [
        [{ type: 'sortie', id: partagee, sortieId: null }, 'autre', '  Précision de test.  '],
        [{ type: 'commentaire', id: commentaire, sortieId: partagee }, 'harcelement', ''],
        [{ type: 'membre', id: 'autrice', sortieId: null }, 'spam', ''],
      ];
      for (const [cible, motif, precision] of demandes) {
        expect(await signaler(MEMBRE, cible, motif, precision, options()), cible.type).toBe('envoye');
        // Le second envoi, même sous une autre raison, laisse le premier tel quel.
        expect(await signaler(MEMBRE, cible, 'inapproprie', '', options()), cible.type).toBe('deja');
      }
      const recus = await stockage.lire((d) => d.signalements.envoyesPar('membre'));
      expect(recus.map((g) => [g.cibleType, g.cibleId, g.sortieId, g.motif, g.precision, g.statut]).sort()).toEqual([
        ['commentaire', commentaire, partagee, 'harcelement', '', 'ouvert'],
        ['membre', 'autrice', null, 'spam', '', 'ouvert'],
        ['sortie', partagee, null, 'autre', 'Précision de test.', 'ouvert'],
      ]);
    });
  });

  describe('blocage', () => {
    it('ferme aux deux personnes le profil et les sorties de l’autre, puis le déblocage les rouvre', async () => {
      const deLautrice = await sortieDe('autrice');
      const duMembre = await sortieDe('membre');
      /** Ce que chaque personne voit de l'autre : son profil, la page de sa sortie, sa sortie dans le fil. */
      const vues = async () => {
        const lues: boolean[] = [];
        for (const [vue, pseudo, sortieId] of [
          [MEMBRE, 'test-autrice', deLautrice],
          [AUTRICE, 'test-membre', duMembre],
        ] as const) {
          lues.push((await profilPublic(vue, pseudo, options())) !== null);
          lues.push((await sortieCommunautaire(vue, sortieId, options())) !== null);
          lues.push((await filCommunautaire(vue, 1, options())).elements.some((s) => s.id === sortieId));
        }
        return lues;
      };
      expect(await vues()).toEqual([true, true, true, true, true, true]);
      await bloquer('membre', 'autrice', options());
      expect(await vues()).toEqual([false, false, false, false, false, false]);
      // Une autre personne, qui n'a bloqué personne, voit toujours les deux.
      expect(await profilPublic(TEMOIN, 'test-autrice', options())).not.toBeNull();
      expect(await sortieCommunautaire(TEMOIN, duMembre, options())).not.toBeNull();
      await debloquer('membre', 'autrice', options());
      expect(await vues()).toEqual([true, true, true, true, true, true]);
    });
  });

  describe('nom de l’auteur', () => {
    it('ne mène à son profil que si la personne l’a ouvert : fermé, le lien n’irait nulle part', async () => {
      const sortie = await sortieDe('temoin');
      await commentaireDe(MEMBRE, sortie);
      const auteurs = async (vue: Vue) => {
        const carte = (await filCommunautaire(vue, 1, options())).elements[0];
        const page = await sortieCommunautaire(vue, sortie, options());
        return [carte?.auteur.profilOuvert, page?.auteur.profilOuvert, page?.commentaires[0]?.auteur.profilOuvert];
      };
      expect(await auteurs(AUTRICE)).toEqual([false, false, true]);
      expect(await profilPublic(AUTRICE, 'test-temoin', options())).toBeNull();
      // Le sien s'ouvre toujours : c'est sa page.
      expect(await auteurs(TEMOIN)).toEqual([true, true, true]);
      await modifierProfil('temoin', { pseudo: 'test-temoin', biographie: '', profilPublic: true }, options());
      expect(await auteurs(AUTRICE)).toEqual([true, true, true]);
      expect(await profilPublic(AUTRICE, 'test-temoin', options())).not.toBeNull();
    });
  });

  describe('contenu sans auteur', () => {
    it('n’existe pas : les sorties et les commentaires partent avec le compte', async () => {
      const deLautrice = await sortieDe('autrice');
      const duMembre = await sortieDe('membre');
      await commentaireDe(MEMBRE, deLautrice);
      await commentaireDe(TEMOIN, deLautrice);
      const journal = { info: () => undefined };
      await supprimerCompte('membre', { ...options(), journal });
      expect(await sortieCommunautaire(AUTRICE, duMembre, options())).toBeNull();
      expect(await profilPublic(AUTRICE, 'test-membre', options())).toBeNull();
      const restante = await sortieCommunautaire(AUTRICE, deLautrice, options());
      expect(restante?.auteur.pseudo).toBe('test-autrice');
      expect(restante?.commentaires.map((c) => c.auteur.pseudo)).toEqual(['test-temoin']);
      expect((await filCommunautaire(TEMOIN, 1, options())).elements.map((s) => s.auteur.pseudo)).toEqual([
        'test-autrice',
      ]);
    });
  });
}
