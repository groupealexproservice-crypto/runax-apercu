/**
 * Durées de conservation et réapplication des suppressions de comptes (C3), jouées sur chaque adaptateur de stockage :
 * fichier JSON dans tests/unit, PostgreSQL dans tests/postgres. Données fictives uniquement.
 *
 * - La purge planifiée retire ce qui a dépassé sa durée (lib/domain/conservation.ts), à la milliseconde près, et rien
 *   d'autre : un signalement ouvert, une décision en vigueur ou encore contestée restent. La présentation retirée d'un
 *   profil est effacée quand le délai de contestation est passé sans contestation ; le pseudo retiré reste.
 * - La suppression d'un compte écrit dans le journal du serveur une ligne qui reprend son entrée du journal de
 *   l'équipe, sans pseudo ni courriel ; rien n'est écrit si la suppression échoue.
 * - Après la restauration d'une sauvegarde plus ancienne, les comptes supprimés depuis disparaissent à nouveau, avec
 *   leur entrée d'origine ; l'essai n'écrit rien ; un second passage ne change rien.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { EvenementAudit } from '@/lib/domain/audit';
import { CONSERVATION, JOUR_MS } from '@/lib/domain/conservation';
import { supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { ligneSuppression, lireSuppressions } from '@/lib/serveur/journal-suppressions';
import type { DecisionStockee, SignalementStocke, SortieStockee } from '@/lib/serveur/modele';
import type { ReceptionStockee } from '@/lib/serveur/modele-decrit';
import {
  fusionnerSuppressions,
  reappliquerSuppressions,
  suppressionsDuJournal,
} from '@/lib/serveur/sauvegarde/suppressions';
import { purgerDonneesExpirees } from '@/lib/serveur/taches';
import { SAISIE_MAIN, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const MAINTENANT = new Date('2026-12-13T15:00:00.000Z');

/** Instant situé ce nombre de jours avant MAINTENANT, décalé de quelques millisecondes (négatif : plus ancien). */
function ilYa(jours: number, decalageMs = 0): string {
  return new Date(MAINTENANT.getTime() - jours * JOUR_MS + decalageMs).toISOString();
}

function signalement(id: string, fermeLe: string | null, champs: Partial<SignalementStocke> = {}): SignalementStocke {
  return {
    id,
    signaleParId: 'membre',
    cibleType: 'sortie',
    cibleId: `sortie-${id}`,
    sortieId: `sortie-${id}`,
    motif: 'autre',
    precision: '',
    creeLe: ilYa(1000),
    statut: fermeLe === null ? 'ouvert' : 'classe',
    cibleSupprimee: false,
    fermeLe,
    ...champs,
  };
}

function decision(id: string, champs: Partial<DecisionStockee> = {}): DecisionStockee {
  return {
    id,
    signalementId: null,
    cibleType: 'sortie',
    cibleId: `sortie-${id}`,
    sortieId: `sortie-${id}`,
    auteurId: 'autrice',
    regle: 'spam',
    explication: 'Explication de test.',
    decideLe: ilYa(1000),
    etat: 'en-vigueur',
    leveeLe: null,
    contestation: 'aucune',
    contestationTexte: '',
    contesteLe: null,
    reponse: '',
    reponduLe: null,
    pseudoRemplace: false,
    ancienPseudo: '',
    pseudoAttribue: '',
    presentationRetiree: false,
    anciennePresentation: '',
    ...champs,
  };
}

function levee(id: string, leveeLe: string, champs: Partial<DecisionStockee> = {}): DecisionStockee {
  return decision(id, { etat: 'levee', leveeLe, ...champs });
}

/** Décision sur le profil de l'autrice (migration 0007) : présentation retirée, gardée pour la contestation. */
function surProfil(id: string, decideLe: string, champs: Partial<DecisionStockee> = {}): DecisionStockee {
  return decision(id, {
    cibleType: 'membre',
    cibleId: 'autrice',
    sortieId: null,
    decideLe,
    presentationRetiree: true,
    anciennePresentation: `Présentation de test retirée (${id}).`,
    ...champs,
  });
}

