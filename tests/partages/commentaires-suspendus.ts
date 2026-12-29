/**
 * Commentaires d'une copie restaurée (migration 0038), sur les deux stockages. Une sauvegarde ne dit pas lesquels ont été
 * supprimés après elle : la fermeture des accès les suspend tous, sans en effacer un seul. Chacun remet ou efface les
 * siens.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import type { SortieValidee } from '@/lib/domain/sorties';
import {
  commentairesSuspendusDe,
  effacerMesCommentairesSuspendus,
  remettreMesCommentaires,
} from '@/lib/serveur/commentaires-suspendus';
import {
  basculerBravo,
  commenter,
  filCommunautaire,
  profilPublic,
  signalementsPourEquipe,
  signaler,
  sortieCommunautaire,
  traiterSignalement,
} from '@/lib/serveur/communaute';
import { bloquer, exporterDonnees } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, definirPartage, journalDe, journalPourCoach, sortiePourLecteur } from '@/lib/serveur/journal';
import { contestationsPourEquipe, contesterDecision, decisionsPourAuteur } from '@/lib/serveur/moderation';
import { fermerAcces } from '@/lib/serveur/sauvegarde/fermeture';
import { COURSE, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const membre = (usagerId: string): Vue => ({ usagerId, estAdmin: false });
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const [AUTRICE, PLUME, TIERS, LECTEUR] = ['autrice', 'plume', 'tiers', 'lecteur'].map(membre) as [Vue, Vue, Vue, Vue];

const SORTIE: SortieValidee = {
  date: '2026-12-10',
  type: 'facile',
  ...COURSE,
  titre: 'Sortie de test commentée',
  distanceM: 8000,
  dureeS: 2700,
  deniveleM: 20,
  notes: '',
  ressenti: '',
  rpe: 4,
};
/** Dans l'ordre d'écriture : deux de Plume, dont un masqué par l'équipe, un d'un tiers, un de l'autrice de la sortie. */
const [LU, MASQUE, DU_TIERS, DE_L_AUTRICE] = ['Texte lu', 'Texte masqué', 'Texte du tiers', 'Texte de l’autrice'];
const FERMETURE = '2026-12-26T15:00:00.000Z';

