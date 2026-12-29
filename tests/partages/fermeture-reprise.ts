/**
 * Reprise d'une sauvegarde antérieure à des retraits, sans aucune preuve de ces retraits (SEC-P0-B). A les a faits après
 * la sauvegarde, B non : la copie ne permet pas de les distinguer, elle doit donc les fermer tous les deux.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { definirPartagesSuivi, espaceCoachPour, programmesPubliesPour } from '@/lib/serveur/coaching';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { FOURNISSEURS_CONNECTEURS as FOURNISSEURS } from '@/lib/domain/connecteurs';
import { hacherMotDePasse } from '@/lib/serveur/mots-de-passe';
import { authentifier, bloquer, ouvrirSession } from '@/lib/serveur/comptes';
import { creerClub, creerInvitation, lireInvitation, pageClub, rejoindreClub } from '@/lib/serveur/clubs';
import { profilPublic, sortieCommunautaire } from '@/lib/serveur/communaute';
import { empreinteJeton, nouveauJeton } from '@/lib/serveur/sessions';
import { creerSortie, journalDe, journalPourCoach } from '@/lib/serveur/journal';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { fermerAcces, retraitsDepuis, type BilanFermeture } from '@/lib/serveur/sauvegarde/fermeture';
import { reappliquerSuppressions } from '@/lib/serveur/sauvegarde/suppressions';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const MOT = 'Fictif-Solide-2026!';
const [A, B, C, P] = ['reprise-a', 'reprise-b', 'reprise-coach', 'reprise-propose'] as const;

const FICTIF = genererDonneesFictives(5);

const RIEN: BilanFermeture = {
  comptes: 0,
  motsDePasse: 0,
  liens: 0,
  courrielsEnAttente: 0,
  accords: 0,
  donneesSante: 0,
  suivis: 0,
  coachs: 0,
  profilsPublics: 0,
  sortiesPartagees: 0,
  connexions: 0,
  avisParCourriel: 0,
  invitations: 0,
  accesMarques: 0,
  partenariats: 0,
  stages: 0,
  demandesStage: 0,
  commentaires: 0,
  organisations: 0,
  contenusCollectifs: 0,
  avisIncident: 0,
};

export function suiteFermetureReprise(fabrique: FabriqueStockage): void {
  describe('reprise sans preuve des retraits : tout accès est fermé', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = (jour: number, heure = 15) => ({ stockage, maintenant: new Date(Date.UTC(2026, 11, jour, heure)) });
    const avecEffacement = (jour: number) => ({ ...le(jour), effacerSante: 'tous' as const });
    const course = {
      date: '2026-12-21',
      type: 'facile' as const,
      sport: 'course' as const,
      terrain: null,
      titre: 'Sortie fictive',
      distanceM: 5000,
      dureeS: 1500,
      deniveleM: null,
      rpe: 5,
      notes: 'Note personnelle.',
      ressenti: '',
    };
    /** Ce qui serait exposé d'une personne. */
    const expose = async (id: string) => ({
      accords: (await stockage.lire((d) => d.consentements.de(id))).filter((c) => c.retireLe === null).length,
      fc: (await journalDe(id, le(26))).map((s) => s.fcMoyenne ?? null),
      bilans: (await bilansDe(id, le(26))).length,
      coach: await espaceCoachPour(C, `suivi-${id}`, le(26)),
      journalCoach: await journalPourCoach(C, id, le(26)),
      sommeilCoach: await bilansPourCoach(C, id, le(26)),
      programmes: (await programmesPubliesPour(id, le(26))).length,
    });
    const FERME = {
      accords: 0,
      fc: [null],
      bilans: 0,
      coach: null,
      journalCoach: null,
      sommeilCoach: [],
      programmes: 0,
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...[A, B, C, P].map((id) => usagerDeTest(id)));
      const debut = le(20, 10).maintenant.toISOString();
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: C, accordeLe: debut, accordeParId: C });
        for (const athleteId of [A, B, P]) {
          await d.affectations.inserer({
            id: `suivi-${athleteId}`,
            coachId: C,
            athleteId,
            statut: athleteId === P ? 'proposee' : 'active',
            proposeeLe: debut,
            proposeeParId: C,
            repondueLe: athleteId === P ? null : debut,
            termineeLe: null,
          });
        }
      });
      for (const id of [A, B]) {
        await accorderConsentement(id, 'sante', 'fr', le(20, 11));
        await accorderConsentement(id, 'recuperation', 'fr', le(20, 11));
        const bilan = { fatigue: 2, sommeilMin: 450, qualiteSommeil: 4, note: '' };
        await enregistrerBilanDuJour(id, bilan, le(21));
        await creerSortie(id, course, 'fichier', le(21), { fcMoyenne: 150, fcMax: 170 });
        await definirPartagesSuivi(id, `suivi-${id}`, ['journal'], le(21));
      }
    });
    afterEach(() => base.fermer());

    it('l’essai compte sans écrire ; pour de bon, plus aucun accord, donnée de santé ni accès de coach', async () => {
      const avant = [await expose(A), await expose(B)];
      expect(avant[0]).toMatchObject({ accords: 2, fc: [150], bilans: 1 });
      expect(avant[0]?.journalCoach).toHaveLength(1);
      const attendu = { ...RIEN, comptes: 4, motsDePasse: 4, coachs: 1, accords: 4, donneesSante: 4, suivis: 3 };
      expect(await fermerAcces(stockage, { ...avecEffacement(26), essai: true })).toEqual(attendu);
      expect([await expose(A), await expose(B)]).toEqual(avant);

      expect(await fermerAcces(stockage, avecEffacement(26))).toEqual(attendu);
      expect([await expose(A), await expose(B)]).toEqual([FERME, FERME]);
      const proposition = await stockage.lire((d) => d.affectations.parId(`suivi-${P}`));
      expect(proposition?.statut).toBe('terminee');
      // Le journal, lui, revient entier : seule la fréquence cardiaque en est partie.
      expect(await journalDe(B, le(26))).toMatchObject([{ titre: 'Sortie fictive', distanceM: 5000, rpe: 5 }]);
      expect((await stockage.lire((d) => d.sorties.deAuteur(B)))[0]?.notes).toBe('Note personnelle.');
      // Relancée, elle ne trouve plus rien et ne change aucune date de retrait.
      const dates = await stockage.lire((d) => d.consentements.de(A));
      expect(await fermerAcces(stockage, avecEffacement(27))).toEqual({ ...RIEN, comptes: 4 });
      expect(await stockage.lire((d) => d.consentements.de(A))).toEqual(dates);
    });

    /** Ce que la copie garde encore, sans passer par les règles d'accès. */
    const garde = async (id: string) => ({
      fc: (await stockage.lire((d) => d.sorties.deAuteur(id))).filter((s) => s.fcMoyenne !== null).length,
      bilans: (await stockage.lire((d) => d.bilansRecuperation.deAthlete(id))).length,
    });

    it('sans effacement demandé, tout est fermé mais rien n’est effacé', async () => {
      expect(await fermerAcces(stockage, le(26))).toMatchObject({ accords: 4, donneesSante: 0, suivis: 3 });
      for (const id of [A, B]) {
        expect(await expose(id)).toMatchObject({ accords: 0, coach: null, journalCoach: null, sommeilCoach: [] });
        expect(await garde(id)).toEqual({ fc: 1, bilans: 1 });
      }
      // Décidé plus tard, l'effacement se fait encore.
      expect(await fermerAcces(stockage, avecEffacement(27))).toEqual({ ...RIEN, comptes: 4, donneesSante: 4 });
      for (const id of [A, B]) expect(await garde(id)).toEqual({ fc: 0, bilans: 0 });
    });

    it('l’ancienne base prouve les retraits : seules ces données sont effacées, même si l’accord a été redonné', async () => {
      const autre = await fabrique();
      try {
        const ancienne = autre.stockage;
        await insererUsagers(ancienne, usagerDeTest(A), usagerDeTest(B), usagerDeTest(C));
        for (const id of [A, B]) {
          const accords = await stockage.lire((d) => d.consentements.de(id));
          await ancienne.transaction(async (d) => {
            for (const accord of accords) await d.consentements.inserer(accord);
          });
        }
        const la = (jour: number) => ({ ...le(jour), stockage: ancienne });
        await retirerConsentement(A, 'sante', la(22));
        await retirerConsentement(B, 'recuperation', la(22));
        await accorderConsentement(B, 'recuperation', 'fr', la(23));
        const etat = () => ancienne.lire(async (d) => [await d.consentements.de(A), await d.consentements.de(B)]);
        const avant = await etat();

        const prouves = await retraitsDepuis(ancienne, stockage);
        // P manque à l'ancienne base : compte supprimé, traité par la commande des suppressions.
        expect(prouves).toEqual(
          new Map([
            [A, new Set(['sante'])],
            [B, new Set(['recuperation'])],
          ]),
        );
        expect(await fermerAcces(stockage, { ...le(26), effacerSante: prouves })).toMatchObject({
          accords: 4,
          donneesSante: 2,
        });
        expect([await garde(A), await garde(B)]).toEqual([
          { fc: 0, bilans: 1 },
          { fc: 1, bilans: 0 },
        ]);
        expect(await expose(B)).toMatchObject({ accords: 0, coach: null, sommeilCoach: [] });
        expect(await etat()).toEqual(avant);
      } finally {
        await autre.fermer();
      }
    });

    it('un seul compte non fictif : rien n’est écrit, ni fermeture, ni effacement, ni suppression', async () => {
      await insererUsagers(stockage, { ...usagerDeTest('reprise-reel'), courriel: 'personne@example.org' });
      const avant = [await garde(A), await expose(A)];
      await expect(fermerAcces(stockage, avecEffacement(26))).rejects.toThrow('ne sont pas fictifs');
      await expect(fermerAcces(stockage, le(26))).rejects.toThrow('ne sont pas fictifs');
      const suppression = { evenementId: 'e', compteId: A, supprimeLe: le(22).maintenant.toISOString() };
      await expect(reappliquerSuppressions(stockage, [suppression])).rejects.toThrow('ne sont pas fictifs');
      expect([await garde(A), await expose(A)]).toEqual(avant);
      // Compter reste possible.
      expect((await fermerAcces(stockage, { ...avecEffacement(26), essai: true })).donneesSante).toBe(4);
    });

    describe('tout ce qui a pu être révoqué depuis la sauvegarde', () => {
      const vueB = { usagerId: B, estAdmin: false };
      let sortieA: string;
      let invitation: string;
      let slug: string;
      let session: string;
      const ouvert = async () => ({
        connexion: (await authentifier({ courriel: `${A}@example.test`, motDePasse: MOT }, le(26))) !== null,
        session: (await stockage.lire((d) => d.sessions.parEmpreinte(empreinteJeton(session)))) !== null,
        lien: (await stockage.lire((d) => d.jetons.de(A))).length > 0,
        adresseDemandee: (await stockage.lire((d) => d.usagers.parId(A)))?.courrielEnAttente != null,
        profil: (await profilPublic(vueB, `test-${A}`, le(26))) !== null,
        sortie: await sortieCommunautaire(vueB, sortieA, le(26)).then(Boolean),
        // Écrit par B sur la sortie d'A, qui la relit toujours.
        commentaire:
          (await sortieCommunautaire({ usagerId: A, estAdmin: false }, sortieA, le(26)))?.commentaires.length === 1,
        coach: (await stockage.lire((d) => d.coachs.parUsager(C))) !== null,
        service: (await stockage.lire((d) => d.connexions.compter({ usagerId: A, statut: 'active' }))) > 0,
        club: (await pageClub(B, slug, le(26))) !== null,
        invitation: (await lireInvitation(B, invitation, le(26))) !== null,
        marque: (await stockage.lire((d) => d.marqueAcces.liste())).length > 0,
        avis: (await stockage.lire((d) => d.preferencesAvis.trouver({ usagerId: A })))?.courriel === true,
        courriels: (await stockage.lire((d) => d.courriels.de(A))).some((c) => c.statut === 'en-attente'),
        partenariat: (await stockage.lire((d) => d.partenariats.compter({ statut: 'approuve' }))) > 0,
        stage: (await stockage.lire((d) => d.stages.compter({ statut: 'publie' }))) > 0,
        demande: (await stockage.lire((d) => d.stageInterets.compter({ suspendueLe: null }))) > 0,
      });
      const tous = (valeur: boolean) =>
        Object.fromEntries(
          (
            'connexion session lien adresseDemandee profil sortie commentaire coach service club invitation marque avis courriels ' +
            'partenariat stage demande'
          )
            .split(' ')
            .map((cle) => [cle, valeur]),
        );

      beforeEach(async () => {
        const debut = le(21).maintenant.toISOString();
        const motDePasse = await hacherMotDePasse(MOT);
        sortieA = (await journalDe(A, le(21)))[0]!.id;
        session = (await ouvrirSession(A, le(26)))!.jeton;
        await stockage.transaction(async (d) => {
          await d.usagers.modifierMotDePasse(A, motDePasse);
          await d.usagers.modifierProfil(A, {
            pseudo: `test-${A}`,
            pseudoNormalise: `test-${A}`,
            biographie: 'Fictive.',
            profilPublic: true,
          });
          await d.sorties.definirPartage(sortieA, 'membres', debut);
          const commentaire = { id: 'reprise-commentaire', auteurId: B, texte: 'Fictif.', creeLe: debut };
          await d.sorties.ajouterCommentaire(sortieA, { ...commentaire, masque: false, suspenduLe: null });
          await d.usagers.definirCourrielEnAttente(A, 'autre@example.test', debut);
          await d.jetons.inserer({
            empreinte: empreinteJeton(nouveauJeton()),
            type: 'reinitialisation',
            usagerId: A,
            creeLe: debut,
            expireLe: le(30).maintenant.toISOString(),
            utiliseLe: null,
            courrielARetablir: null,
          });
          await d.courriels.inserer({
            id: 'reprise-courriel',
            modele: 'reinitialisation',
            usagerId: A,
            creeLe: debut,
            aEnvoyerLe: debut,
            perimeLe: le(30).maintenant.toISOString(),
            statut: 'en-attente',
            tentatives: 0,
            verrouilleLe: null,
            traiteLe: null,
            erreur: null,
            destinataire: null,
            avisId: null,
          });
          await d.connexions.inserer({
            usagerId: A,
            fournisseur: FOURNISSEURS[0],
            compteExterne: 'externe-fictif',
            statut: 'active',
            ouverteLe: debut,
            retireeLe: null,
            retireePar: null,
            dernierMessageLe: null,
          });
          await d.preferencesAvis.inserer({
            usagerId: A,
            nouvellesSorties: true,
            changements: true,
            rappels: true,
            publications: true,
            challenges: true,
            rappelsChallenge: true,
            courriel: true,
            modifieLe: debut,
          });
          await d.marques.inserer({
            id: 'reprise-marque',
            nom: 'Marque fictive',
            site: null,
            presentationFr: '',
            presentationEn: '',
            statut: 'prospect',
            demonstration: true,
            accordLe: null,
            accordReference: null,
            termineeLe: null,
            creeLe: debut,
            modifieLe: debut,
          });
          await d.marqueAcces.inserer({ marqueId: 'reprise-marque', usagerId: B, ouvertLe: debut, ouvertParId: null });
          const { marques = [], campagnes = [], partenariats = [], stages = [], stageInterets = [] } = FICTIF;
          const { organisations = [], organisationMembres = [] } = FICTIF;
          await d.organisations.inserer(organisations[0]!);
          await d.organisationMembres.inserer({ ...organisationMembres[0]!, usagerId: A });
          await d.marques.inserer(marques[0]!);
          await d.campagnes.inserer({ ...campagnes[0]!, creeParId: A });
          await d.partenariats.inserer(partenariats[0]!);
          await d.stages.inserer({ ...stages[0]!, creeParId: A, reluParId: A });
          await d.stageInterets.inserer({ ...stageInterets[0]!, usagerId: A });
          const avis = FICTIF.avisIncidents!.find((a) => a.statut === 'envoye')!;
          await d.avisIncidents.inserer(avis);
          const perimeLe = le(30).maintenant.toISOString();
          await d.courriels.mettreEnFileAvis({ avisId: avis.id, usagerIds: [B], creeLe: debut, perimeLe });
        });
        const club = await creerClub(
          A,
          {
            nom: 'Club fictif',
            description: 'Pour le test.',
            acces: 'public',
            publication: 'membres',
            fuseau: 'America/Toronto',
          },
          le(21),
        );
        slug = club.slug;
        await rejoindreClub(B, club.id, le(21));
        invitation = (await creerInvitation(A, club.id, { places: '5', jours: '7' }, le(25))).jeton;
      });

      it('mots de passe, sessions, liens, rôles, partages et adhésions : rien ne se rouvre', async () => {
        expect(await ouvert()).toEqual(tous(true));
        await fermerAcces(stockage, { ...le(26), essai: true });
        expect(await ouvert()).toEqual(tous(true));
        const bilan = await fermerAcces(stockage, avecEffacement(26));
        expect(Object.values(bilan).every((nombre) => nombre > 0)).toBe(true);
        expect(await ouvert()).toEqual(tous(false));
        // Le contenu reste à son auteur ; relancée, la commande ne trouve plus rien.
        expect(await journalDe(A, le(26))).toHaveLength(1);
        expect(await fermerAcces(stockage, le(27))).toEqual({ ...RIEN, comptes: 4 });
      });

      it('interrompue au milieu, elle se relance et finit', async () => {
        let transactions = 0;
        const coupee: Stockage = {
          type: stockage.type,
          lire: (action) => stockage.lire(action),
          transaction: (action) => {
            if (++transactions === 3) throw new Error('coupure');
            return stockage.transaction(action);
          },
          fermer: () => stockage.fermer(),
        };
        await expect(fermerAcces(coupee, le(26))).rejects.toThrow('coupure');
        expect(
          Object.values(await fermerAcces(stockage, { ...le(26), essai: true }))
            .slice(1)
            .some(Boolean),
        ).toBe(true);
        await fermerAcces(stockage, le(26));
        expect(await ouvert()).toEqual(tous(false));
        expect(await fermerAcces(stockage, { ...le(26), essai: true })).toEqual({ ...RIEN, comptes: 4 });
      });

      it('un blocage posé avant la sauvegarde reste ; un blocage oublié ne laisse rien voir', async () => {
        await bloquer(P, A, le(22));
        await fermerAcces(stockage, le(26));
        expect(await stockage.lire((d) => d.blocages.existe(P, A))).toBe(true);
        // B avait bloqué A depuis : la copie l'ignore, mais ni le profil ni la sortie de l'autre ne s'ouvrent.
        expect(await ouvert()).toMatchObject({ profil: false, sortie: false, club: false });
      });
    });

    it('un retrait déjà fait avant la sauvegarde garde sa date', async () => {
      await retirerConsentement(A, 'sante', le(22));
      const retire = () => stockage.lire(async (d) => (await d.consentements.de(A)).find((c) => c.type === 'sante'));
      const avant = await retire();
      expect((await fermerAcces(stockage, avecEffacement(26))).accords).toBe(3);
      expect(await retire()).toEqual(avant);
    });

    it('l’accord redonné ensuite ne ramène aucune donnée d’avant', async () => {
      await fermerAcces(stockage, avecEffacement(26));
      await accorderConsentement(B, 'sante', 'fr', le(27));
      await accorderConsentement(B, 'recuperation', 'fr', le(27));
      expect(await expose(B)).toEqual({ ...FERME, accords: 2 });
    });
  });
}