function evenement(id: string, creeLe: string): EvenementAudit {
  return {
    id,
    creeLe,
    action: 'contenu.masquer',
    acteurId: 'equipe',
    acteurRole: 'administrateur',
    cibleType: 'sortie',
    cibleId: 'sortie-test',
    signalementId: null,
  };
}

function reception(id: string, recueLe: string, champs: Partial<ReceptionStockee> = {}): ReceptionStockee {
  return {
    id,
    fournisseur: 'essai',
    evenementId: `evenement-${id}`,
    usagerId: 'membre',
    geste: 'activite',
    emisLe: recueLe,
    contenu: null,
    statut: 'appliquee',
    raison: null,
    essais: 1,
    prochainEssaiLe: null,
    recueLe,
    traiteeLe: recueLe,
    ...champs,
  };
}

function sortie(id: string, auteurId: string): SortieStockee {
  const creeLe = '2026-12-01T09:00:00.000Z';
  return {
    id,
    auteurId,
    date: '2026-12-01',
    type: 'course',
    ...SAISIE_MAIN,
    titre: `Sortie de test ${id}`,
    distanceM: 5000,
    dureeS: 1500,
    deniveleM: null,
    notes: '',
    ressenti: '',
    rpe: null,
    fcMoyenne: null,
    fcMax: null,
    origine: 'saisie',
    partage: 'membres',
    partageLe: creeLe,
    bravos: [],
    commentaires: [],
    masquee: false,
    creeLe,
    modifieLe: creeLe,
  };
}

const ids = (liste: readonly { id: string }[]) => liste.map((x) => x.id);

/** Journal du serveur de test : garde les lignes écrites, comme l'hébergeur garderait la sortie standard. */
function journalDeTest() {
  const lignes: string[] = [];
  return { lignes, journal: { info: (ligne: string) => lignes.push(ligne) } };
}

