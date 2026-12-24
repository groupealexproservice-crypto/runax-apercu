/**
 * Écritures simultanées, jouées sur chaque adaptateur de stockage. Le fichier JSON sérialise ses transactions dans le
 * processus ; PostgreSQL les exécute vraiment en parallèle, sur plusieurs connexions. Dans les deux cas, chaque règle
 * doit tenir : limite de plans, une affectation ouverte par athlète, comptes uniques, versions de programme,
 * un signalement ouvert par personne et par contenu, une seule mesure pour des signalements traités en même temps sur
 * un profil. Un refus est toujours le message habituel, jamais une erreur de la base.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { LIMITE_PLANS_PAR_COMPTE } from '@/lib/domain/plans-enregistres';
import {
  accorderRoleCoach,
  enregistrerProgramme,
  modifierProgramme,
  proposerAffectation,
  repondreAProposition,
} from '@/lib/serveur/coaching';
import { signaler, traiterSignalement } from '@/lib/serveur/communaute';
import { creerCompte } from '@/lib/serveur/comptes';
import { creerEnvoiMemoire } from '@/lib/serveur/courriel/memoire';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import type { SortieStockee } from '@/lib/serveur/modele';
import { traiterFileCourriels } from '@/lib/serveur/file-courriels';
import { dupliquerPlanDe, enregistrerPlanPour, plansDe } from '@/lib/serveur/plans-enregistres';
import { demanderReinitialisation, LIMITE_PAR_HEURE } from '@/lib/serveur/securite-compte';
import { PARAMETRES } from './plans-enregistres';
import {
  SAISIE_MAIN,
  insererUsagers,
  QUEBEC,
  usagerDeTest,
  type FabriqueStockage,
  type StockageDeTest,
} from './stockages';

const MAINTENANT = new Date('2026-12-12T15:00:00Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
/** Mot de passe des comptes de test créés ici : fictif, jamais réutilisé ailleurs. */
const MOT_DE_PASSE_TEST = 'mot-de-passe-de-test-fictif';
const REFUS_COMPTE = 'Impossible de créer ce compte.';

/** Lance les appels en même temps et sépare les réussites des refus. */
async function enParallele<T>(nombre: number, appel: (indice: number) => Promise<T>) {
  const resultats = await Promise.allSettled(Array.from({ length: nombre }, (_, indice) => appel(indice)));
  return {
    reussis: resultats.filter((r): r is PromiseFulfilledResult<Awaited<T>> => r.status === 'fulfilled'),
    refus: resultats.filter((r): r is PromiseRejectedResult => r.status === 'rejected').map((r) => r.reason as unknown),
  };
}

/** Chaque refus est une erreur métier portant le message attendu. */
function verifierRefus(refus: unknown[], message: string | RegExp): void {
  for (const erreur of refus) {
    expect(erreur).toBeInstanceOf(ErreurMetier);
    if (typeof message === 'string') expect((erreur as Error).message).toContain(message);
    else expect((erreur as Error).message).toMatch(message);
  }
}

function sortiePartagee(id: string, auteurId: string): SortieStockee {
  const instant = MAINTENANT.toISOString();
  return {
    id,
    auteurId,
    date: '2026-12-12',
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
    partageLe: instant,
    bravos: [],
    commentaires: [],
    masquee: false,
    creeLe: instant,
    modifieLe: instant,
  };
}

