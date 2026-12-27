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
import { bloquer, exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie } from '@/lib/serveur/journal';
import { contesterDecision, decisionsPourAuteur, repondreContestation, signalementsDe } from '@/lib/serveur/moderation';
import {
  creerChallenge,
  creerClub,
  creerEvenement,
  modifierClub,
  pageChallenge,
  pageClub,
  pageEvenement,
  partirDuClub,
  quitterChallenge,
  quitterClub,
  quitterEvenement,
  rejoindreChallenge,
  rejoindreClub,
  rejoindreEvenement,
  supprimerClubCree,
} from '@/lib/serveur/social';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import {
  actualiserPilotage,
  alertesDesAthletes,
  deciderAlerte,
  definirPreferenceRappel,
  posteDe,
} from '@/lib/serveur/pilotage';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { envoyerMessage, envoyerMessageEquipe, filPour, filPourEquipe } from '@/lib/serveur/suivi';
import { purgerDonneesExpirees } from '@/lib/serveur/taches';
import type { AffectationStockee } from '@/lib/serveur/modele';
import type { SortieValidee } from '@/lib/domain/sorties';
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
      { ...usagerDeTest('nouveau'), courrielVerifieLe: null },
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
      expect(await quitterClub('createur', clubId, options())).toBe('ouverte');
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
      expect(await quitterClub('membre', clubId, options())).toBe('ouverte');
      expect(await quitterClub('createur', clubId, options())).toBe('supprimee');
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

    it('la suppression du compte emporte un club masqué par l’équipe : il n’est transmis à personne', async () => {
      const clubId = await creerClub('createur', 'Club de test', '', options());
      await rejoindreClub('membre', clubId, options());
      await signaler(MEMBRE, { type: 'club', id: clubId, sortieId: null }, 'spam', '', options());
      const [signalement] = await signalementsPourEquipe(EQUIPE, options());
      await traiterSignalement(EQUIPE, signalement?.id ?? '', 'masquer', MOTIFS, options());
      await supprimerCompte('createur', { ...options(), journal: { info: () => undefined } });
      expect(await stockage.lire((d) => d.social.club(clubId))).toBeNull();
    });

    it('partir d’un club retire de ses challenges réservés, pas des autres', async () => {
      const clubId = await creerClub('createur', 'Club de test', '', options());
      await rejoindreClub('membre', clubId, options());
      const [duClub, ouvert] = [await challenge(clubId), await challenge('')];
      await rejoindreChallenge('membre', duClub, options());
      await rejoindreChallenge('membre', ouvert, options());
      await quitterClub('membre', clubId, options());
      expect(await participants(duClub)).toEqual(['createur']);
      expect(await participants(ouvert)).toEqual(['createur', 'membre']);
    });

    it('deux départs simultanés ne laissent jamais un club sans personne', async () => {
      for (let tour = 0; tour < 5; tour += 1) {
        const clubId = await creerClub('createur', 'Club de test', '', options());
        await rejoindreClub('membre', clubId, options());
        await Promise.all([quitterClub('createur', clubId, options()), quitterClub('membre', clubId, options())]);
        expect(await stockage.lire((d) => d.social.club(clubId))).toBeNull();
      }
    });

    it('un départ en cours l’emporte sur une inscription à l’un des challenges du club', async () => {
      const clubId = await creerClub('createur', 'Club de test', '', options());
      await rejoindreClub('membre', clubId, options());
      const duClub = await challenge(clubId);
      let inscription: Promise<unknown> = Promise.resolve();
      await stockage.transaction(async (d) => {
        // Un départ encore en cours quand la demande d'inscription arrive.
        await partirDuClub(d, clubId, 'membre');
        inscription = rejoindreChallenge('membre', duClub, options()).then(
          () => 'inscrite',
          (erreur: unknown) => (erreur instanceof ErreurMetier ? erreur.cle : erreur),
        );
        // Assez pour qu'elle aille au bout si rien ne la retient.
        await new Promise((suite) => setTimeout(suite, 300));
      });
      expect(await inscription).toBe('social.challengeMembersOnly');
      expect(await participants(duClub)).toEqual(['createur']);
    });
  });

  describe('blocages', () => {
    it('après un blocage, la personne déjà inscrite voit encore le contenu et peut partir ; une autre ne le voit pas', async () => {
      const clubId = await creerClub('createur', 'Club de test', '', options());
      const challengeId = await challenge('');
      const evenementId = await creerEvenement(
        'createur',
        { titre: 'Sortie ouverte', lieu: 'Parc du quartier', debutLe: '2026-12-28', description: '' },
        options(),
      );
      await rejoindreClub('membre', clubId, options());
      await rejoindreChallenge('membre', challengeId, options());
      await rejoindreEvenement('membre', evenementId, options());
      await bloquer('createur', 'membre', options());
      await bloquer('temoin', 'createur', options());

      expect(await pageClub('temoin', clubId, options())).toBeNull();
      expect(await pageChallenge('temoin', challengeId, options())).toBeNull();
      expect(await pageEvenement('temoin', evenementId, options())).toBeNull();
      expect(await pageClub('membre', clubId, options())).toMatchObject({ estMembre: true });
      expect(await pageChallenge('membre', challengeId, options())).toMatchObject({ participe: true });
      expect(await pageEvenement('membre', evenementId, options())).toMatchObject({ participe: true });

      expect(await quitterClub('membre', clubId, options())).toBe('fermee');
      expect(await quitterChallenge('membre', challengeId, options())).toBe('fermee');
      expect(await quitterEvenement('membre', evenementId, options())).toBe('fermee');
      expect(await pageClub('membre', clubId, options())).toBeNull();
      expect(await pageChallenge('membre', challengeId, options())).toBeNull();
      expect(await pageEvenement('membre', evenementId, options())).toBeNull();
      expect(await refus(rejoindreClub('membre', clubId, options()))).toBe('social.clubUnavailable');
    });
  });

  /** Challenge du créateur, réservé à ce club ; ouvert à tous si aucun n'est donné. */
  function challenge(clubId: string): Promise<string> {
    const saisie = { titre: 'Challenge test', description: '', debut: '2026-12-20', fin: '2026-12-31', clubId };
    return creerChallenge('createur', saisie, options());
  }

  async function participants(challengeId: string): Promise<string[]> {
    return (await stockage.lire((d) => d.social.participantsChallenge(challengeId))).map((p) => p.usagerId);
  }

  async function suivi(statut: AffectationStockee['statut'] = 'active'): Promise<void> {
    await stockage.transaction(async (d) => {
      await d.coachs.inserer({ usagerId: 'createur', accordeLe: MAINTENANT.toISOString(), accordeParId: 'equipe' });
      await d.affectations.inserer({
        id: 'aff-1',
        coachId: 'createur',
        athleteId: 'membre',
        statut,
        proposeeLe: MAINTENANT.toISOString(),
        proposeeParId: 'equipe',
        repondueLe: MAINTENANT.toISOString(),
        termineeLe: null,
      });
    });
  }

  /** Le couple suivi par ces essais, tel que l'administration le désigne. */
  const FIL = { athleteId: 'membre', coachId: 'createur' };

  const BILAN_LOURD = { fatigue: 5, sommeilMin: 300, qualiteSommeil: 1, note: 'Note privée de test.' };

  describe('accord « recuperation »', () => {
    it('sans accord, aucun bilan n’est gardé ; avec lui, le coach ne lit que le sommeil', async () => {
      expect(await refus(enregistrerBilanDuJour('membre', BILAN_LOURD, options()))).toBe('recovery.consentRequired');
      expect(await stockage.lire((d) => d.bilansRecuperation.deAthlete('membre'))).toEqual([]);
      await accorderConsentement('membre', 'recuperation', 'fr', options());
      await enregistrerBilanDuJour('membre', BILAN_LOURD, options());
      expect(await bilansPourCoach('membre', options())).toEqual([
        { date: '2026-12-23', fatigue: null, sommeilMin: 300, qualiteSommeil: null, note: null },
      ]);
    });

    it('le retrait efface les bilans, les alertes de récupération et les messages automatiques qui les citent', async () => {
      await suivi();
      await accorderConsentement('membre', 'recuperation', 'fr', options());
      for (const jour of [20, 21, 22, 23]) {
        await enregistrerBilanDuJour('membre', BILAN_LOURD, {
          stockage,
          maintenant: new Date(`2026-12-${jour}T15:00:00Z`),
        });
      }
      await actualiserPilotage({ stockage, maintenant: new Date('2026-12-23T16:00:00Z') });
      const alertes = await stockage.lire((d) => d.alertesSuivi.deAthlete('membre'));
      const recuperation = alertes.find((a) => a.code === 'fatigue-elevee');
      // Un coach suit la personne : l'alerte attend sa validation.
      expect(recuperation?.statut).toBe('a_valider_coach');
      await deciderAlerte('createur', recuperation?.id ?? '', 'validee', '', options());
      const [automatique] = await stockage.lire((d) => d.messagesCoach.duFil('membre', 'createur'));
      expect(automatique?.alerteCode).toBe('fatigue-elevee');
      await envoyerMessage('membre', 'createur', 'Message écrit à la main.', options());

      expect(await bilansPourCoach('membre', options())).toHaveLength(4);
      await retirerConsentement('membre', 'recuperation', options());
      expect(await stockage.lire((d) => d.bilansRecuperation.deAthlete('membre'))).toEqual([]);
      expect(
        (await stockage.lire((d) => d.alertesSuivi.deAthlete('membre'))).filter((a) => a.code === 'fatigue-elevee'),
      ).toEqual([]);
      expect((await stockage.lire((d) => d.messagesCoach.duFil('membre', 'createur'))).map((m) => m.texte)).toEqual([
        'Message écrit à la main.',
      ]);
      expect(await bilansPourCoach('membre', options())).toEqual([]);
    });

    it('un mot comme « douleur » dans les notes n’ouvre une alerte qu’avec l’accord ; le retrait l’efface', async () => {
      await suivi();
      await courir('2026-12-22', { notes: 'Douleur au mollet.' });
      await posteDe('membre', options());
      expect(await alertes()).toEqual([]);

      await accorderConsentement('membre', 'recuperation', 'fr', options());
      await posteDe('membre', options());
      expect(await alertes()).toEqual(['mots-cles a_valider_coach']);
      const [alerte] = await stockage.lire((d) => d.alertesSuivi.deAthlete('membre'));
      await deciderAlerte('createur', alerte?.id ?? '', 'validee', '', options());

      await retirerConsentement('membre', 'recuperation', options());
      expect(await alertes()).toEqual([]);
      expect(await stockage.lire((d) => d.messagesCoach.duFil('membre', 'createur'))).toEqual([]);
    });

    it('un accord donné sur un texte plus ancien ne suffit plus pour un nouveau bilan ; les anciens se lisent encore', async () => {
      await stockage.transaction(async (d) => {
        await d.consentements.inserer({
          id: 'accord-ancien',
          usagerId: 'membre',
          type: 'recuperation',
          version: '2026-01-01',
          langue: 'fr',
          accordeLe: '2026-01-02T10:00:00.000Z',
          retireLe: null,
        });
        await d.bilansRecuperation.enregistrer({
          athleteId: 'membre',
          dateBilan: '2026-12-01',
          ...BILAN_LOURD,
          saisiLe: '2026-12-01T12:00:00.000Z',
        });
      });
      expect(await refus(enregistrerBilanDuJour('membre', BILAN_LOURD, options()))).toBe('recovery.consentRequired');
      expect((await bilansDe('membre', options())).map((b) => b.date)).toEqual(['2026-12-01']);
    });

    it('un accord donné sur un texte plus ancien ne montre plus les alertes de santé au coach, qui ne les décide plus', async () => {
      await suivi();
      await stockage.transaction(async (d) => {
        await d.consentements.inserer({
          id: 'accord-ancien',
          usagerId: 'membre',
          type: 'recuperation',
          version: '2020-01-01',
          langue: 'fr',
          accordeLe: MAINTENANT.toISOString(),
          retireLe: null,
        });
        for (const code of ['fatigue-elevee', 'charge-hausse'] as const) {
          await d.alertesSuivi.inserer({
            id: `alerte-${code}`,
            athleteId: 'membre',
            code,
            statut: 'a_valider_coach',
            fenetreFin: '2026-12-23',
            detail: `Alerte ${code}.`,
            detecteeLe: MAINTENANT.toISOString(),
            decideeLe: null,
            motifDecision: null,
          });
        }
      });
      const lues = async () =>
        [...(await alertesDesAthletes('createur', options())).values()].flat().map((alerte) => alerte.code);
      expect(await lues()).toEqual(['charge-hausse']);
      expect(await refus(deciderAlerte('createur', 'alerte-fatigue-elevee', 'validee', '', options()))).toBe(
        'coaching.alert.notFound',
      );
      expect(await stockage.lire((d) => d.messagesCoach.duFil('membre', 'createur'))).toEqual([]);
      // La personne lit toujours son alerte ; un nouvel accord la rend de nouveau au coach.
      expect((await posteDe('membre', options())).alertes.map((alerte) => alerte.code)).toContain('fatigue-elevee');
      await accorderConsentement('membre', 'recuperation', 'fr', options());
      expect((await lues()).sort()).toEqual(['charge-hausse', 'fatigue-elevee']);
      await deciderAlerte('createur', 'alerte-fatigue-elevee', 'validee', '', options());
    });

    it('sans coach, une alerte urgente reste détectée : personne ne pourrait la valider', async () => {
      await accorderConsentement('membre', 'recuperation', 'fr', options());
      for (const jour of [21, 22, 23]) {
        await enregistrerBilanDuJour('membre', BILAN_LOURD, {
          stockage,
          maintenant: new Date(`2026-12-${jour}T15:00:00Z`),
        });
      }
      await stockage.transaction((d) =>
        d.preferencesRappels.enregistrer({
          usagerId: 'membre',
          actif: true,
          delaiJours: 3,
          misAJourLe: MAINTENANT.toISOString(),
        }),
      );
      await actualiserPilotage({ stockage, maintenant: new Date('2026-12-23T16:00:00Z') });
      const alertes = await stockage.lire((d) => d.alertesSuivi.deAthlete('membre'));
      expect(alertes.length).toBeGreaterThan(0);
      expect(alertes.every((a) => a.statut === 'detectee')).toBe(true);
    });
  });

  describe('alertes du poste de pilotage', () => {
    it('une alerte de la veille, décidée aujourd’hui, ne se rouvre que demain, si la condition dure', async () => {
      const instant = (jour: number, heure = 15) => ({
        stockage,
        maintenant: new Date(`2026-12-${jour}T${heure}:00:00Z`),
      });
      await suivi();
      await courir('2026-12-21', { rpe: 9 });
      await courir('2026-12-22', { rpe: 9 });
      await posteDe('membre', instant(22));
      const [ouverte] = await stockage.lire((d) => d.alertesSuivi.deAthlete('membre'));
      await deciderAlerte('createur', ouverte?.id ?? '', 'ignoree', 'Hors sujet', instant(23));
      await posteDe('membre', instant(23, 16));
      expect(await alertes()).toEqual(['rpe-eleve ignoree']);
      await posteDe('membre', instant(24));
      expect(await alertes()).toEqual(['rpe-eleve a_valider_coach', 'rpe-eleve ignoree']);
    });

    it('le suivi terminé, une alerte n’attend plus un coach', async () => {
      await suivi();
      await courir('2026-12-21', { rpe: 9 });
      await courir('2026-12-22', { rpe: 9 });
      await posteDe('membre', options());
      expect(await alertes()).toEqual(['rpe-eleve a_valider_coach']);
      await stockage.transaction((d) =>
        d.affectations.modifier('aff-1', { statut: 'terminee', termineeLe: MAINTENANT.toISOString() }),
      );
      await posteDe('membre', options());
      expect(await alertes()).toEqual(['rpe-eleve detectee']);
    });
  });

  function courir(date: string, champs: Partial<SortieValidee>): Promise<string> {
    const sortie: SortieValidee = {
      date,
      type: 'facile',
      titre: `Sortie du ${date}`,
      distanceM: 8000,
      dureeS: 2700,
      deniveleM: null,
      notes: '',
      ressenti: '',
      rpe: null,
      ...champs,
    };
    return creerSortie('membre', sortie, 'saisie', options());
  }

  const alertes = async () =>
    (await stockage.lire((d) => d.alertesSuivi.deAthlete('membre'))).map((a) => `${a.code} ${a.statut}`).sort();

  describe('tâche planifiée du poste de pilotage', () => {
    it('ne relit que les comptes suivis ou avec un rappel, au plus une fois par heure', async () => {
      await suivi();
      const tour = (heure: string) => actualiserPilotage({ stockage, maintenant: new Date(`2026-12-23T${heure}Z`) });
      expect(await tour('16:00:00')).toBe(1);
      expect(await tour('16:30:00')).toBe(0);
      expect(await tour('17:00:01')).toBe(1);
      // Les comptes sans suivi ni rappel n'ont aucune synthèse écrite par la tâche.
      expect(await stockage.lire((d) => d.synthesesHebdo.deUsager('temoin'))).toEqual([]);
    });

    it('un compte en échec n’empêche pas les suivants ; l’échec reste signalé', async () => {
      await suivi();
      await definirPreferenceRappel('temoin', true, 3, options());
      let ecritures = 0;
      const enPanne: Stockage = {
        type: stockage.type,
        lire: stockage.lire.bind(stockage),
        transaction: (action) => {
          ecritures += 1;
          return ecritures === 1 ? Promise.reject(new Error('Panne de test.')) : stockage.transaction(action);
        },
        fermer: async () => {},
      };
      await expect(actualiserPilotage({ stockage: enPanne, maintenant: MAINTENANT })).rejects.toThrow('Panne de test.');
      const syntheses = await stockage.lire(async (d) => [
        ...(await d.synthesesHebdo.deUsager('membre')),
        ...(await d.synthesesHebdo.deUsager('temoin')),
      ]);
      expect(syntheses).toHaveLength(1);
    });
  });

  describe('fils lus ou écrits par l’équipe', () => {
    it('sont inscrits au journal, sans texte ; le couple lui-même ne l’est pas', async () => {
      await suivi();
      await envoyerMessage('membre', 'createur', 'Bonjour coach.', options());
      expect((await filPour('membre', 'createur', options()))?.messages[0]?.auteur).toBe('athlete');
      expect(await stockage.lire((d) => d.audit.recents(10))).toEqual([]);

      const fil = await filPourEquipe('equipe', 'membre', 'createur', true, options());
      // Le fil dit entre qui et qui : personne n'écrit à l'aveugle.
      const pseudos = { athlete: 'test-membre', coach: 'test-createur' };
      expect(fil?.pseudos).toEqual(pseudos);
      expect((await filPour('createur', 'membre', options()))?.pseudos).toEqual(pseudos);
      expect(fil?.messages.map((m) => m.auteur)).toEqual(['athlete']);
      await envoyerMessageEquipe('equipe', FIL, true, 'Message de l’équipe.', options());
      const journal = await stockage.lire((d) => d.audit.recents(10));
      expect(journal.map((e) => [e.action, e.cibleType, e.cibleId, e.acteurId])).toEqual([
        ['fil.ecrire', 'fil', 'aff-1', 'equipe'],
        ['fil.lire', 'fil', 'aff-1', 'equipe'],
      ]);
      expect((await filPour('membre', 'createur', options()))?.messages.map((m) => m.auteur)).toEqual([
        'athlete',
        'equipe',
      ]);
    });

    it('un membre de l’équipe qui est coach suit la règle des coachs : son rôle n’ouvre pas un suivi refusé', async () => {
      await suivi('proposee');
      expect(await filPour('createur', 'membre', options())).toBeNull();
      expect(await refus(envoyerMessage('createur', 'membre', 'Message de test.', options()))).toBe(
        'coaching.thread.closed',
      );
      expect(await filPourEquipe('createur', 'membre', 'createur', true, options())).toBeNull();
      expect(await refus(envoyerMessageEquipe('equipe', FIL, true, 'Message de test.', options()))).toBe(
        'coaching.thread.closed',
      );
    });

    it('ouvert depuis l’administration, un fil s’inscrit au journal, même pour le coach de ce fil', async () => {
      await suivi();
      await filPourEquipe('createur', 'membre', 'createur', true, options());
      expect((await stockage.lire((d) => d.audit.recents(10))).map((e) => [e.action, e.acteurId])).toEqual([
        ['fil.lire', 'createur'],
      ]);
    });
  });

  describe('durées de conservation', () => {
    it('synthèses et rappels après 90 jours, alertes après un an, événements de paiement après 90 jours', async () => {
      const ilYa = (jours: number, ms = 0) => new Date(MAINTENANT.getTime() - jours * 86_400_000 + ms).toISOString();
      await stockage.transaction(async (d) => {
        await d.synthesesHebdo.enregistrer({
          usagerId: 'membre',
          fin: '2026-09-01',
          seancesRpe: 0,
          charge: 0,
          suffisant: false,
          calculeLe: ilYa(90, -1),
        });
        await d.synthesesHebdo.enregistrer({
          usagerId: 'membre',
          fin: '2026-09-02',
          seancesRpe: 0,
          charge: 0,
          suffisant: false,
          calculeLe: ilYa(90),
        });
        await d.rappelsEnvoyes.inserer({ id: 'r-vieux', usagerId: 'membre', creeLe: ilYa(91), luLe: null, motif: 'x' });
        await d.rappelsEnvoyes.inserer({
          id: 'r-recent',
          usagerId: 'membre',
          creeLe: ilYa(89),
          luLe: null,
          motif: 'x',
        });
        await d.alertesSuivi.inserer({
          id: 'a-vieille',
          athleteId: 'membre',
          code: 'silence',
          statut: 'ignoree',
          fenetreFin: '2025-12-01',
          detail: 'x',
          detecteeLe: ilYa(366),
          decideeLe: ilYa(366),
          motifDecision: 'Hors sujet',
        });
        await d.alertesSuivi.inserer({
          id: 'a-recente',
          athleteId: 'membre',
          code: 'silence',
          statut: 'ignoree',
          fenetreFin: '2026-12-01',
          detail: 'x',
          detecteeLe: ilYa(364),
          decideeLe: ilYa(364),
          motifDecision: 'Hors sujet',
        });
        await d.evenementsPaiement.noter({ id: 'evt-vieux', typeEvenement: 'x', recuLe: ilYa(91) });
        await d.evenementsPaiement.noter({ id: 'evt-recent', typeEvenement: 'x', recuLe: ilYa(1) });
      });
      expect(await purgerDonneesExpirees({ stockage, maintenant: MAINTENANT })).toMatchObject({
        syntheses: 1,
        rappels: 1,
        alertes: 1,
        paiements: 1,
      });
      expect((await stockage.lire((d) => d.synthesesHebdo.deUsager('membre'))).map((x) => x.fin)).toEqual([
        '2026-09-02',
      ]);
      expect((await stockage.lire((d) => d.rappelsEnvoyes.deUsager('membre'))).map((x) => x.id)).toEqual(['r-recent']);
      expect((await stockage.lire((d) => d.alertesSuivi.deAthlete('membre'))).map((x) => x.id)).toEqual(['a-recente']);
    });
  });

  describe('créations et adhésions', () => {
    it('une adresse non confirmée ne crée ni club, ni challenge, ni événement', async () => {
      expect(await refus(creerClub('nouveau', 'Club neuf', '', options()))).toBe('social.emailUnconfirmed');
      expect(
        await refus(
          creerChallenge(
            'nouveau',
            { titre: 'Défi neuf', description: '', debut: '2026-12-24', fin: '2026-12-31', clubId: '' },
            options(),
          ),
        ),
      ).toBe('social.emailUnconfirmed');
      expect(
        await refus(
          creerEvenement(
            'nouveau',
            { titre: 'Sortie neuve', lieu: 'Parc du quartier', debutLe: '2026-12-28', description: '' },
            options(),
          ),
        ),
      ).toBe('social.emailUnconfirmed');
      expect(await stockage.lire((d) => d.social.clubs())).toEqual([]);
    });

    it('le nom du site est refusé, même déguisé ; un lieu peut le contenir', async () => {
      for (const nom of ['Club BENEX', 'B.E.N.E.X Montréal', 'Les Rünax', 'runax-team']) {
        expect(await refus(creerClub('createur', nom, '', options()))).toBe('social.nameReserved');
      }
      expect(
        await refus(
          creerChallenge(
            'createur',
            { titre: 'Défi Benex', description: '', debut: '2026-12-24', fin: '2026-12-31', clubId: '' },
            options(),
          ),
        ),
      ).toBe('social.nameReserved');
      expect(await refus(creerClub('createur', 'ab', '', options()))).toBe('social.nameLength');
    });

    it('quitter ce qu’on n’a pas rejoint est refusé, avec un message', async () => {
      const challengeId = await creerChallenge(
        'createur',
        { titre: 'Défi ouvert', description: '', debut: '2026-12-24', fin: '2026-12-31', clubId: '' },
        options(),
      );
      const evenementId = await creerEvenement(
        'createur',
        { titre: 'Sortie ouverte', lieu: 'Parc du quartier', debutLe: '2026-12-28', description: '' },
        options(),
      );
      expect(await refus(quitterChallenge('membre', challengeId, options()))).toBe('social.challengeNotIn');
      expect(await refus(quitterEvenement('membre', evenementId, options()))).toBe('social.eventNotIn');
    });
    it('l’export donne les clubs, challenges et événements de la personne, sans les autres membres', async () => {
      const clubId = await creerClub('createur', 'Club partagé', 'Texte du créateur.', options());
      await rejoindreClub('membre', clubId, options());
      await creerEvenement(
        'membre',
        { titre: 'Sortie du membre', lieu: 'Parc du quartier', debutLe: '2026-12-28', description: 'Mon texte.' },
        options(),
      );
      const exporte = (await exporterDonnees('membre', options())) as {
        communaute: { clubs: Record<string, unknown>[]; evenements: Record<string, unknown>[] };
        bilansRecuperation: unknown[];
      };
      expect(exporte.communaute.clubs).toEqual([
        { nom: 'Club partagé', role: 'membre', rejointLe: expect.any(String), createur: false },
      ]);
      expect(exporte.communaute.evenements).toEqual([
        expect.objectContaining({ titre: 'Sortie du membre', createur: true, description: 'Mon texte.' }),
      ]);
      expect(JSON.stringify(exporte)).not.toContain('createur@');
      expect(exporte.bilansRecuperation).toEqual([]);
    });
    it('seul le créateur modifie ou supprime un club ; les signalements du club supprimé le disent', async () => {
      const clubId = await creerClub('createur', 'Club à modifier', '', options());
      await rejoindreClub('membre', clubId, options());
      expect(await refus(modifierClub('membre', clubId, { nom: 'Club pris', description: '' }, options()))).toBe(
        'social.notCreator',
      );
      expect(await refus(supprimerClubCree('membre', clubId, options()))).toBe('social.notCreator');
      await modifierClub('createur', clubId, { nom: 'Club modifié', description: 'Nouveau texte.' }, options());
      expect((await stockage.lire((d) => d.social.club(clubId)))?.nom).toBe('Club modifié');
      await signaler(TEMOIN, { type: 'club', id: clubId, sortieId: null }, 'spam', '', options());
      await supprimerClubCree('createur', clubId, options());
      expect(await stockage.lire((d) => d.social.club(clubId))).toBeNull();
      const [signalement] = await stockage.lire((d) => d.signalements.tous());
      expect(signalement?.cibleSupprimee).toBe(true);
    });
  });
}