export function suiteConservation(fabrique: FabriqueStockage): void {
  const ouvertes: StockageDeTest[] = [];

  async function nouveauStockage(): Promise<Stockage> {
    const base = await fabrique();
    ouvertes.push(base);
    return base.stockage;
  }

  afterEach(async () => {
    for (const base of ouvertes.splice(0)) await base.fermer();
  });

  describe('conservation : purge planifiée', () => {
    it('retire ce qui a dépassé sa durée, à la milliseconde près, et garde le reste', async () => {
      const stockage = await nouveauStockage();
      await insererUsagers(
        stockage,
        usagerDeTest('equipe'),
        usagerDeTest('membre'),
        usagerDeTest('autrice'),
        // Nouvelles adresses jamais confirmées : l'une a dépassé sa durée, l'autre est pile à la limite.
        {
          ...usagerDeTest('demande-ancienne'),
          courrielEnAttente: 'demande-ancienne-nouvelle@example.test',
          courrielEnAttenteLe: ilYa(CONSERVATION.adresseEnAttente.jours, -1),
        },
        {
          ...usagerDeTest('demande-limite'),
          courrielEnAttente: 'demande-limite-nouvelle@example.test',
          courrielEnAttenteLe: ilYa(CONSERVATION.adresseEnAttente.jours),
        },
      );
      const jours = {
        signalements: CONSERVATION.signalements.jours,
        decisions: CONSERVATION.decisionsLevees.jours,
        profil: CONSERVATION.profilRetire.jours,
        journal: CONSERVATION.journal.jours,
      };
      const contestation = { contestationTexte: 'Contestation de test.', contesteLe: ilYa(900) };
      await stockage.transaction(async (d) => {
        // Un signalement ouvert reste, quel que soit son âge ; un signalement fermé part au terme de sa durée.
        await d.signalements.insererSiNouveau(signalement('g-ouvert', null));
        await d.signalements.insererSiNouveau(signalement('g-expire', ilYa(jours.signalements, -1)));
        await d.signalements.insererSiNouveau(signalement('g-limite', ilYa(jours.signalements)));
        await d.signalements.insererSiNouveau(signalement('g-recent', ilYa(3)));
        // Une décision en vigueur reste ; une décision levée part au terme de sa durée, sauf si sa contestation
        // attend encore une réponse.
        await d.decisions.inserer(decision('x-vigueur'));
        await d.decisions.inserer(levee('x-expiree', ilYa(jours.decisions, -1)));
        await d.decisions.inserer(
          levee('x-acceptee', ilYa(jours.decisions, -1), {
            ...contestation,
            contestation: 'acceptee',
            reponse: 'Réponse de test.',
            reponduLe: ilYa(jours.decisions, -1),
          }),
        );
        await d.decisions.inserer(
          levee('x-contestee', ilYa(jours.decisions, -1), { ...contestation, contestation: 'ouverte' }),
        );
        await d.decisions.inserer(levee('x-limite', ilYa(jours.decisions)));
        // Profil : la présentation retirée est effacée une fois le délai de contestation passé sans contestation ; à
        // la limite, ou contestée, elle reste. Le pseudo retiré reste tant que la décision est en vigueur.
        await d.decisions.inserer(surProfil('p-expiree', ilYa(jours.profil, -1)));
        await d.decisions.inserer(surProfil('p-limite', ilYa(jours.profil)));
        await d.decisions.inserer(
          surProfil('p-contestee', ilYa(jours.profil, -1), {
            contestationTexte: 'Contestation de test.',
            contesteLe: ilYa(jours.profil - 10),
            contestation: 'ouverte',
          }),
        );
        await d.decisions.inserer(
          surProfil('p-pseudo', ilYa(jours.profil, -1), {
            presentationRetiree: false,
            anciennePresentation: '',
            pseudoRemplace: true,
            ancienPseudo: 'test-pseudo-retire',
            pseudoAttribue: 'membre-0a1b2c',
          }),
        );
        await d.audit.inserer(evenement('e-expire', ilYa(jours.journal, -1)));
        await d.audit.inserer(evenement('e-limite', ilYa(jours.journal)));
        await d.audit.inserer(evenement('e-recent', ilYa(1)));
        // Un message de connecteur part au terme de sa durée, traité ou resté en échec avec son contenu.
        await d.receptions.inserer(reception('r-expiree', ilYa(CONSERVATION.receptions.jours, -1)));
        await d.receptions.inserer(
          reception('r-echec', ilYa(CONSERVATION.receptions.jours, -1), {
            statut: 'echec',
            raison: 'erreur',
            contenu: { id: 'activite-test' },
          }),
        );
        await d.receptions.inserer(reception('r-limite', ilYa(CONSERVATION.receptions.jours)));
      });

      expect(await purgerDonneesExpirees({ stockage, maintenant: MAINTENANT })).toEqual({
        sessions: 'faite',
        jetons: 0,
        adressesEnAttente: 1,
        courriels: 0,
        signalements: 1,
        decisions: 2,
        presentationsRetirees: 1,
        journal: 1,
        avisIncidents: 0,
        tentatives: 0,
        syntheses: 0,
        rappels: 0,
        alertes: 0,
        paiements: 0,
        receptions: 2,
        // Ceux des clubs ont leur essai avec eux (tests/partages/clubs-serveur.ts).
        avis: 0,
        reponsesClub: 0,
        invitations: 0,
        demandesPartenariat: 0,
        demandesStage: 0,
        // Essai dans tests/partages/organisations-serveur.ts.
        invitationsOrganisation: 0,
        journalOrganisation: 0,
        tiragesSimules: 0,
      });
      expect(ids(await stockage.lire((d) => d.signalements.tous()))).toEqual(['g-ouvert', 'g-limite', 'g-recent']);
      const restantes = await stockage.lire((d) => d.decisions.deAuteur('autrice'));
      expect(ids(restantes)).toEqual([
        'x-vigueur',
        'x-contestee',
        'x-limite',
        'p-expiree',
        'p-limite',
        'p-contestee',
        'p-pseudo',
      ]);
      const textes = Object.fromEntries(
        restantes.map((x) => [x.id, [x.presentationRetiree, x.anciennePresentation, x.ancienPseudo]]),
      );
      expect(textes['p-expiree']).toEqual([true, '', '']);
      expect(textes['p-limite']).toEqual([true, 'Présentation de test retirée (p-limite).', '']);
      expect(textes['p-contestee']).toEqual([true, 'Présentation de test retirée (p-contestee).', '']);
      expect(textes['p-pseudo']).toEqual([false, '', 'test-pseudo-retire']);
      expect(ids(await stockage.lire((d) => d.audit.recents(10)))).toEqual(['e-recent', 'e-limite']);
      expect(ids(await stockage.lire((d) => d.receptions.liste()))).toEqual(['r-limite']);
      const demandes = await stockage.lire((d) => d.usagers.parIds(['demande-ancienne', 'demande-limite']));
      expect(demandes.map((u) => u.courrielEnAttente)).toEqual([null, 'demande-limite-nouvelle@example.test']);

      // Un second tour, au même instant, ne retire rien de plus.
      expect(await purgerDonneesExpirees({ stockage, maintenant: MAINTENANT })).toMatchObject({
        adressesEnAttente: 0,
        signalements: 0,
        decisions: 0,
        presentationsRetirees: 0,
        journal: 0,
      });
    });
  });

  describe('conservation : trace des suppressions de comptes', () => {
    it('écrit dans le journal du serveur une ligne qui reprend l’entrée du journal de l’équipe, sans pseudo ni courriel', async () => {
      const stockage = await nouveauStockage();
      await insererUsagers(stockage, usagerDeTest('membre'), usagerDeTest('autrice'));
      const { lignes, journal } = journalDeTest();
      await supprimerCompte('membre', { stockage, maintenant: MAINTENANT, journal });

      const entrees = await stockage.lire((d) => d.audit.suppressionsDeComptes());
      expect(entrees).toHaveLength(1);
      const [entree] = entrees;
      expect(entree).toMatchObject({
        action: 'compte.supprimer',
        acteurId: 'membre',
        cibleType: 'compte',
        cibleId: 'membre',
        creeLe: MAINTENANT.toISOString(),
      });
      expect(lignes).toEqual([ligneSuppression(entree ?? evenement('absent', ilYa(0)))]);
      expect(lireSuppressions(lignes.join('\n'))).toEqual({
        suppressions: [{ evenementId: entree?.id, compteId: 'membre', supprimeLe: MAINTENANT.toISOString() }],
        illisibles: 0,
      });
      expect(lignes.join('\n')).not.toMatch(/example\.test|test-membre/);
    });

    it('n’écrit rien quand la suppression échoue', async () => {
      const stockage = await nouveauStockage();
      await insererUsagers(stockage, usagerDeTest('membre'));
      const enPanne: Stockage = {
        type: stockage.type,
        lire: stockage.lire.bind(stockage),
        transaction: () => Promise.reject(new Error('Panne de test.')),
        fermer: async () => {},
      };
      const { lignes, journal } = journalDeTest();
      await expect(supprimerCompte('membre', { stockage: enPanne, maintenant: MAINTENANT, journal })).rejects.toThrow(
        'Panne de test.',
      );
      expect(lignes).toEqual([]);
      expect(await stockage.lire((d) => d.usagers.parId('membre'))).not.toBeNull();
    });
  });

  describe('conservation : réapplication des suppressions après une restauration', () => {
    /** Comptes et contenus présents au moment de la sauvegarde. */
    async function peupler(stockage: Stockage, avecAncien: boolean): Promise<void> {
      await insererUsagers(
        stockage,
        usagerDeTest('equipe'),
        ...(avecAncien ? [usagerDeTest('ancien')] : []),
        usagerDeTest('membre'),
        usagerDeTest('autrice'),
      );
      await stockage.transaction(async (d) => {
        await d.sorties.inserer(sortie('s-membre', 'membre'));
        await d.sorties.inserer(sortie('s-autrice', 'autrice'));
        await d.signalements.insererSiNouveau(
          signalement('g-membre', null, { cibleId: 's-autrice', sortieId: 's-autrice', creeLe: ilYa(5) }),
        );
      });
    }

    it('supprime à nouveau les comptes supprimés depuis la sauvegarde, avec leur entrée d’origine ; l’essai n’écrit rien ; un second passage ne change rien', async () => {
      const enService = await nouveauStockage();
      const restauree = await nouveauStockage();
      const { lignes, journal } = journalDeTest();

      // « ancien » est supprimé avant la sauvegarde : la base restaurée ne le contient déjà plus.
      await peupler(enService, true);
      await supprimerCompte('ancien', {
        stockage: enService,
        maintenant: new Date('2026-12-01T10:00:00.000Z'),
        journal,
      });
      await peupler(restauree, false);
      const [entreeAncien] = await enService.lire((d) => d.audit.suppressionsDeComptes());
      if (entreeAncien) await restauree.transaction((d) => d.audit.inserer(entreeAncien));

      // Après la sauvegarde, deux comptes sont supprimés ; puis la sauvegarde est restaurée.
      await supprimerCompte('membre', {
        stockage: enService,
        maintenant: new Date('2026-12-10T10:00:00.000Z'),
        journal,
      });
      await supprimerCompte('autrice', {
        stockage: enService,
        maintenant: new Date('2026-12-11T10:00:00.000Z'),
        journal,
      });
      const duJournalServeur = lireSuppressions(lignes.join('\n'));
      expect(duJournalServeur.illisibles).toBe(0);
      const deLAncienneBase = await suppressionsDuJournal(enService);
      expect(fusionnerSuppressions(duJournalServeur.suppressions, deLAncienneBase)).toEqual(deLAncienneBase);

      // Essai : le bilan est annoncé, rien n'est écrit.
      const attendu = { lues: 3, reappliquees: 2, dejaAbsentes: 1 };
      expect(await reappliquerSuppressions(restauree, deLAncienneBase, { essai: true })).toEqual(attendu);
      expect(await restauree.lire((d) => d.usagers.parId('membre'))).not.toBeNull();
      expect(await restauree.lire((d) => d.audit.suppressionsDeComptes())).toHaveLength(1);

      // Pour de bon, depuis les seuls journaux du serveur (l'ancienne base peut être perdue).
      expect(await reappliquerSuppressions(restauree, duJournalServeur.suppressions)).toEqual(attendu);
      for (const compte of ['membre', 'autrice']) {
        expect(await restauree.lire((d) => d.usagers.parId(compte))).toBeNull();
      }
      expect(await restauree.lire((d) => d.usagers.parId('equipe'))).not.toBeNull();
      expect(await restauree.lire((d) => d.sorties.parIds(['s-membre', 's-autrice']))).toEqual([]);
      expect(await restauree.lire((d) => d.signalements.tous())).toEqual([]);
      // Chaque suppression retrouve son entrée d'origine : même identifiant, même date, même ordre.
      expect(await restauree.lire((d) => d.audit.suppressionsDeComptes())).toEqual(
        await enService.lire((d) => d.audit.suppressionsDeComptes()),
      );

      // Un second passage, depuis l'ancienne base cette fois, ne change rien.
      expect(await reappliquerSuppressions(restauree, deLAncienneBase)).toEqual({
        lues: 3,
        reappliquees: 0,
        dejaAbsentes: 3,
      });
      expect(await restauree.lire((d) => d.audit.suppressionsDeComptes())).toHaveLength(3);
    });
  });
}