export function suiteConcurrence(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;

  function options() {
    return { stockage, maintenant: MAINTENANT };
  }

  /**
   * Ouvre d'avance une connexion par appel simultané (PostgreSQL). Sans cela, le premier appel peut se terminer avant
   * que les suivants aient obtenu leur connexion : aucune écriture ne serait réellement en concurrence et le test
   * passerait même sans verrou. Sans effet sur le fichier JSON.
   */
  async function prechauffer(nombre: number): Promise<void> {
    await Promise.all(Array.from({ length: nombre }, () => stockage.lire((d) => d.usagers.parId('aucun'))));
  }

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
  });

  afterEach(async () => {
    await base.fermer();
  });

  describe('écritures simultanées', () => {
    it('la limite de plans tient sous des enregistrements et des copies simultanés', async () => {
      await insererUsagers(stockage, usagerDeTest('a'));
      const premier = await enregistrerPlanPour('a', PARAMETRES, options());
      for (let i = 1; i < LIMITE_PLANS_PAR_COMPTE - 2; i++) await enregistrerPlanPour('a', PARAMETRES, options());

      await prechauffer(6);
      const { reussis, refus } = await enParallele(6, (i) =>
        i % 2 === 0 ? enregistrerPlanPour('a', PARAMETRES, options()) : dupliquerPlanDe('a', premier.id, options()),
      );

      expect(reussis).toHaveLength(2);
      expect(refus).toHaveLength(4);
      verifierRefus(refus, `Vous avez déjà ${LIMITE_PLANS_PAR_COMPTE} plans enregistrés.`);
      expect(await plansDe('a', options())).toHaveLength(LIMITE_PLANS_PAR_COMPTE);
    });

    it('une seule affectation ouverte par athlète, même si plusieurs coachs sont proposés en même temps', async () => {
      const coachs = ['coach1', 'coach2', 'coach3', 'coach4'];
      await insererUsagers(
        stockage,
        usagerDeTest('equipe'),
        usagerDeTest('athlete'),
        ...coachs.map((c) => usagerDeTest(c)),
      );
      for (const coach of coachs) await accorderRoleCoach(EQUIPE, `test-${coach}`, options());

      await prechauffer(coachs.length);
      const { reussis, refus } = await enParallele(coachs.length, (i) =>
        proposerAffectation(EQUIPE, { coachPseudo: `test-${coachs[i]}`, athletePseudo: 'test-athlete' }, options()),
      );

      expect(reussis).toHaveLength(1);
      verifierRefus(refus, 'Cette personne a déjà un coach ou une proposition en attente.');
      const ouvertes = (await stockage.lire((d) => d.affectations.deAthlete('athlete'))).filter(
        (a) => a.statut === 'proposee' || a.statut === 'active',
      );
      expect(ouvertes).toHaveLength(1);
    });

    it('deux inscriptions simultanées avec le même courriel : une seule réussit, avec le refus habituel', async () => {
      await prechauffer(3);
      const { reussis, refus } = await enParallele(3, (i) =>
        creerCompte(
          {
            pseudo: `test-inscription-${i}`,
            courriel: 'inscription@example.test',
            motDePasse: MOT_DE_PASSE_TEST,
            ...QUEBEC,
          },
          options(),
        ),
      );

      expect(reussis).toHaveLength(1);
      verifierRefus(refus, REFUS_COMPTE);
      const compte = await stockage.lire((d) => d.usagers.parCourriel('inscription@example.test'));
      expect(compte?.id).toBe(reussis[0]?.value.usagerId);
    });

    it('deux inscriptions simultanées avec le même pseudo, à la casse près : une seule réussit', async () => {
      const pseudos = ['test-pareil', 'Test-Pareil', 'TEST-PAREIL'];
      await prechauffer(pseudos.length);
      const { reussis, refus } = await enParallele(pseudos.length, (i) =>
        creerCompte(
          { pseudo: pseudos[i] ?? '', courriel: `pareil-${i}@example.test`, motDePasse: MOT_DE_PASSE_TEST, ...QUEBEC },
          options(),
        ),
      );

      expect(reussis).toHaveLength(1);
      verifierRefus(refus, REFUS_COMPTE);
      expect(await stockage.lire((d) => d.usagers.parPseudoNormalise('test-pareil'))).not.toBeNull();
    });

    it('deux modifications simultanées d’un programme partant de la même version : une seule est enregistrée', async () => {
      await insererUsagers(stockage, usagerDeTest('equipe'), usagerDeTest('coach'), usagerDeTest('athlete'));
      await accorderRoleCoach(EQUIPE, 'test-coach', options());
      await proposerAffectation(EQUIPE, { coachPseudo: 'test-coach', athletePseudo: 'test-athlete' }, options());
      const affectationId = (await stockage.lire((d) => d.affectations.toutes()))[0]?.id ?? '';
      await repondreAProposition('athlete', affectationId, true, { ...options(), avertissementLu: true });
      const champs = { titre: 'Programme de test', contenu: 'Texte de test, sans valeur réelle.' };
      const programmeId = await enregistrerProgramme('coach', affectationId, champs, options());
      const versionLue = (await stockage.lire((d) => d.programmes.parId(programmeId)))?.modifieLe ?? '';

      await prechauffer(3);
      const { reussis, refus } = await enParallele(3, (i) =>
        modifierProgramme('coach', programmeId, { ...champs, titre: `Onglet ${i}`, versionLue }, options()),
      );

      expect(reussis).toHaveLength(1);
      verifierRefus(refus, /modifié entre-temps/);
      const programme = await stockage.lire((d) => d.programmes.parId(programmeId));
      expect(programme?.modifieLe).toBe(reussis[0]?.value);
    });

    it('des signalements simultanés identiques ne créent qu’un signalement ouvert', async () => {
      await insererUsagers(stockage, usagerDeTest('auteur'), usagerDeTest('lecteur'));
      await stockage.transaction((d) => d.sorties.inserer(sortiePartagee('s1', 'auteur')));
      const lecteur: Vue = { usagerId: 'lecteur', estAdmin: false };

      await prechauffer(4);
      const { reussis, refus } = await enParallele(4, () =>
        signaler(lecteur, { type: 'sortie', id: 's1', sortieId: null }, 'spam', '', options()),
      );

      expect(refus).toEqual([]);
      expect(reussis.map((r) => r.value).sort()).toEqual(['deja', 'deja', 'deja', 'envoye']);
      const signalements = await stockage.lire((d) => d.signalements.envoyesPar('lecteur'));
      expect(signalements.filter((s) => s.statut === 'ouvert')).toHaveLength(1);
    });

    it('deux mesures simultanées sur deux signalements du même profil : une seule décision, l’autre est refusée', async () => {
      const presentation = 'Présentation de test à retirer.';
      await insererUsagers(
        stockage,
        usagerDeTest('equipe'),
        { ...usagerDeTest('visee'), profilPublic: true, biographie: presentation },
        usagerDeTest('lecteur-1'),
        usagerDeTest('lecteur-2'),
      );
      for (const lecteur of ['lecteur-1', 'lecteur-2']) {
        const vue: Vue = { usagerId: lecteur, estAdmin: false };
        await signaler(vue, { type: 'membre', id: 'visee', sortieId: null }, 'harcelement', '', options());
      }
      const ids = (await stockage.lire((d) => d.signalements.tous())).map((g) => g.id);
      expect(ids).toHaveLength(2);
      const motifs = {
        regle: 'respect',
        explication: 'Texte de test : le pseudo et la présentation visent un autre membre.',
        mesures: { pseudo: true, presentation: true },
      };

      await prechauffer(2);
      const { reussis, refus } = await enParallele(2, (indice) =>
        traiterSignalement(EQUIPE, ids[indice] ?? '', 'masquer', motifs, options()),
      );

      expect(reussis).toHaveLength(1);
      verifierRefus(refus, 'Ce signalement est déjà traité');
      const decisions = await stockage.lire((d) => d.decisions.deAuteur('visee'));
      expect(decisions).toHaveLength(1);
      // Le pseudo retiré est celui d'origine, jamais un pseudo neutre attribué par l'autre décision.
      expect(decisions[0]).toMatchObject({ ancienPseudo: 'test-visee', anciennePresentation: presentation });
      const visee = await stockage.lire((d) => d.usagers.parId('visee'));
      expect(visee).toMatchObject({ pseudo: decisions[0]?.pseudoAttribue, biographie: '' });
      const signalements = await stockage.lire((d) => d.signalements.tous());
      expect(signalements.map((g) => g.statut)).toEqual(['traite', 'traite']);
    });

    it('deux tâches d’envoi simultanées n’envoient chaque message qu’une fois', async () => {
      const nombre = 6;
      for (let i = 0; i < nombre; i++) {
        await creerCompte(
          { pseudo: `test-file-${i}`, courriel: `file-${i}@example.test`, motDePasse: MOT_DE_PASSE_TEST, ...QUEBEC },
          options(),
        );
      }
      const envoi = creerEnvoiMemoire();
      const journal = { info: () => {}, warn: () => {} };
      const tache = () =>
        traiterFileCourriels({
          stockage,
          envoi,
          adresseSite: 'https://www.runax.example',
          horloge: () => MAINTENANT,
          journal,
        });

      await prechauffer(2);
      const bilans = await Promise.all([tache(), tache()]);

      expect(bilans.reduce((somme, b) => somme + b.envoyes, 0)).toBe(nombre);
      const destinataires = envoi.messages.map((m) => m.a).sort();
      expect(destinataires).toEqual(Array.from({ length: nombre }, (_, i) => `file-${i}@example.test`).sort());
      const statuts = await stockage.lire((d) => d.courriels.compterParStatut());
      expect(statuts).toMatchObject({ envoye: nombre, 'en-attente': 0, 'en-cours': 0 });
    });

    it('des demandes de lien simultanées respectent la limite par compte', async () => {
      await creerCompte(
        { pseudo: 'test-rafale', courriel: 'rafale@example.test', motDePasse: MOT_DE_PASSE_TEST, ...QUEBEC },
        options(),
      );
      await prechauffer(6);
      const { refus } = await enParallele(6, () => demanderReinitialisation('rafale@example.test', options()));

      expect(refus).toEqual([]);
      const usager = await stockage.lire((d) => d.usagers.parCourriel('rafale@example.test'));
      const liens = await stockage.lire((d) =>
        d.courriels.compterDepuis(usager?.id ?? '', 'reinitialisation', new Date(MAINTENANT.getTime() - 1000)),
      );
      expect(liens).toBe(LIMITE_PAR_HEURE.reinitialisation);
    });
  });
}