export function suiteCommentairesSuspendus(fabrique: FabriqueStockage): void {
  describe('commentaires suspendus par une reprise', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    let sortieId: string;
    const le = (jour: number, heure = 15) => ({ stockage, maintenant: new Date(Date.UTC(2026, 11, jour, heure)) });
    const gardee = async () => (await stockage.lire((d) => d.sorties.parId(sortieId)))!;
    const idDe = async (texte: string) => (await gardee()).commentaires.find((c) => c.texte === texte)!.id;
    const partager = (jour: number) => definirPartage('autrice', sortieId, 'membres', true, le(jour));
    /** Les commentaires qu'une personne lit sur la page de la sortie, et combien le fil en compte pour elle. */
    const lus = async (vue: Vue, jour = 27) => {
      const page = await sortieCommunautaire(vue, sortieId, le(jour));
      const carte = (await filCommunautaire(vue, 1, le(jour))).elements.find((s) => s.id === sortieId);
      return { textes: page?.commentaires.map((c) => c.texte), comptes: carte?.nbCommentaires };
    };
    const suspendus = async () => [
      await commentairesSuspendusDe('plume', le(28)),
      await commentairesSuspendusDe('tiers', le(28)),
      await commentairesSuspendusDe('autrice', le(28)),
      await commentairesSuspendusDe('lecteur', le(28)),
    ];
    const signalerCommentaire = async (texte: string, precision: string) => {
      await signaler(LECTEUR, { type: 'commentaire', id: await idDe(texte), sortieId }, 'autre', precision, le(22));
      const ouverts = await signalementsPourEquipe(EQUIPE, le(22));
      return ouverts.find((g) => g.precision === precision)!.id;
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      const comptes = ['equipe', 'autrice', 'plume', 'tiers', 'lecteur'].map((id) => usagerDeTest(id));
      await insererUsagers(stockage, ...comptes.map((u) => ({ ...u, profilPublic: u.id === 'autrice' })));
      sortieId = await creerSortie('autrice', SORTIE, 'saisie', le(20));
      await partager(20);
      await commenter(PLUME, sortieId, LU!, le(21, 10));
      await commenter(PLUME, sortieId, MASQUE!, le(21, 11));
      await commenter(TIERS, sortieId, DU_TIERS!, le(21, 12));
      await commenter(AUTRICE, sortieId, DE_L_AUTRICE!, le(21, 13));
      await basculerBravo(PLUME, sortieId, le(21));
      const signalement = await signalerCommentaire(MASQUE!, 'À masquer.');
      const motifs = { regle: 'spam', explication: 'Texte de test : lien répété.' };
      await traiterSignalement(EQUIPE, signalement, 'masquer', motifs, le(22));
    });
    afterEach(() => base.fermer());

    it('la fermeture date chaque commentaire et n’en efface aucun ; une seconde garde la première date', async () => {
      const avant = await gardee();
      expect(avant.commentaires.map((c) => c.texte)).toEqual([LU, MASQUE, DU_TIERS, DE_L_AUTRICE]);
      expect(avant.commentaires.map((c) => c.suspenduLe)).toEqual([null, null, null, null]);
      expect(await fermerAcces(stockage, { ...le(26), essai: true })).toMatchObject({ commentaires: 4 });
      expect(await gardee()).toEqual(avant);

      expect(await fermerAcces(stockage, le(26))).toMatchObject({ commentaires: 4 });
      const apres = await gardee();
      expect(apres.commentaires).toEqual(avant.commentaires.map((c) => ({ ...c, suspenduLe: FERMETURE })));
      // Les bravos restent comme ils sont.
      expect(apres.bravos).toEqual(['plume']);

      expect(await fermerAcces(stockage, { ...le(27), essai: true })).toMatchObject({ commentaires: 0 });
      expect(await fermerAcces(stockage, le(27))).toMatchObject({ commentaires: 0 });
      expect((await gardee()).commentaires).toEqual(apres.commentaires);
    });

    it('suspendu, il n’est lu ni compté par personne d’autre que son auteur, même quand la sortie est repartagée', async () => {
      expect(await lus(AUTRICE, 25)).toEqual({ textes: [LU, DU_TIERS, DE_L_AUTRICE], comptes: 3 });
      expect(await lus(EQUIPE, 25)).toEqual({ textes: [LU, MASQUE, DU_TIERS, DE_L_AUTRICE], comptes: 4 });
      expect((await journalDe('autrice', le(25)))[0]?.nbCommentaires).toBe(4);

      await fermerAcces(stockage, le(26));
      await partager(27);
      expect(await lus(LECTEUR)).toEqual({ textes: [], comptes: 0 });
      expect(await lus(EQUIPE)).toEqual({ textes: [], comptes: 0 });
      expect(await lus(AUTRICE)).toEqual({ textes: [DE_L_AUTRICE], comptes: 1 });
      expect(await lus(TIERS)).toEqual({ textes: [DU_TIERS], comptes: 1 });
      expect(await lus(PLUME)).toEqual({ textes: [LU, MASQUE], comptes: 2 });
      expect((await profilPublic(LECTEUR, 'test-autrice', le(27)))?.sorties[0]?.nbCommentaires).toBeUndefined();
      // Le journal de l'autrice, ce que l'équipe et un coach en lisent, et l'export de l'autrice.
      expect((await journalDe('autrice', le(27)))[0]?.nbCommentaires).toBe(0);
      expect((await sortiePourLecteur({ id: 'equipe', estAdmin: true }, sortieId, le(27)))?.sortie.nbCommentaires).toBe(
        0,
      );
      await stockage.transaction(async (d) => {
        const instant = le(27).maintenant.toISOString();
        await d.coachs.inserer({ usagerId: 'lecteur', accordeLe: instant, accordeParId: 'equipe' });
        const suivi = { id: 'suivi', coachId: 'lecteur', athleteId: 'autrice', statut: 'active' } as const;
        const dates = { proposeeLe: instant, proposeeParId: 'equipe', repondueLe: instant, termineeLe: null };
        await d.affectations.inserer({ ...suivi, ...dates });
        await d.partagesSuivi.inserer({
          ...{ id: 'partage', usagerId: 'autrice', affectationId: 'suivi', categorie: 'journal' },
          ...{ accordeLe: instant, retireLe: null },
        });
      });
      expect((await journalPourCoach('lecteur', 'autrice', le(27)))?.[0]?.nbCommentaires).toBe(0);
      const { sorties } = (await exporterDonnees('autrice', le(27))) as {
        sorties: { commentairesRecus: { texte: string; suspenduLe: string | null }[] }[];
      };
      expect(sorties[0]?.commentairesRecus.map((c) => [c.texte, c.suspenduLe])).toEqual([[DE_L_AUTRICE, FERMETURE]]);
      // Un commentaire suspendu ne se signale pas : personne d'autre ne le voit.
      const cible = { type: 'commentaire', id: await idDe(LU!), sortieId } as const;
      await expect(signaler(LECTEUR, cible, 'spam', '', le(27))).rejects.toThrow();
      // Un commentaire écrit après la reprise se lit tout de suite.
      await commenter(PLUME, sortieId, 'Texte neuf', le(27));
      expect(await lus(LECTEUR)).toEqual({ textes: ['Texte neuf'], comptes: 1 });
    });

    it('l’équipe ne le lit que sous un signalement ouvert', async () => {
      const ferme = await signalerCommentaire(LU!, 'Classé ensuite.');
      await traiterSignalement(EQUIPE, ferme, 'classer', {}, le(22));
      const ouvert = await signalerCommentaire(DU_TIERS!, 'Encore ouvert.');
      const [decision] = await decisionsPourAuteur('plume', 'fr', le(23));
      await contesterDecision('plume', decision!.id, 'Texte de test : ce lien mène au site du club.', le(23));
      const detail = async (id: string) =>
        (await signalementsPourEquipe(EQUIPE, le(27))).find((g) => g.id === id)!.cible;
      const conteste = async () => (await contestationsPourEquipe(EQUIPE, le(27)))[0]?.contenu;
      expect((await detail(ferme)).detail).toBe(LU);
      expect((await conteste())?.extrait).toBe(MASQUE);

      await fermerAcces(stockage, le(26));
      await partager(27);
      expect(await detail(ouvert)).toMatchObject({ disponible: true, detail: DU_TIERS, auteur: 'test-tiers' });
      expect((await lus(EQUIPE)).textes).toEqual([DU_TIERS]);
      expect(await detail(ferme)).toMatchObject({ disponible: false, auteur: '' });
      expect(JSON.stringify(await detail(ferme))).not.toContain(LU);
      // La contestation reste à traiter ; son texte se relit quand son auteur a remis ses commentaires.
      expect(await conteste()).toMatchObject({ disponible: true, extrait: null });
      expect(await decisionsPourAuteur('plume', 'fr', le(27))).toMatchObject([{ contenu: { extrait: MASQUE } }]);
      await remettreMesCommentaires('plume', le(27));
      expect((await conteste())?.extrait).toBe(MASQUE);

      await traiterSignalement(EQUIPE, ouvert, 'classer', {}, le(27));
      expect(await detail(ouvert)).toMatchObject({ disponible: false, auteur: '' });
    });

    it('son auteur les compte et les remet tous d’un geste, sans contourner un masquage ni un blocage', async () => {
      expect(await suspendus()).toEqual([0, 0, 0, 0]);
      await fermerAcces(stockage, le(26));
      // La sortie est privée : la page n'est plus ouverte, le geste reste possible.
      expect(await sortieCommunautaire(PLUME, sortieId, le(27))).toBeNull();
      expect(await suspendus()).toEqual([2, 1, 1, 0]);
      expect(await remettreMesCommentaires('plume', le(27))).toBe(2);
      expect(await suspendus()).toEqual([0, 1, 1, 0]);
      expect(await remettreMesCommentaires('plume', le(27))).toBe(0);

      await partager(27);
      expect(await lus(LECTEUR)).toEqual({ textes: [LU], comptes: 1 });
      expect((await gardee()).commentaires.map((c) => [c.masque, c.suspenduLe])).toEqual([
        [false, null],
        [true, null],
        [false, FERMETURE],
        [false, FERMETURE],
      ]);
      await bloquer('lecteur', 'plume', le(27));
      expect(await lus(LECTEUR)).toEqual({ textes: [], comptes: 0 });
      // Une autre reprise les suspend de nouveau, à sa propre date.
      expect(await fermerAcces(stockage, le(29))).toMatchObject({ commentaires: 2 });
      expect((await gardee()).commentaires.map((c) => c.suspenduLe)).toEqual([
        '2026-12-29T15:00:00.000Z',
        '2026-12-29T15:00:00.000Z',
        FERMETURE,
        FERMETURE,
      ]);
    });

    it('ou les efface tous d’un geste : les siens, suspendus, et eux seuls', async () => {
      const signalement = await signalerCommentaire(LU!, 'Encore ouvert.');
      await fermerAcces(stockage, le(26));
      const compte = (await exporterDonnees('plume', le(27))) as {
        commentairesEcrits: { texte: string; suspenduLe: string | null }[];
      };
      expect(compte.commentairesEcrits.map((c) => [c.texte, c.suspenduLe])).toEqual([
        [LU, FERMETURE],
        [MASQUE, FERMETURE],
      ]);
      await partager(27);
      await commenter(PLUME, sortieId, 'Texte neuf', le(27));
      await definirPartage('autrice', sortieId, 'prive', false, le(27));

      expect(await effacerMesCommentairesSuspendus('plume', le(28))).toBe(2);
      expect((await gardee()).commentaires.map((c) => c.texte)).toEqual([DU_TIERS, DE_L_AUTRICE, 'Texte neuf']);
      expect(await suspendus()).toEqual([0, 1, 1, 0]);
      expect(await effacerMesCommentairesSuspendus('plume', le(28))).toBe(0);
      expect(await effacerMesCommentairesSuspendus('lecteur', le(28))).toBe(0);
      const cible = (await signalementsPourEquipe(EQUIPE, le(28))).find((g) => g.id === signalement)?.cible;
      expect(cible).toMatchObject({ disponible: false, titre: 'Contenu retiré' });
    });
  });
}
