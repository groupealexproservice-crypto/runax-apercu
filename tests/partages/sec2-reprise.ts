/**
 * Contre-lecture de SEC-P0-B, sur les deux stockages : ce que la fermeture par défaut garde de la copie, et ce qu'une
 * personne peut encore lire d'une autre.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lireActiviteRecue } from '@/lib/domain/connecteurs';
import { ACCORD_INTERET } from '@/lib/domain/stages';
import { avisRecents, envoyerAvis } from '@/lib/serveur/avis-incident';
import {
  accorderRoleCoach,
  espaceCoachPour,
  proposerAffectation,
  repondreAProposition,
  terminerAffectationParEquipe,
} from '@/lib/serveur/coaching';
import { connecterCompte } from '@/lib/serveur/connexions';
import type { Donnees } from '@/lib/serveur/modele';
import {
  fermerOrganisation,
  mesOrganisations,
  organisationsPourEquipe,
  pageOrganisation,
} from '@/lib/serveur/organisations';
import { approuverPartenariat, lireCode, partenairesDuChallenge } from '@/lib/serveur/partenaires';
import { definirSelectionLab, selectionPourCoach } from '@/lib/serveur/performance-lab';
import { plansPourCoach } from '@/lib/serveur/plans-enregistres';
import { recevoirEvenement, relancerReception, traiterReceptionsDues } from '@/lib/serveur/receptions';
import { fermerAcces } from '@/lib/serveur/sauvegarde/fermeture';
import {
  catalogueStages,
  demandesDuStage,
  mesDemandes,
  noterContact,
  retirerInteret,
  rouvrirStage,
  signalerInteret,
  stagePourEquipe,
  stagesPourEquipe,
} from '@/lib/serveur/stages';
import { correspondantsDe, filPour } from '@/lib/serveur/suivi';
import { donneesCompletes, LECTURES_DU_COACH, lecturesDAutrui, vide } from './sec2-lectures-tiers';
import type { StockageDeTest } from './stockages';

/** Une copie restaurée, et son contenu tel qu'il est gardé, sans aucune règle de lecture. */
export interface CopieDeTest extends StockageDeTest {
  brut(): Promise<Donnees>;
}
export type FabriqueCopie = (donnees: Donnees) => Promise<CopieDeTest>;

const LE = new Date('2026-12-28T15:00:00.000Z');

export const nombres = (donnees: Donnees): Record<string, number> =>
  Object.fromEntries(
    Object.entries(donnees).flatMap(([nom, liste]) => (Array.isArray(liste) ? [[nom, liste.length]] : [])),
  );

/** Lignes en moins, par collection. */
export function perdues(avant: Donnees, apres: Donnees): Record<string, number> {
  const reste = nombres(apres);
  return Object.fromEntries(
    Object.entries(nombres(avant)).flatMap(([nom, n]) =>
      n === (reste[nom] ?? 0) ? [] : [[nom, n - (reste[nom] ?? 0)]],
    ),
  );
}

