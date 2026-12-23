/**
 * Protection des données (étape #140), jouée sur chaque adaptateur de stockage : fichier JSON dans tests/unit,
 * PostgreSQL dans tests/postgres.
 *
 * - Un club, un challenge ou un événement se signale, se masque et se conteste comme une sortie : un seul circuit.
 * - Un challenge réservé aux membres d'un club ne se signale pas de l'extérieur, et un contenu masqué non plus.
 * - Un club garde toujours un responsable : il passe au membre le plus ancien, ou part avec son dernier membre.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { signaler, signalementsPourEquipe, traiterSignalement } from '@/lib/serveur/communaute';
import { supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { contesterDecision, decisionsPourAuteur, repondreContestation, signalementsDe } from '@/lib/serveur/moderation';
import { creerChallenge, creerClub, creerEvenement, quitterClub, rejoindreClub } from '@/lib/serveur/social';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const MAINTENANT = new Date('2026-12-23T15:00:00Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const MEMBRE: Vue = { usagerId: 'membre', estAdmin: false };
const TEMOIN: Vue = { usagerId: 'temoin', estAdmin: false };
const MOTIFS = { regle: 'spam', explication: 'Publicité répétée dans la description du club.' };

export function suiteProtectionDonnees(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  let minute = 0;

  /** Chaque appel avance d'une minute : l'ordre des adhésions suit l'ordre des appels. */
  const options = () => ({ stockage, maintenant: new Date(MAINTENANT.getTime() + minute++ * 60_000) });

  async function refus(appel: Promise<unknown>): Promise<string | null> {
    const erreur = await appel.catch((e: unknown) => e);
    if (!(erreur instanceof ErreurMetier)) throw new Error('Un refus était attendu.');
    return erreur.cle;
  }

  beforeEach(async () => {
    minute = 0;
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      usagerDeTest('createur'),
      usagerDeTest('membre'),
      usagerDeTest('temoin'),
      usagerDeTest('equipe'),
    );
  });

  afterEach(async () => {
    await base.fermer();
  });

  describe('un seul circuit de signalement', () => {
    it('un club signalé est masqué avec une décision motivée, contesté par son créateur, puis rétabli', async () => {
      const clubId = await creerClub('createur', 'Club de test', 'Description de test.', options());
      expect(await signaler(MEMBRE, { type: 'club', id: clubId, sortieId: null }, 'spam', '', options())).toBe(
        'envoye',
      );
      expect(await signaler(MEMBRE, { type: 'club', id: clubId, sortieId: null }, 'spam', '', options())).toBe('deja');

      const [signalement] = await signalementsPourEquipe(EQUIPE, options());
      expect(signalement?.cible).toMatchObject({
        type: 'club',
        disponible: true,
        titre: 'Club «\u00a0Club de test\u00a0»',
        auteur: 'test-createur',
        masquee: false,
      });
      await traiterSignalement(EQUIPE, signalement?.id ?? '', 'masquer', MOTIFS, options());
      expect((await stockage.lire((d) => d.social.club(clubId)))?.masque).toBe(true);
      expect((await signalementsDe('membre', 'fr', options()))[0]).toMatchObject({ type: 'Un club' });

      const [decision] = await decisionsPourAuteur('createur', 'fr', options());
      expect(decision?.contenu).toMatchObject({
        type: 'club',
        disponible: true,
        titre: 'Club «\u00a0Club de test\u00a0»',
      });
      expect(decision?.contestable).toBe(true);
      await contesterDecision('createur', decision?.id ?? '', 'Ce n’était pas de la publicité.', options());
      await repondreContestation(EQUIPE, decision?.id ?? '', true, 'Vous avez raison, le club est rétabli.', options());
      expect((await stockage.lire((d) => d.social.club(clubId)))?.masque).toBe(false);
      expect((await decisionsPourAuteur('createur', 'en', options()))[0]).toMatchObject({
        etat: 'levee',
        contestation: 'acceptee',
        contenu: { titre: 'Club “Club de test”' },
      });
    });

    it('un événement masqué peut être rétabli par l’équipe, qui lève la décision', async () => {
      const id = await creerEvenement(
        'createur',
        { titre: 'Événement test', lieu: 'Lieu test', debutLe: '2027-01-10', description: '' },
        options(),
      );
      await signaler(TEMOIN, { type: 'evenement', id, sortieId: null }, 'spam', '', options());
      const premier = (await signalementsPourEquipe(EQUIPE, options()))[0]?.id ?? '';
      await traiterSignalement(EQUIPE, premier, 'masquer', MOTIFS, options());
      // Un contenu masqué ne se signale plus.
      expect(await refus(signaler(MEMBRE, { type: 'evenement', id, sortieId: null }, 'spam', '', options()))).toBe(
        'community.report.notFound',
      );
      // Un second signalement, déposé avant le masquage par une autre voie, permet de le rétablir.
      await stockage.transaction((d) =>
        d.signalements.insererSiNouveau({
          id: 'g-retablir',
          signaleParId: 'membre',
          cibleType: 'evenement',
          cibleId: id,
          sortieId: null,
          motif: 'spam',
          precision: '',
          creeLe: MAINTENANT.toISOString(),
          statut: 'ouvert',
          cibleSupprimee: false,
          fermeLe: null,
        }),
      );
      await traiterSignalement(EQUIPE, 'g-retablir', 'retablir', {}, options());
      expect((await stockage.lire((d) => d.social.evenement(id)))?.masque).toBe(false);
      expect((await decisionsPourAuteur('createur', 'fr', options()))[0]?.etat).toBe('levee');
    });

    it('un challenge de club ne se signale que par ses membres ; son propre contenu jamais', async () => {
      const clubId = await creerClub('createur', 'Club de test', '', options());
      const id = await creerChallenge(
        'createur',
        { titre: 'Challenge test', description: '', debut: '2026-12-20', fin: '2026-12-31', clubId },
        options(),
      );
      const cible = { type: 'challenge' as const, id, sortieId: null };
      expect(await refus(signaler(TEMOIN, cible, 'spam', '', options()))).toBe('community.report.notFound');
      expect(await refus(signaler({ usagerId: 'createur', estAdmin: false }, cible, 'spam', '', options()))).toBe(
        'community.report.ownContent',
      );
      await rejoindreClub('membre', clubId, options());
      expect(await signaler(MEMBRE, cible, 'spam', '', options())).toBe('envoye');
    });
  });

  describe('départs d’un club', () => {
    it('le créateur part : le club passe au membre le plus ancien, qui en devient administrateur', async () => {
      const clubId = await creerClub('createur', 'Club de test', '', options());
      await rejoindreClub('membre', clubId, options());
      await rejoindreClub('temoin', clubId, options());
      await quitterClub('createur', clubId, options());
      const club = await stockage.lire((d) => d.social.club(clubId));
      expect(club?.createurId).toBe('membre');
      expect((await stockage.lire((d) => d.social.membre(clubId, 'membre')))?.role).toBe('admin');
      expect((await stockage.lire((d) => d.social.membre(clubId, 'temoin')))?.role).toBe('membre');
    });

    it('le dernier membre part : le club et ses challenges sont retirés, et leurs signalements le disent', async () => {
      const clubId = await creerClub('createur', 'Club de test', '', options());
      await rejoindreClub('membre', clubId, options());
      await signaler(MEMBRE, { type: 'club', id: clubId, sortieId: null }, 'spam', '', options());
      await creerChallenge(
        'createur',
        { titre: 'Challenge test', description: '', debut: '2026-12-20', fin: '2026-12-31', clubId },
        options(),
      );
      await quitterClub('membre', clubId, options());
      await quitterClub('createur', clubId, options());
      expect(await stockage.lire((d) => d.social.club(clubId))).toBeNull();
      expect(await stockage.lire((d) => d.social.challenges())).toEqual([]);
      const [signalement] = await stockage.lire((d) => d.signalements.tous());
      expect(signalement?.cibleSupprimee).toBe(true);
    });

    it('la suppression du compte du créateur confie le club au membre le plus ancien', async () => {
      const clubId = await creerClub('createur', 'Club de test', '', options());
      const seul = await creerClub('createur', 'Club sans membre', '', options());
      await rejoindreClub('temoin', clubId, options());
      await rejoindreClub('membre', clubId, options());
      await supprimerCompte('createur', { ...options(), journal: { info: () => undefined } });
      expect((await stockage.lire((d) => d.social.club(clubId)))?.createurId).toBe('temoin');
      expect(await stockage.lire((d) => d.social.club(seul))).toBeNull();
    });
  });
}
