/**
 * Modération motivée (conformité, C2), jouée sur chaque adaptateur de stockage : fichier JSON dans tests/unit,
 * PostgreSQL dans tests/postgres.
 *
 * - Masquer un contenu exige la règle enfreinte et une explication : elles forment l'exposé des motifs de l'auteur.
 * - L'auteur lit la décision dans Mon espace, la conteste une fois dans le délai ; l'équipe accepte ou rejette.
 * - La personne qui a signalé voit l'état de son signalement, jamais l'explication adressée à l'auteur.
 * - Ni l'auteur ni l'export ne révèlent qui a signalé ; le journal d'audit garde chaque étape, sans texte saisi.
 * - Ce que lit la personne suit la langue de sa page ; l'équipe lit en français et voit la langue de ses courriels, pour
 *   lui écrire dans une langue qu'elle comprend. Aucun texte écrit par quelqu'un n'est traduit.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { DELAI_CONTESTATION_JOURS, finDelaiContestation } from '@/lib/domain/moderation';
import type { SortieValidee } from '@/lib/domain/sorties';
import { typographier } from '@/lib/i18n/typographie';
import {
  commenter,
  filCommunautaire,
  signalementsPourEquipe,
  signaler,
  traiterSignalement,
} from '@/lib/serveur/communaute';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie, definirPartage, supprimerSortie } from '@/lib/serveur/journal';
import {
  contestationsPourEquipe,
  contesterDecision,
  decisionsPourAuteur,
  repondreContestation,
  signalementsDe,
} from '@/lib/serveur/moderation';
import { COURSE, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const MAINTENANT = new Date('2026-12-13T15:00:00Z');
const PLUS_TARD = new Date('2026-12-13T18:00:00Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const MEMBRE: Vue = { usagerId: 'membre', estAdmin: false };
const TEMOIN: Vue = { usagerId: 'temoin', estAdmin: false };
const AUTRICE: Vue = { usagerId: 'autrice', estAdmin: false };

const MOTIFS = {
  regle: 'spam',
  explication: 'Texte de test : lien commercial répété dans les notes de la sortie.',
} as const;
const CONTESTATION = 'Texte de test : ce lien mène au site du club, sans vente.';
const REPONSE = 'Texte de test : réponse de l’équipe après relecture.';

const SORTIE: SortieValidee = {
  date: '2026-12-10',
  type: 'facile',
  ...COURSE,
  titre: 'Sortie de test à modérer',
  distanceM: 8000,
  dureeS: 2700,
  deniveleM: 20,
  notes: 'Donnée de test, sans valeur réelle.',
  ressenti: '',
  rpe: null,
};

export function suiteModeration(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;

  function options(maintenant: Date = MAINTENANT) {
    return { stockage, maintenant };
  }

  async function sortiePartagee(auteurId = 'autrice'): Promise<string> {
    const id = await creerSortie(auteurId, SORTIE, 'saisie', options());
    await definirPartage(auteurId, id, 'membres', true, options());
    return id;
  }

  /** Signale la sortie et renvoie l'identifiant du signalement ouvert de cette personne. */
  async function signalerSortie(vue: Vue, sortieId: string): Promise<string> {
    await signaler(vue, { type: 'sortie', id: sortieId, sortieId: null }, 'spam', '', options());
    const envoyes = await stockage.lire((d) => d.signalements.envoyesPar(vue.usagerId ?? ''));
    return envoyes.find((g) => g.cibleId === sortieId && g.statut === 'ouvert')?.id ?? '';
  }

  async function masquerSortie(sortieId: string): Promise<{ signalementId: string; decisionId: string }> {
    const signalementId = await signalerSortie(MEMBRE, sortieId);
    await traiterSignalement(EQUIPE, signalementId, 'masquer', MOTIFS, options());
    const decision = await stockage.lire((d) => d.decisions.enVigueurSur('sortie', sortieId));
    return { signalementId, decisionId: decision?.id ?? '' };
  }

  const sortie = (id: string) => stockage.lire((d) => d.sorties.parId(id));
  const decision = (id: string) => stockage.lire((d) => d.decisions.parId(id));
  const actions = async () => (await stockage.lire((d) => d.audit.recents(50))).map((e) => e.action).reverse();
  const avis = async (usagerId: string) =>
    (await stockage.lire((d) => d.courriels.de(usagerId))).filter((c) => c.modele === 'moderation');
  const dansLeFil = async (sortieId: string) =>
    (await filCommunautaire(MEMBRE, 1, options())).elements.some((c) => c.id === sortieId);

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      usagerDeTest('equipe'),
      usagerDeTest('autrice'),
      usagerDeTest('membre'),
      usagerDeTest('temoin'),
    );
  });

  afterEach(async () => {
    await base.fermer();
  });

  describe('décision de retrait', () => {
    it('masquer exige la règle et l’explication ; sans elles, rien ne change', async () => {
      const sortieId = await sortiePartagee();
      const signalementId = await signalerSortie(MEMBRE, sortieId);
      const refus: [{ regle?: string; explication?: string }, RegExp][] = [
        [{}, /Choisissez la règle enfreinte/],
        [{ regle: 'spam' }, /Expliquez la décision à l’auteur/],
        [{ regle: 'spam', explication: 'Trop bref' }, /au moins 10 caractères/],
        [{ regle: 'autre', explication: MOTIFS.explication }, /Choisissez la règle enfreinte/],
      ];
      for (const [motifs, message] of refus) {
        await expect(traiterSignalement(EQUIPE, signalementId, 'masquer', motifs, options())).rejects.toThrow(message);
      }
      expect((await sortie(sortieId))?.masquee).toBe(false);
      expect(await stockage.lire((d) => d.signalements.parId(signalementId))).toMatchObject({
        statut: 'ouvert',
        fermeLe: null,
      });
      expect(await stockage.lire((d) => d.decisions.deAuteur('autrice'))).toEqual([]);
      expect(await actions()).toEqual([]);
      expect(await avis('autrice')).toEqual([]);
    });

    it('retire le contenu, garde l’exposé des motifs, ferme tous les signalements ouverts et prévient l’auteur', async () => {
      const sortieId = await sortiePartagee();
      const premier = await signalerSortie(MEMBRE, sortieId);
      const second = await signalerSortie(TEMOIN, sortieId);
      await traiterSignalement(EQUIPE, premier, 'masquer', MOTIFS, options());

      expect((await sortie(sortieId))?.masquee).toBe(true);
      expect(await dansLeFil(sortieId)).toBe(false);
      for (const id of [premier, second]) {
        expect(await stockage.lire((d) => d.signalements.parId(id))).toMatchObject({
          statut: 'traite',
          fermeLe: MAINTENANT.toISOString(),
        });
      }
      const decisions = await stockage.lire((d) => d.decisions.deAuteur('autrice'));
      expect(decisions).toHaveLength(1);
      expect(decisions[0]).toMatchObject({
        signalementId: premier,
        cibleType: 'sortie',
        cibleId: sortieId,
        sortieId,
        auteurId: 'autrice',
        regle: 'spam',
        explication: MOTIFS.explication,
        decideLe: MAINTENANT.toISOString(),
        etat: 'en-vigueur',
        leveeLe: null,
        contestation: 'aucune',
      });
      expect(await avis('autrice')).toHaveLength(1);
      expect(await actions()).toEqual(['contenu.masquer']);
      // Le second signalement est déjà traité : l'équipe ne peut pas décider deux fois.
      await expect(traiterSignalement(EQUIPE, second, 'masquer', MOTIFS, options())).rejects.toThrow(/déjà traité/);
    });

    it('un commentaire masqué porte la décision, rattachée à sa sortie et à l’auteur du commentaire', async () => {
      const sortieId = await sortiePartagee();
      await commenter(MEMBRE, sortieId, 'Commentaire de test à modérer.', options());
      const commentaireId = (await sortie(sortieId))?.commentaires[0]?.id ?? '';
      await signaler(AUTRICE, { type: 'commentaire', id: commentaireId, sortieId }, 'spam', '', options());
      const signalementId = (await stockage.lire((d) => d.signalements.envoyesPar('autrice')))[0]?.id ?? '';
      await traiterSignalement(EQUIPE, signalementId, 'masquer', MOTIFS, options());

      expect((await sortie(sortieId))?.commentaires[0]?.masque).toBe(true);
      expect(await stockage.lire((d) => d.decisions.deAuteur('membre'))).toEqual([
        expect.objectContaining({ cibleType: 'commentaire', cibleId: commentaireId, sortieId, auteurId: 'membre' }),
      ]);
      const [vue] = await decisionsPourAuteur('membre', 'fr', options());
      expect(vue?.contenu).toEqual({
        type: 'commentaire',
        disponible: true,
        titre: typographier(`Commentaire sur « ${SORTIE.titre} »`),
        extrait: 'Commentaire de test à modérer.',
      });
      expect(vue?.lienSortie).toBeNull();
    });

    it('classer ne crée aucune décision et ne prévient personne', async () => {
      const sortieId = await sortiePartagee();
      const signalementId = await signalerSortie(MEMBRE, sortieId);
      await traiterSignalement(EQUIPE, signalementId, 'classer', {}, options());
      expect(await stockage.lire((d) => d.signalements.parId(signalementId))).toMatchObject({
        statut: 'classe',
        fermeLe: MAINTENANT.toISOString(),
      });
      expect(await stockage.lire((d) => d.decisions.deAuteur('autrice'))).toEqual([]);
      expect(await avis('autrice')).toEqual([]);
      expect(await actions()).toEqual(['signalement.classer']);
    });

    it('rétablir un contenu masqué lève la décision ; masquer à nouveau un contenu masqué est refusé', async () => {
      const sortieId = await sortiePartagee();
      const { decisionId } = await masquerSortie(sortieId);
      // Signalement resté ouvert sur un contenu déjà masqué (données antérieures, par exemple).
      await stockage.transaction((d) =>
        d.signalements.insererSiNouveau({
          id: 'g-ancien',
          signaleParId: 'temoin',
          cibleType: 'sortie',
          cibleId: sortieId,
          sortieId,
          motif: 'spam',
          precision: '',
          creeLe: MAINTENANT.toISOString(),
          statut: 'ouvert',
          cibleSupprimee: false,
          fermeLe: null,
        }),
      );
      await expect(traiterSignalement(EQUIPE, 'g-ancien', 'masquer', MOTIFS, options())).rejects.toThrow(/déjà masqué/);
      await traiterSignalement(EQUIPE, 'g-ancien', 'retablir', {}, options(PLUS_TARD));
      expect((await sortie(sortieId))?.masquee).toBe(false);
      expect(await dansLeFil(sortieId)).toBe(true);
      expect(await decision(decisionId)).toMatchObject({ etat: 'levee', leveeLe: PLUS_TARD.toISOString() });
      expect(await stockage.lire((d) => d.signalements.parId('g-ancien'))).toMatchObject({ statut: 'classe' });
      expect(await actions()).toEqual(['contenu.masquer', 'contenu.retablir']);
      expect(await avis('autrice')).toHaveLength(2);
    });
  });

  describe('exposé des motifs et contestation', () => {
    it('l’auteur lit la décision, sans savoir qui a signalé ni qui a décidé ; personne d’autre ne la voit', async () => {
      const sortieId = await sortiePartagee();
      await masquerSortie(sortieId);
      const vues = await decisionsPourAuteur('autrice', 'fr', options());
      expect(vues).toHaveLength(1);
      expect(vues[0]).toMatchObject({
        contenu: { type: 'sortie', disponible: true, titre: SORTIE.titre, extrait: null },
        lienSortie: `/mon-espace/sorties/${sortieId}`,
        regle: 'Ni spam ni publicité',
        explication: MOTIFS.explication,
        etat: 'en-vigueur',
        contestation: 'aucune',
        contestable: true,
        finDelai: finDelaiContestation(MAINTENANT.toISOString()),
      });
      const texte = JSON.stringify(vues);
      for (const interdit of ['test-membre', 'test-equipe', '"membre"', '"equipe"', 'signalementId', 'acteurId']) {
        expect(texte).not.toContain(interdit);
      }
      expect(await decisionsPourAuteur('membre', 'fr', options())).toEqual([]);
    });

    it('se conteste une seule fois, par l’auteur, avec une explication, et laisse une trace sans texte', async () => {
      const sortieId = await sortiePartagee();
      const { decisionId } = await masquerSortie(sortieId);
      await expect(contesterDecision('membre', decisionId, CONTESTATION, options())).rejects.toThrow(/introuvable/);
      await expect(contesterDecision('autrice', decisionId, 'Non.', options())).rejects.toThrow(/au moins/);
      await contesterDecision('autrice', decisionId, CONTESTATION, options(PLUS_TARD));
      expect(await decision(decisionId)).toMatchObject({
        contestation: 'ouverte',
        contestationTexte: CONTESTATION,
        contesteLe: PLUS_TARD.toISOString(),
      });
      await expect(contesterDecision('autrice', decisionId, CONTESTATION, options(PLUS_TARD))).rejects.toThrow(
        /déjà contesté/,
      );
      const trace = (await stockage.lire((d) => d.audit.recents(1)))[0];
      expect(trace).toMatchObject({
        action: 'decision.contester',
        acteurId: 'autrice',
        acteurRole: 'membre',
        cibleType: 'decision',
        cibleId: decisionId,
      });
      expect(JSON.stringify(trace)).not.toContain('test de');
      expect((await decisionsPourAuteur('autrice', 'fr', options(PLUS_TARD)))[0]?.contestable).toBe(false);
    });

    it('le délai de contestation se compte depuis la décision, jour du terme compris', async () => {
      const sortieId = await sortiePartagee();
      const { decisionId } = await masquerSortie(sortieId);
      const terme = new Date(finDelaiContestation(MAINTENANT.toISOString()));
      expect(terme.getTime() - MAINTENANT.getTime()).toBe(DELAI_CONTESTATION_JOURS * 24 * 60 * 60 * 1000);
      await expect(
        contesterDecision('autrice', decisionId, CONTESTATION, options(new Date(terme.getTime() + 1))),
      ).rejects.toThrow(/délai/);
      expect((await decisionsPourAuteur('autrice', 'fr', options(new Date(terme.getTime() + 1))))[0]?.contestable).toBe(
        false,
      );
      await contesterDecision('autrice', decisionId, CONTESTATION, options(terme));
      expect((await decision(decisionId))?.contestation).toBe('ouverte');
    });

    it('un contenu supprimé depuis la décision ne se conteste plus', async () => {
      const sortieId = await sortiePartagee();
      const { decisionId } = await masquerSortie(sortieId);
      await supprimerSortie('autrice', sortieId, options());
      await expect(contesterDecision('autrice', decisionId, CONTESTATION, options())).rejects.toThrow(/n’existe plus/);
      const [vue] = await decisionsPourAuteur('autrice', 'fr', options());
      expect(vue).toMatchObject({ contenu: { disponible: false }, lienSortie: null, contestable: false });
    });

    it('l’équipe rejette : la décision est maintenue et l’auteur lit la réponse', async () => {
      const sortieId = await sortiePartagee();
      const { decisionId } = await masquerSortie(sortieId);
      await contesterDecision('autrice', decisionId, CONTESTATION, options());
      await expect(repondreContestation(MEMBRE, decisionId, false, REPONSE, options())).rejects.toThrow(/réservé/);
      await expect(repondreContestation(EQUIPE, decisionId, false, 'Non.', options())).rejects.toThrow(/au moins/);
      await repondreContestation(EQUIPE, decisionId, false, REPONSE, options(PLUS_TARD));

      expect((await sortie(sortieId))?.masquee).toBe(true);
      expect(await decision(decisionId)).toMatchObject({
        etat: 'en-vigueur',
        contestation: 'rejetee',
        reponse: REPONSE,
        reponduLe: PLUS_TARD.toISOString(),
      });
      expect((await decisionsPourAuteur('autrice', 'fr', options()))[0]).toMatchObject({
        reponse: REPONSE,
        contestable: false,
      });
      await expect(repondreContestation(EQUIPE, decisionId, true, REPONSE, options(PLUS_TARD))).rejects.toThrow(
        /déjà reçu une réponse/,
      );
      expect(await actions()).toEqual(['contenu.masquer', 'decision.contester', 'contestation.rejeter']);
      // Un avis pour la décision, un pour la réponse (au plus un par heure).
      expect(await avis('autrice')).toHaveLength(2);
    });

    it('l’équipe accepte : la décision est levée et le contenu revient dans le fil', async () => {
      const sortieId = await sortiePartagee();
      const { decisionId } = await masquerSortie(sortieId);
      await contesterDecision('autrice', decisionId, CONTESTATION, options());
      await repondreContestation(EQUIPE, decisionId, true, REPONSE, options(PLUS_TARD));

      expect((await sortie(sortieId))?.masquee).toBe(false);
      expect(await dansLeFil(sortieId)).toBe(true);
      expect(await decision(decisionId)).toMatchObject({
        etat: 'levee',
        leveeLe: PLUS_TARD.toISOString(),
        contestation: 'acceptee',
        reponse: REPONSE,
      });
      expect(await stockage.lire((d) => d.decisions.enVigueurSur('sortie', sortieId))).toBeNull();
      expect(await contestationsPourEquipe(EQUIPE, options())).toEqual([]);
      expect(await actions()).toEqual(['contenu.masquer', 'decision.contester', 'contestation.accepter']);
      // La personne qui a signalé apprend que le contenu a été rétabli, sans lire la contestation ni la réponse.
      const vueSignaleur = await signalementsDe('membre', 'fr', options(PLUS_TARD));
      expect(vueSignaleur.map((g) => g.statut)).toEqual(['Contenu retiré, puis rétabli après réexamen']);
      expect(JSON.stringify(vueSignaleur)).not.toContain(REPONSE);
      expect(JSON.stringify(vueSignaleur)).not.toContain(CONTESTATION);
    });

    it('les contestations à examiner sont réservées à l’équipe, avec le contenu et les deux textes', async () => {
      const sortieId = await sortiePartagee();
      const { decisionId } = await masquerSortie(sortieId);
      await contesterDecision('autrice', decisionId, CONTESTATION, options(PLUS_TARD));
      await expect(contestationsPourEquipe(MEMBRE, options())).rejects.toThrow(/réservé/);
      expect(await contestationsPourEquipe(EQUIPE, options())).toEqual([
        {
          decisionId,
          contenu: { type: 'sortie', disponible: true, titre: SORTIE.titre, extrait: null },
          auteur: 'test-autrice',
          langueAuteur: 'fr',
          regle: 'Ni spam ni publicité',
          explication: MOTIFS.explication,
          decideLe: MAINTENANT.toISOString(),
          contestationTexte: CONTESTATION,
          contesteLe: PLUS_TARD.toISOString(),
        },
      ]);
    });
  });

  describe('langue de la page et langue de la personne', () => {
    /** Refus d'une contestation : sa clé, son message français et son texte anglais. */
    async function refus(contestation: Promise<void>): Promise<[string | null, string, string]> {
      const erreur = await contestation.then(
        () => null,
        (e: unknown) => e,
      );
      if (!(erreur instanceof ErreurMetier)) throw erreur ?? new Error('Un refus était attendu.');
      return [erreur.cle, erreur.message, erreur.dans('en')];
    }

    it('sur la page anglaise, la règle, sa description et le contenu supprimé se lisent en anglais ; les textes écrits restent tels quels', async () => {
      const sortieId = await sortiePartagee();
      await commenter(MEMBRE, sortieId, 'Commentaire de test à modérer.', options());
      const commentaireId = (await sortie(sortieId))?.commentaires[0]?.id ?? '';
      await signaler(AUTRICE, { type: 'commentaire', id: commentaireId, sortieId }, 'harcelement', '', options());
      const signalementId = (await stockage.lire((d) => d.signalements.envoyesPar('autrice')))[0]?.id ?? '';
      await traiterSignalement(EQUIPE, signalementId, 'masquer', MOTIFS, options());
      const [francais] = await decisionsPourAuteur('membre', 'fr', options());
      const [anglais] = await decisionsPourAuteur('membre', 'en', options());
      expect(francais).toMatchObject({
        regle: 'Ni spam ni publicité',
        regleDescription: 'Pas de messages répétés, de liens commerciaux ni de promotion non sollicitée.',
      });
      // Seuls la règle, sa description et la mention du commentaire changent de langue.
      expect(anglais).toEqual({
        ...francais,
        regle: 'No spam or advertising',
        regleDescription: 'No repeated messages, commercial links or unsolicited promotion.',
        contenu: { ...francais?.contenu, titre: `Comment on “${SORTIE.titre}”` },
      });
      expect(anglais?.explication).toBe(MOTIFS.explication);
      expect(anglais?.contenu.extrait).toBe('Commentaire de test à modérer.');

      // La sortie supprimée emporte le commentaire : la décision le dit dans la langue de la page.
      await masquerSortie(sortieId);
      const [dAutrice] = await decisionsPourAuteur('autrice', 'en', options());
      expect(dAutrice?.contenu.titre).toBe(SORTIE.titre);
      await supprimerSortie('autrice', sortieId, options());
      const titres = async (usagerId: string) => [
        (await decisionsPourAuteur(usagerId, 'fr', options()))[0]?.contenu.titre,
        (await decisionsPourAuteur(usagerId, 'en', options()))[0]?.contenu.titre,
      ];
      expect(await titres('membre')).toEqual([
        'Commentaire supprimé depuis la décision',
        'Comment deleted since the decision',
      ]);
      expect(await titres('autrice')).toEqual([
        'Sortie supprimée depuis la décision',
        'Run deleted since the decision',
      ]);
    });

    it('les signalements envoyés se lisent dans la langue de la page : contenu, raison et suite', async () => {
      const masquee = await sortiePartagee();
      const classee = await sortiePartagee();
      await commenter(AUTRICE, masquee, 'Commentaire de test signalé.', options());
      const commentaireId = (await sortie(masquee))?.commentaires[0]?.id ?? '';
      await signaler(
        MEMBRE,
        { type: 'commentaire', id: commentaireId, sortieId: masquee },
        'donnees',
        'Précision de test.',
        options(),
      );
      const aClasser = await signalerSortie(MEMBRE, classee);
      await masquerSortie(masquee);
      await traiterSignalement(EQUIPE, aClasser, 'classer', {}, options());
      const lus = async (langue: 'fr' | 'en') =>
        (await signalementsDe('membre', langue, options())).map((g) => [g.type, g.motif, g.statut]).sort();
      expect(await lus('en')).toEqual([
        ['A comment', 'Personal information published', 'Under review'],
        ['A run', 'Spam or advertising', 'Content removed by the team'],
        ['A run', 'Spam or advertising', 'Reviewed: no removal'],
      ]);
      expect(await lus('fr')).toEqual([
        ['Un commentaire', 'Renseignements personnels publiés', 'En cours d’examen'],
        ['Une sortie', 'Spam ou publicité', 'Contenu retiré par l’équipe'],
        ['Une sortie', 'Spam ou publicité', 'Examiné : aucun retrait'],
      ]);
      // Mêmes identifiants et mêmes dates : seule la langue des textes change.
      const cles = async (langue: 'fr' | 'en') =>
        (await signalementsDe('membre', langue, options())).map((g) => [g.id, g.creeLe, g.fermeLe]);
      expect(await cles('en')).toEqual(await cles('fr'));
    });

    it('chaque refus d’une contestation garde sa clé : la page l’affiche dans sa langue', async () => {
      const sortieId = await sortiePartagee();
      const { decisionId } = await masquerSortie(sortieId);
      expect(await refus(contesterDecision('membre', decisionId, CONTESTATION, options()))).toEqual([
        'moderation.errors.notFound',
        'Cette décision est introuvable.',
        'This decision cannot be found.',
      ]);
      const apres = new Date(Date.parse(finDelaiContestation(MAINTENANT.toISOString())) + 1);
      expect(await refus(contesterDecision('autrice', decisionId, CONTESTATION, options(apres)))).toEqual([
        'moderation.errors.deadlinePassed',
        'Le délai pour contester cette décision est passé.',
        'The time limit to appeal this decision has passed.',
      ]);
      await contesterDecision('autrice', decisionId, CONTESTATION, options());
      expect(await refus(contesterDecision('autrice', decisionId, CONTESTATION, options()))).toEqual([
        'moderation.errors.alreadyAppealed',
        'Vous avez déjà contesté cette décision.',
        'You have already appealed this decision.',
      ]);

      // Décision levée sans contestation : le contenu est rétabli depuis un signalement resté ouvert.
      const retablie = await sortiePartagee();
      const { decisionId: levee } = await masquerSortie(retablie);
      await stockage.transaction((d) =>
        d.signalements.insererSiNouveau({
          id: 'g-reste-ouvert',
          signaleParId: 'temoin',
          cibleType: 'sortie',
          cibleId: retablie,
          sortieId: retablie,
          motif: 'spam',
          precision: '',
          creeLe: MAINTENANT.toISOString(),
          statut: 'ouvert',
          cibleSupprimee: false,
          fermeLe: null,
        }),
      );
      await traiterSignalement(EQUIPE, 'g-reste-ouvert', 'retablir', {}, options());
      expect(await refus(contesterDecision('autrice', levee, CONTESTATION, options()))).toEqual([
        'moderation.errors.alreadyLifted',
        typographier('Cette décision est déjà levée : le contenu est rétabli.'),
        'This decision has already been lifted: the content is restored.',
      ]);

      const supprimee = await sortiePartagee();
      const { decisionId: sansContenu } = await masquerSortie(supprimee);
      await supprimerSortie('autrice', supprimee, options());
      expect(await refus(contesterDecision('autrice', sansContenu, CONTESTATION, options()))).toEqual([
        'moderation.errors.contentGone',
        typographier('Ce contenu n’existe plus : il n’y a rien à rétablir.'),
        'This content no longer exists: there is nothing to restore.',
      ]);
    });

    it('l’équipe voit la langue des courriels de l’auteur visé, pas celle de la personne qui a signalé ; tout le reste est en français', async () => {
      await insererUsagers(stockage, { ...usagerDeTest('anglophone'), langue: 'en' });
      const ANGLOPHONE: Vue = { usagerId: 'anglophone', estAdmin: false };
      const anglaise = await sortiePartagee('anglophone');
      const francaise = await sortiePartagee();
      await commenter(ANGLOPHONE, francaise, 'Test comment to moderate.', options());
      const commentaireId = (await sortie(francaise))?.commentaires[0]?.id ?? '';
      const surSortie = await signalerSortie(MEMBRE, anglaise);
      await signalerSortie(ANGLOPHONE, francaise);
      await signaler(
        MEMBRE,
        { type: 'commentaire', id: commentaireId, sortieId: francaise },
        'inapproprie',
        '',
        options(),
      );
      const lus = async () =>
        (await signalementsPourEquipe(EQUIPE, options()))
          .map((g) => [g.cible.type, g.cible.titre, g.cible.auteur, g.cible.langueAuteur, g.motif])
          .sort();
      expect(await lus()).toEqual([
        [
          'commentaire',
          typographier(`Commentaire sur « ${SORTIE.titre} »`),
          'test-anglophone',
          'en',
          'Contenu inapproprié ou offensant',
        ],
        ['sortie', SORTIE.titre, 'test-anglophone', 'en', 'Spam ou publicité'],
        ['sortie', SORTIE.titre, 'test-autrice', 'fr', 'Spam ou publicité'],
      ]);

      // La même langue accompagne la contestation, décrite en français pour l'équipe : contenu visé et règle.
      const envoyes = await stockage.lire((d) => d.signalements.envoyesPar('membre'));
      const surCommentaire = envoyes.find((g) => g.cibleType === 'commentaire')?.id ?? '';
      await traiterSignalement(EQUIPE, surSortie, 'masquer', MOTIFS, options());
      await traiterSignalement(EQUIPE, surCommentaire, 'masquer', MOTIFS, options());
      const texte = 'Test text: this link leads to the club page.';
      for (const prise of await stockage.lire((d) => d.decisions.deAuteur('anglophone'))) {
        await contesterDecision('anglophone', prise.id, texte, options());
      }
      const vues = (await contestationsPourEquipe(EQUIPE, options())).map((x) => [
        x.contenu.titre,
        x.auteur,
        x.langueAuteur,
        x.regle,
        x.contestationTexte,
      ]);
      expect(vues.sort()).toEqual([
        [typographier(`Commentaire sur « ${SORTIE.titre} »`), 'test-anglophone', 'en', 'Ni spam ni publicité', texte],
        [SORTIE.titre, 'test-anglophone', 'en', 'Ni spam ni publicité', texte],
      ]);

      // Un contenu supprimé n'a plus d'auteur à qui écrire : aucune langue particulière n'est annoncée.
      await supprimerSortie('anglophone', anglaise, options());
      await supprimerCompte('anglophone', options());
      expect((await signalementsPourEquipe(EQUIPE, options())).map((g) => g.cible.langueAuteur)).not.toContain('en');
    });
  });

  describe('personne qui a signalé, export et suppression', () => {
    it('la personne qui a signalé voit l’état de son signalement, sans l’explication adressée à l’auteur', async () => {
      const masquee = await sortiePartagee();
      const classee = await sortiePartagee();
      const supprimee = await sortiePartagee();
      await signalerSortie(MEMBRE, supprimee);
      const aClasser = await signalerSortie(MEMBRE, classee);
      expect((await signalementsDe('membre', 'fr', options())).map((g) => g.statut)).toEqual([
        'En cours d’examen',
        'En cours d’examen',
      ]);
      await masquerSortie(masquee);
      await traiterSignalement(EQUIPE, aClasser, 'classer', {}, options());
      await supprimerSortie('autrice', supprimee, options());

      const vue = await signalementsDe('membre', 'fr', options());
      expect(vue.map((g) => [g.type, g.motif, g.statut]).sort()).toEqual([
        ['Une sortie', 'Spam ou publicité', 'Contenu retiré par l’équipe'],
        ['Une sortie', 'Spam ou publicité', 'Contenu supprimé depuis le signalement'],
        ['Une sortie', 'Spam ou publicité', 'Examiné : aucun retrait'],
      ]);
      expect(JSON.stringify(vue)).not.toContain(MOTIFS.explication);
      expect(JSON.stringify(vue)).not.toContain('autrice');
    });

    it('l’export de l’auteur contient l’exposé des motifs, sans la personne qui a signalé', async () => {
      const sortieId = await sortiePartagee();
      const { decisionId } = await masquerSortie(sortieId);
      await contesterDecision('autrice', decisionId, CONTESTATION, options());
      const exportAutrice = await exporterDonnees('autrice', options());
      expect(exportAutrice.decisionsDeModeration).toEqual([
        {
          contenu: 'sortie',
          regle: 'Ni spam ni publicité',
          explication: MOTIFS.explication,
          decideLe: MAINTENANT.toISOString(),
          etat: 'en-vigueur',
          leveeLe: null,
          contestation: 'ouverte',
          contestationTexte: CONTESTATION,
          contesteLe: MAINTENANT.toISOString(),
          reponse: '',
          reponduLe: null,
        },
      ]);
      expect(JSON.stringify(exportAutrice)).not.toContain('test-membre');
      const exportMembre = await exporterDonnees('membre', options());
      expect(exportMembre.signalementsEnvoyes).toEqual([
        expect.objectContaining({ statut: 'traite', fermeLe: MAINTENANT.toISOString() }),
      ]);
      expect(JSON.stringify(exportMembre)).not.toContain(MOTIFS.explication);
    });

    it('la décision reste lisible si la personne qui a signalé part, et disparaît avec le compte de l’auteur', async () => {
      const sortieId = await sortiePartagee();
      await masquerSortie(sortieId);
      await supprimerCompte('membre', options());
      expect(await decisionsPourAuteur('autrice', 'fr', options())).toHaveLength(1);
      await supprimerCompte('autrice', options());
      expect(await stockage.lire((d) => d.decisions.deAuteur('autrice'))).toEqual([]);
      expect(await contestationsPourEquipe(EQUIPE, options())).toEqual([]);
    });
  });
}
