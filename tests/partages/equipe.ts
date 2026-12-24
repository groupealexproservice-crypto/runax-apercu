/**
 * Outils de l'équipe sur les comptes (lib/serveur/equipe.ts), joués sur chaque adaptateur de stockage : fichier JSON
 * dans tests/unit, PostgreSQL dans tests/postgres. Données fictives uniquement.
 *
 * - La recherche ne trouve qu'un pseudo ou une adresse écrits en entier, et ne renvoie jamais l'adresse.
 * - La suppression par l'équipe efface le compte et ce qui en dépend, comme une suppression par la personne, et laisse
 *   la même trace : entrée « compte.supprimer » au nom de l'équipe, ligne du journal du serveur, reprise par la
 *   réapplication après une restauration.
 * - Elle est refusée hors de l'équipe, pour son propre compte, pour un compte de l'équipe et quand le pseudo retapé ne
 *   correspond pas : rien n'est alors supprimé ni écrit.
 * - La révocation ferme toutes les sessions de tous les comptes, et seulement elles.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import type { Stockage } from '@/lib/serveur/depots';
import { chercherCompte, revoquerToutesLesSessions, supprimerCompteParEquipe } from '@/lib/serveur/equipe';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { ligneSuppression, lireSuppressions } from '@/lib/serveur/journal-suppressions';
import type { SessionStockee, SortieStockee } from '@/lib/serveur/modele';
import { suppressionsDuJournal } from '@/lib/serveur/sauvegarde/suppressions';
import { SAISIE_MAIN, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const MAINTENANT = new Date('2026-12-13T21:00:00.000Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const ADMINISTRATEURS = ['equipe@example.test', 'collegue@example.test'];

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

function session(empreinte: string, usagerId: string): SessionStockee {
  return {
    empreinte,
    usagerId,
    creeLe: '2026-12-13T08:00:00.000Z',
    expireLe: '2027-01-12T08:00:00.000Z',
  };
}

function journalDeTest() {
  const lignes: string[] = [];
  return { lignes, journal: { info: (ligne: string) => lignes.push(ligne) } };
}

export function suiteEquipe(fabrique: FabriqueStockage): void {
  const ouvertes: StockageDeTest[] = [];

  /** Équipe (equipe, collegue), une membre avec une sortie et une session, un autre membre avec une session. */
  async function nouveauStockage(): Promise<Stockage> {
    const base = await fabrique();
    ouvertes.push(base);
    const { stockage } = base;
    await insererUsagers(
      stockage,
      usagerDeTest('equipe'),
      usagerDeTest('collegue'),
      usagerDeTest('enfant', 'test-Enfant'),
      usagerDeTest('autre'),
    );
    await stockage.transaction(async (d) => {
      await d.sorties.inserer(sortie('sortie-enfant', 'enfant'));
      await d.sessions.inserer(session('empreinte-enfant', 'enfant'));
      await d.sessions.inserer(session('empreinte-autre', 'autre'));
    });
    return stockage;
  }

  afterEach(async () => {
    for (const base of ouvertes.splice(0)) await base.fermer();
  });

  describe('équipe : recherche d’un compte', () => {
    it('trouve un pseudo ou une adresse écrits en entier, sans tenir compte des majuscules, et ne renvoie pas l’adresse', async () => {
      const stockage = await nouveauStockage();
      const parPseudo = await chercherCompte(EQUIPE, '  TEST-enfant ', { stockage });
      const parAdresse = await chercherCompte(EQUIPE, 'Enfant@Example.test', { stockage });
      expect(parPseudo).toEqual(parAdresse);
      expect(parPseudo).toEqual({
        id: 'enfant',
        pseudo: 'test-Enfant',
        creeLe: '2026-12-12T15:00:00.000Z',
        pays: 'CA-QC',
        ageMinimum: 14,
        nbSorties: 1,
        estCoach: false,
        estAdministrateur: false,
      });
      expect(JSON.stringify(parPseudo)).not.toContain('example.test');
    });

    it('ne fait aucune recherche partielle et reste réservée à l’équipe', async () => {
      const stockage = await nouveauStockage();
      await expect(chercherCompte(EQUIPE, 'test-enf', { stockage })).rejects.toThrow(
        'Aucun compte ne correspond exactement à cette saisie.',
      );
      await expect(chercherCompte(EQUIPE, 'enfant@example', { stockage })).rejects.toThrow(ErreurMetier);
      await expect(chercherCompte(EQUIPE, '   ', { stockage })).rejects.toThrow('Indiquez le pseudo');
      await expect(chercherCompte({ usagerId: 'autre', estAdmin: false }, 'test-enfant', { stockage })).rejects.toThrow(
        'Accès réservé à l’équipe BENEX ATHLETIC.',
      );
    });

    it('signale un compte de l’équipe', async () => {
      const stockage = await nouveauStockage();
      const compte = await chercherCompte(EQUIPE, 'test-collegue', { stockage, administrateurs: ADMINISTRATEURS });
      expect(compte.estAdministrateur).toBe(true);
    });
  });

  describe('équipe : suppression d’un compte', () => {
    it('efface le compte comme une suppression par la personne et laisse la même trace, au nom de l’équipe', async () => {
      const stockage = await nouveauStockage();
      const { lignes, journal } = journalDeTest();
      const pseudo = await supprimerCompteParEquipe(EQUIPE, 'enfant', ' Test-Enfant ', {
        stockage,
        maintenant: MAINTENANT,
        journal,
        administrateurs: ADMINISTRATEURS,
      });
      expect(pseudo).toBe('test-Enfant');

      const etat = await stockage.lire(async (d) => ({
        usager: await d.usagers.parId('enfant'),
        sorties: await d.sorties.deAuteur('enfant'),
        sessionEnfant: await d.sessions.parEmpreinte('empreinte-enfant'),
        sessionAutre: await d.sessions.parEmpreinte('empreinte-autre'),
        autre: await d.usagers.parId('autre'),
        suppressions: await d.audit.suppressionsDeComptes(),
      }));
      expect(etat.usager).toBeNull();
      expect(etat.sorties).toEqual([]);
      expect(etat.sessionEnfant).toBeNull();
      expect(etat.sessionAutre).not.toBeNull();
      expect(etat.autre).not.toBeNull();

      expect(etat.suppressions).toHaveLength(1);
      const [entree] = etat.suppressions;
      expect(entree).toMatchObject({
        action: 'compte.supprimer',
        acteurId: 'equipe',
        acteurRole: 'administrateur',
        cibleType: 'compte',
        cibleId: 'enfant',
        creeLe: MAINTENANT.toISOString(),
      });
      if (!entree) throw new Error('Entrée absente.');
      // Même ligne qu'une suppression par la personne : la réapplication après une restauration la reprend.
      expect(lignes).toEqual([ligneSuppression(entree)]);
      expect(lireSuppressions(lignes.join('\n')).suppressions).toEqual([
        { evenementId: entree.id, compteId: 'enfant', supprimeLe: MAINTENANT.toISOString() },
      ]);
      expect(await suppressionsDuJournal(stockage)).toEqual([
        { evenementId: entree.id, compteId: 'enfant', supprimeLe: MAINTENANT.toISOString() },
      ]);
      expect(lignes.join('\n')).not.toMatch(/example\.test|test-Enfant/i);
    });

    it('refuse hors de l’équipe, pour son propre compte, pour un compte de l’équipe ou si le pseudo ne correspond pas, sans rien écrire', async () => {
      const stockage = await nouveauStockage();
      const { lignes, journal } = journalDeTest();
      const options = { stockage, maintenant: MAINTENANT, journal, administrateurs: ADMINISTRATEURS };

      await expect(
        supprimerCompteParEquipe({ usagerId: 'autre', estAdmin: false }, 'enfant', 'test-Enfant', options),
      ).rejects.toThrow('Accès réservé à l’équipe BENEX ATHLETIC.');
      await expect(supprimerCompteParEquipe(EQUIPE, 'equipe', 'test-equipe', options)).rejects.toThrow(
        'Pour supprimer votre propre compte',
      );
      await expect(supprimerCompteParEquipe(EQUIPE, 'collegue', 'test-collegue', options)).rejects.toThrow(
        'Ce compte fait partie de l’équipe',
      );
      await expect(supprimerCompteParEquipe(EQUIPE, 'enfant', 'test-autre', options)).rejects.toThrow(
        'Le pseudo retapé ne correspond pas',
      );
      await expect(supprimerCompteParEquipe(EQUIPE, 'absent', 'test-absent', options)).rejects.toThrow(
        'Ce compte n’existe plus.',
      );

      const etat = await stockage.lire(async (d) => ({
        enfant: await d.usagers.parId('enfant'),
        collegue: await d.usagers.parId('collegue'),
        sorties: await d.sorties.deAuteur('enfant'),
        suppressions: await d.audit.suppressionsDeComptes(),
      }));
      expect(etat.enfant).not.toBeNull();
      expect(etat.collegue).not.toBeNull();
      expect(etat.sorties).toHaveLength(1);
      expect(etat.suppressions).toEqual([]);
      expect(lignes).toEqual([]);
    });

    it('une adresse de l’équipe pas encore confirmée ne protège pas le compte qui la porte', async () => {
      const stockage = await nouveauStockage();
      // Quelqu'un a créé un compte avec l'adresse d'un futur membre de l'équipe, sans en recevoir les courriels.
      await insererUsagers(stockage, {
        ...usagerDeTest('intrus'),
        courriel: 'future-equipe@example.test',
        courrielVerifieLe: null,
      });
      const { journal } = journalDeTest();
      const options = {
        stockage,
        maintenant: MAINTENANT,
        journal,
        administrateurs: [...ADMINISTRATEURS, 'future-equipe@example.test'],
      };
      expect((await chercherCompte(EQUIPE, 'future-equipe@example.test', options)).estAdministrateur).toBe(false);
      expect(await supprimerCompteParEquipe(EQUIPE, 'intrus', 'test-intrus', options)).toBe('test-intrus');
      expect(await stockage.lire((d) => d.usagers.parId('intrus'))).toBeNull();
    });
  });

  describe('équipe : révocation de toutes les sessions', () => {
    it('ferme toutes les sessions de tous les comptes, et rien d’autre', async () => {
      const stockage = await nouveauStockage();
      expect(await revoquerToutesLesSessions({ stockage })).toBe(2);
      const etat = await stockage.lire(async (d) => ({
        enfant: await d.sessions.parEmpreinte('empreinte-enfant'),
        autre: await d.sessions.parEmpreinte('empreinte-autre'),
        usagers: await d.usagers.parIds(['equipe', 'collegue', 'enfant', 'autre']),
        sorties: await d.sorties.deAuteur('enfant'),
      }));
      expect(etat.enfant).toBeNull();
      expect(etat.autre).toBeNull();
      expect(etat.usagers).toHaveLength(4);
      expect(etat.sorties).toHaveLength(1);
      expect(await revoquerToutesLesSessions({ stockage })).toBe(0);
    });
  });
}