export function suiteContreLectureReprise(copier: FabriqueCopie): void {
  describe('SEC-P0-B, contre-lecture : la copie fermée', () => {
    let copie: CopieDeTest | null = null;
    afterEach(async () => {
      vi.unstubAllEnvs();
      await copie?.fermer();
      copie = null;
    });

    it('lire la copie n’écrit rien ; la fermer ne retire que des accès, et une seconde fois ne change rien', async () => {
      const donnees = donneesCompletes();
      const [club] = donnees.clubs ?? [];
      const [challenge] = (donnees.challenges ?? []).filter((c) => c.clubId === club?.id);
      const membres = (donnees.clubMembres ?? []).map((m) => m.usagerId);
      const parti = donnees.usagers.find((u) => !membres.includes(u.id));
      const [bilan] = donnees.bilansRecuperation ?? [];
      if (!challenge || !parti || !bilan) throw new Error('Le jeu fictif n’a plus de quoi vérifier la conservation.');
      // Écrits par une ancienne version : une inscription gardée après le départ du club, un bilan sans accord ouvert.
      const horsClub = { challengeId: challenge.id, usagerId: parti.id, rejointLe: '2026-01-08T10:00:00.000Z' };
      donnees.challengeParticipants?.push(horsClub);
      donnees.bilansRecuperation?.push({ ...bilan, athleteId: parti.id, affectationId: null, consentementId: null });

      copie = await copier(donnees);
      const avant = await copie.brut();
      await copie.stockage.lire((d) => d.usagers.compter());
      expect(await copie.brut()).toEqual(avant);

      await fermerAcces(copie.stockage, { maintenant: LE });
      const apres = await copie.brut();
      // Des accès, pas des données : sessions, liens envoyés, rôles de coach, invitations et accès de partenaires.
      const { sessions, jetons, coachs, clubInvitations, marqueAcces } = nombres(avant);
      expect(perdues(avant, apres)).toEqual({ sessions, jetons, coachs, clubInvitations, marqueAcces });
      // Une demande de stage est une déclaration de la personne : suspendue, elle garde tout le reste.
      const suspendues = (avant.stageInterets ?? []).map((demande) => ({
        ...demande,
        suspendueLe: demande.suspendueLe ?? LE.toISOString(),
      }));
      expect(suspendues.length).toBeGreaterThan(0);
      expect(apres.stageInterets).toEqual(suspendues);
      // Un commentaire aussi : suspendu, il garde son texte et son masquage. Les bravos restent comme ils sont.
      const commentaires = (d: Donnees) => d.sorties.flatMap((s) => s.commentaires);
      expect(commentaires(avant).filter((c) => c.suspenduLe === null).length).toBeGreaterThan(0);
      expect(commentaires(apres)).toEqual(
        commentaires(avant).map((c) => ({ ...c, suspenduLe: c.suspenduLe ?? LE.toISOString() })),
      );
      expect(apres.sorties.map((s) => s.bravos)).toEqual(avant.sorties.map((s) => s.bravos));
      expect(apres.challengeParticipants).toContainEqual(horsClub);

      await fermerAcces(copie.stockage, { maintenant: LE });
      expect(await copie.brut()).toEqual(apres);
    }, 60_000);

    it('la copie fermée, personne ne lit plus rien d’une autre personne, sauf le fil d’un suivi que les deux ont eu', async () => {
      const donnees = donneesCompletes();
      copie = await copier(donnees);
      const avant = await lecturesDAutrui(copie.stockage, LE);
      expect([...avant].filter(([, reponses]) => reponses.length === 0)).toEqual([]);

      await fermerAcces(copie.stockage, { maintenant: LE });
      const reste = [...(await lecturesDAutrui(copie.stockage, LE))].filter(([, reponses]) => reponses.length > 0);
      const acceptes = (donnees.affectations ?? []).filter((a) => a.repondueLe !== null && a.statut !== 'refusee');
      const deux = acceptes.flatMap((a) => [`${a.coachId} › ${a.athleteId}`, `${a.athleteId} › ${a.coachId}`]);
      const seuls = new Set(acceptes.flatMap((a) => [`${a.coachId} › tous`, `${a.athleteId} › tous`]));
      expect(Object.fromEntries(reste.map(([nom, reponses]) => [nom, reponses.sort()]))).toEqual({
        fil: deux.sort(),
        correspondants: [...seuls].sort(),
      });
    }, 120_000);

    it('un avis d’incident en cours d’envoi s’arrête : la commande le compte, et l’équipe lit que des messages manquent', async () => {
      const donnees = donneesCompletes();
      const [avis] = (donnees.avisIncidents ?? []).filter((a) => a.statut === 'envoye');
      const messages = (donnees.courriels ?? []).filter((c) => c.avisId === avis?.id).map((c) => c.statut);
      expect(messages.sort()).toEqual(['en-attente', 'envoye']);
      const equipe = { usagerId: donnees.usagers[0]!.id, estAdmin: true };
      copie = await copier(donnees);
      const options = { stockage: copie.stockage, maintenant: LE };
      const lu = async () => {
        const resume = (await avisRecents(equipe, options)).find((a) => a.id === avis!.id);
        return { nombre: resume?.nombre, nonRecus: resume?.nonRecus };
      };
      expect(await lu()).toEqual({ nombre: 2, nonRecus: 0 });
      expect(await fermerAcces(copie.stockage, { ...options, essai: true })).toMatchObject({ avisIncident: 1 });
      expect(await fermerAcces(copie.stockage, options)).toMatchObject({ avisIncident: 1 });
      expect(await lu()).toEqual({ nombre: 2, nonRecus: 1 });
      expect(await fermerAcces(copie.stockage, options)).toMatchObject({ courrielsEnAttente: 0, avisIncident: 0 });
      expect(await lu()).toEqual({ nombre: 2, nonRecus: 1 });
      await expect(envoyerAvis(equipe, avis!.id, 'ENVOYER', options)).rejects.toThrow('déjà envoyé');
    }, 60_000);

    it('organisation quittée depuis la sauvegarde : elle se ferme, chaque appartenance attend une nouvelle invitation, rien n’est effacé', async () => {
      vi.stubEnv('RUNAX_ORGANISATIONS', 'true');
      const donnees = donneesCompletes();
      const { organisations = [], organisationMembres = [], organisationInvitations = [] } = donnees;
      const [organisation] = organisations.filter((o) => o.fermeeLe === null);
      const [membre] = organisationMembres.filter((m) => m.suspenduLe === null);
      const [invitation] = organisationInvitations;
      if (!organisation || !membre || !invitation) throw new Error('Le jeu fictif n’a plus d’organisation ouverte.');
      // Faite la veille de la reprise : elle s’accepterait encore.
      Object.assign(invitation, { creeLe: '2026-12-27T15:00:00.000Z', expireLe: '2027-01-05T15:00:00.000Z' });
      const equipe = { usagerId: donnees.usagers[0]!.id, estAdmin: true };
      copie = await copier(donnees);
      const { stockage } = copie;
      const options = { stockage, maintenant: LE };
      const vu = async () => ({
        lue: (await pageOrganisation(membre.usagerId, organisation.id, options)) !== null,
        invitee: (await mesOrganisations(invitation.usagerId, options)).invitations.length,
        equipe: (await organisationsPourEquipe(equipe, options)).map(({ fermeeLe, membres }) => [
          fermeeLe !== null,
          membres.administration + membres.gestion + membres.membre,
        ]),
      });
      const ouverte = { lue: true, invitee: 1, equipe: [[false, 1]] };
      expect(await vu()).toEqual(ouverte);
      // Une organisation ouverte, une appartenance en cours, une invitation valable.
      expect(await fermerAcces(stockage, { ...options, essai: true })).toMatchObject({ organisations: 3 });
      expect(await vu()).toEqual(ouverte);
      const avant = nombres(await copie.brut());
      expect(await fermerAcces(stockage, options)).toMatchObject({ organisations: 3 });
      expect(await vu()).toEqual({ lue: false, invitee: 0, equipe: [[true, 0]] });
      const apres = nombres(await copie.brut());
      for (const nom of ['organisations', 'organisationMembres', 'organisationInvitations', 'organisationGestes']) {
        expect(apres[nom], nom).toBe(avant[nom]);
      }
      expect(await fermerAcces(stockage, options)).toMatchObject({ organisations: 0 });
      // Rouverte par l'équipe, elle ne rend aucun rôle.
      await fermerOrganisation(equipe, organisation.id, false, options);
      expect(await vu()).toEqual({ lue: false, invitee: 0, equipe: [[false, 0]] });
    }, 60_000);

    it('stage annulé, demande retirée, partenariat fini depuis la sauvegarde : rien n’en revient, l’équipe rouvre un à un', async () => {
      const donnees = donneesCompletes();
      const { stages = [], stageInterets = [], partenariats = [], avantages = [], campagneInscriptions = [] } = donnees;
      const stage = stages.find((s) => s.statut === 'publie');
      const partenariat = partenariats.find((p) => p.statut === 'approuve');
      const avantage = avantages.find((a) => a.partenariatId === partenariat?.id);
      const inscrit = campagneInscriptions.find(
        (i) => i.campagneId === partenariat?.campagneId && i.statut === 'active',
      );
      const [demande] = stageInterets.filter((i) => i.stageId === stage?.id);
      const autre = donnees.usagers.find((u) => !stageInterets.some((i) => i.usagerId === u.id));
      if (!stage || !partenariat || !avantage || !inscrit || !demande || !autre) {
        throw new Error('Le jeu fictif n’a plus de stage, de demande ou de partenariat en cours.');
      }
      const equipe = { usagerId: donnees.usagers[0]!.id, estAdmin: true };
      copie = await copier(donnees);
      const { stockage } = copie;
      // Pendant les demandes du stage et la période du code.
      const options = { stockage, maintenant: new Date('2026-02-20T15:00:00.000Z') };
      const vu = async () => ({
        stages: (await catalogueStages(options)).map((s) => s.phase),
        // L'équipe : adresses lues, puis les deux endroits où elle voit un nombre.
        equipe: [
          (await demandesDuStage(equipe, stage.id, options))?.demandes.map((d) => d.courriel).length,
          (await stagePourEquipe(equipe, stage.id, options))?.demandes,
          (await stagesPourEquipe(equipe, options)).find((s) => s.id === stage.id)?.demandes,
        ],
        // La personne : sa demande est-elle suspendue, à refaire ?
        aRefaire: (await mesDemandes(demande.usagerId, options)).flatMap((m) =>
          m.stage.id === stage.id ? [[m.demande.suspendue, !m.demande.aJour]] : [],
        ),
        partenaires: (await partenairesDuChallenge(partenariat.campagneId, equipe, options)).partenaires.length,
        code: await lireCode(inscrit.usagerId, avantage.id, options).then(
          () => 'lu',
          () => 'refusé',
        ),
      });
      const lu = { stageId: stage.id, version: stage.version, accordVersion: ACCORD_INTERET.version };
      const signaler = (id: string) => signalerInteret(id, { ...lu, langue: 'fr' }, options);
      const deLui = stageInterets.filter((i) => i.stageId === stage.id).length;
      const relue = demande.versionLue !== stage.version;
      const ouvert = { stages: ['ouvert'], partenaires: 1, code: 'lu' };
      expect(await vu()).toEqual({ ...ouvert, equipe: [deLui, deLui, deLui], aRefaire: [[false, relue]] });

      const demandesStage = stageInterets.filter((i) => i.suspendueLe === null).length;
      const nombresFermes = { stages: 1, demandesStage, partenariats: 1 };
      expect(await fermerAcces(stockage, { ...options, essai: true })).toMatchObject(nombresFermes);
      expect(await fermerAcces(stockage, options)).toMatchObject(nombresFermes);
      const ferme = { stages: ['closes'], partenaires: 0, code: 'refusé', equipe: [0, 0, 0] };
      expect(await vu()).toEqual({ ...ferme, aRefaire: [[true, true]] });
      await expect(signaler(autre.id)).rejects.toThrow();
      await expect(noterContact(equipe, stage.id, demande.usagerId, true, options)).rejects.toThrow();
      expect(await fermerAcces(stockage, options)).toMatchObject({ stages: 0, demandesStage: 0, partenariats: 0 });

      await rouvrirStage(equipe, stage.id, options);
      await approuverPartenariat(equipe, partenariat.id, options);
      expect(await vu()).toEqual({ ...ouvert, equipe: [0, 0, 0], aRefaire: [[true, true]] });
      const lignes = async () => (await stockage.lire((d) => d.stageInterets.liste({ stageId: stage.id }))).length;
      // Refaite, elle reprend sa ligne ; celle des autres attend encore. Retirée, elle s'efface.
      expect(await signaler(demande.usagerId)).toBe('enregistree');
      expect(await vu()).toEqual({ ...ouvert, equipe: [1, 1, 1], aRefaire: [[false, false]] });
      expect(await signaler(demande.usagerId)).toBe('deja');
      expect(await lignes()).toBe(deLui);
      expect(await retirerInteret(demande.usagerId, stage.id, options)).toBe(true);
      expect(await vu()).toEqual({ ...ouvert, equipe: [0, 0, 0], aRefaire: [] });
      expect(await lignes()).toBe(deLui - 1);
    }, 60_000);

    it('le même coach, accepté de nouveau après la reprise, ne retrouve rien d’avant sans un nouveau choix', async () => {
      const donnees = donneesCompletes();
      const suivi = (donnees.affectations ?? []).find((a) => a.statut === 'active');
      const seance = donnees.labSelection?.[0]?.sortieId;
      const equipe = { usagerId: donnees.usagers[0]!.id, estAdmin: true };
      if (!suivi || !seance) throw new Error('Le jeu fictif n’a plus de suivi actif ni de séance choisie.');
      const { athleteId, coachId } = suivi;
      const pseudo = (id: string) => donnees.usagers.find((u) => u.id === id)!.pseudo;
      copie = await copier(donnees);
      const { stockage } = copie;
      for (const [nom, lire] of Object.entries(LECTURES_DU_COACH)) {
        expect(vide(await lire(coachId, athleteId, { stockage, maintenant: LE })), nom).toBe(false);
      }

      await fermerAcces(stockage, { maintenant: LE });
      const options = { stockage, maintenant: new Date(LE.getTime() + 60_000) };
      await accorderRoleCoach(equipe, pseudo(coachId), options);
      await proposerAffectation(equipe, { coachPseudo: pseudo(coachId), athletePseudo: pseudo(athleteId) }, options);
      const proposee = (await stockage.lire((d) => d.affectations.deAthlete(athleteId))).find(
        (a) => a.statut === 'proposee',
      );
      await repondreAProposition(athleteId, proposee!.id, true, { ...options, avertissementLu: true });

      const ensuite = { stockage, maintenant: new Date(LE.getTime() + 120_000) };
      expect(await espaceCoachPour(coachId, proposee!.id, ensuite)).toMatchObject({ programmes: [], partages: [] });
      expect(await plansPourCoach(coachId, proposee!.id, ensuite)).toEqual([]);
      for (const [nom, lire] of Object.entries(LECTURES_DU_COACH)) {
        expect(vide(await lire(coachId, athleteId, ensuite)), nom).toBe(true);
      }
      await definirSelectionLab(athleteId, [seance], proposee!.id, ensuite);
      expect((await selectionPourCoach(coachId, athleteId, ensuite))?.map((s) => s.id)).toEqual([seance]);
    }, 60_000);

    it('un service reconnecté après la reprise n’apporte que ce qu’il envoie ensuite, pas les messages d’avant', async () => {
      const donnees = donneesCompletes();
      const { receptions = [], connexions = [] } = donnees;
      const attente = receptions.find((r) => r.statut === 'attente' && r.usagerId !== null);
      const connexion = connexions.find((c) => c.usagerId === attente?.usagerId && c.statut === 'active');
      const activite = lireActiviteRecue(attente?.contenu);
      if (!attente || !connexion || !activite) throw new Error('Le jeu fictif n’a plus de message en attente.');
      const { usagerId, fournisseur, compteExterne } = connexion;
      receptions.push({
        ...attente,
        id: 'sec2-echec',
        evenementId: 'sec2-echec',
        contenu: { ...activite, id: 'sec2-echouee' },
        statut: 'echec',
        prochainEssaiLe: null,
        traiteeLe: attente.recueLe,
      });
      copie = await copier(donnees);
      const { stockage } = copie;
      await fermerAcces(stockage, { maintenant: LE });
      const options = { stockage, maintenant: new Date(LE.getTime() + 60_000), journal: { warn: () => {} } };
      const journal = async () => (await stockage.lire((d) => d.sorties.deAuteur(usagerId))).map((s) => s.id);
      const avant = await journal();

      await connecterCompte(usagerId, fournisseur, compteExterne, options);
      await traiterReceptionsDues(options);
      await relancerReception({ usagerId, estAdmin: true }, 'sec2-echec', options);
      expect(await journal()).toEqual(avant);
      for (const id of [attente.id, 'sec2-echec']) {
        expect(await stockage.lire((d) => d.receptions.trouver({ id }))).toMatchObject({
          statut: 'ignoree',
          raison: 'acces-retire',
          contenu: null,
        });
      }

      const neuve = { ...activite, id: 'sec2-neuve' };
      const envoi = { id: 'sec2-neuve', compte: compteExterne, emisLe: LE.toISOString(), geste: 'activite' } as const;
      await recevoirEvenement(fournisseur, { ...envoi, activite: neuve }, options);
      expect(await journal()).toHaveLength(avant.length + 1);
    }, 60_000);

    it('une proposition que l’équipe arrête sans réponse de l’athlète n’ouvre aucun fil', async () => {
      const donnees = donneesCompletes();
      const proposee = (donnees.affectations ?? []).find((a) => a.statut === 'proposee');
      const equipe = donnees.usagers.find((u) => u.id !== proposee?.athleteId && u.id !== proposee?.coachId);
      if (!proposee || !equipe) throw new Error('Le jeu fictif n’a plus de proposition en attente.');
      copie = await copier(donnees);
      const options = { stockage: copie.stockage, maintenant: LE };
      await terminerAffectationParEquipe({ usagerId: equipe.id, estAdmin: true }, proposee.id, options);
      const { athleteId, coachId } = proposee;
      expect(await filPour(athleteId, coachId, options)).toBeNull();
      expect(await filPour(coachId, athleteId, options)).toBeNull();
      expect((await correspondantsDe(athleteId, options)).map((c) => c.id)).not.toContain(coachId);
      expect((await correspondantsDe(coachId, options)).map((c) => c.id)).not.toContain(athleteId);
    }, 60_000);
  });
}
