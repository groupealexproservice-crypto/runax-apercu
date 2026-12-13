/**
 * Contrat des dépôts (lib/serveur/depots/types.ts) : ce que chaque adaptateur doit faire de la même façon.
 * Joué sur le fichier JSON (tests/unit) et sur PostgreSQL (tests/postgres). Données fictives uniquement.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EvenementAudit } from '@/lib/domain/audit';
import { ErreurConflit, type Stockage } from '@/lib/serveur/depots';
import type {
  AffectationStockee,
  ConsentementStocke,
  CourrielStocke,
  DecisionStockee,
  JetonStocke,
  ProgrammeStocke,
  SignalementStocke,
  SortieStockee,
} from '@/lib/serveur/modele';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const T0 = '2026-12-12T15:00:00.000Z';
const T1 = '2026-12-12T16:00:00.000Z';

function sortie(id: string, auteurId: string, champs: Partial<SortieStockee> = {}): SortieStockee {
  return {
    id,
    auteurId,
    date: '2026-12-12',
    type: 'course',
    titre: `Sortie de test ${id}`,
    distanceM: 5000.5,
    dureeS: 1500,
    deniveleM: null,
    notes: '',
    fcMoyenne: null,
    fcMax: null,
    origine: 'saisie',
    partage: 'membres',
    partageLe: T0,
    bravos: [],
    commentaires: [],
    masquee: false,
    creeLe: T0,
    modifieLe: T0,
    ...champs,
  };
}

function signalement(id: string, parId: string | null, champs: Partial<SignalementStocke> = {}): SignalementStocke {
  const statut = champs.statut ?? 'ouvert';
  return {
    id,
    signaleParId: parId,
    cibleType: 'sortie',
    cibleId: 's1',
    sortieId: 's1',
    motif: 'autre',
    precision: '',
    creeLe: T0,
    statut,
    cibleSupprimee: false,
    fermeLe: statut === 'ouvert' ? null : T1,
    ...champs,
  };
}

function decision(id: string, champs: Partial<DecisionStockee> = {}): DecisionStockee {
  return {
    id,
    signalementId: 'g1',
    cibleType: 'sortie',
    cibleId: 's1',
    sortieId: 's1',
    auteurId: 'athlete',
    regle: 'spam',
    explication: 'Explication de test.',
    decideLe: T0,
    etat: 'en-vigueur',
    leveeLe: null,
    contestation: 'aucune',
    contestationTexte: '',
    contesteLe: null,
    reponse: '',
    reponduLe: null,
    ...champs,
  };
}

function evenement(id: string, creeLe: string): EvenementAudit {
  return {
    id,
    creeLe,
    action: 'contenu.masquer',
    acteurId: 'equipe',
    acteurRole: 'administrateur',
    cibleType: 'sortie',
    cibleId: 's1',
    signalementId: null,
  };
}

function affectation(id: string, athleteId: string, statut: AffectationStockee['statut']): AffectationStockee {
  return {
    id,
    coachId: 'coach',
    athleteId,
    statut,
    proposeeLe: T0,
    proposeeParId: 'equipe',
    repondueLe: null,
    termineeLe: null,
  };
}

function programme(id: string, athleteId: string, statut: ProgrammeStocke['statut']): ProgrammeStocke {
  return {
    id,
    coachId: 'coach',
    athleteId,
    titre: `Programme de test ${id}`,
    contenu: 'Texte de test.',
    statut,
    creeLe: T0,
    modifieLe: T0,
    publieLe: statut === 'publie' ? T0 : null,
  };
}

function jeton(empreinte: string, champs: Partial<JetonStocke> = {}): JetonStocke {
  return {
    empreinte,
    type: 'reinitialisation',
    usagerId: 'coach',
    creeLe: T0,
    expireLe: T1,
    utiliseLe: null,
    ...champs,
  };
}

function courriel(id: string, champs: Partial<CourrielStocke> = {}): CourrielStocke {
  return {
    id,
    modele: 'verification',
    usagerId: 'coach',
    creeLe: T0,
    aEnvoyerLe: T0,
    perimeLe: T1,
    statut: 'en-attente',
    tentatives: 0,
    verrouilleLe: null,
    traiteLe: null,
    erreur: null,
    ...champs,
  };
}

export function suiteContratDepots(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      usagerDeTest('equipe'),
      usagerDeTest('coach'),
      usagerDeTest('athlete'),
      usagerDeTest('autre'),
    );
  });

  afterEach(async () => {
    await base.fermer();
  });

  describe('contrat des dépôts : comptes et sessions', () => {
    it('rend les comptes dans l’ordre d’insertion, en copies', async () => {
      const ids = await stockage.lire(async (d) =>
        (await d.usagers.parIds(['autre', 'equipe', 'absent'])).map((u) => u.id),
      );
      expect(ids).toEqual(['equipe', 'autre']);
      await stockage.lire(async (d) => {
        const lu = await d.usagers.parId('coach');
        if (!lu) throw new Error('compte attendu');
        lu.pseudo = 'modifié en mémoire';
        expect((await d.usagers.parId('coach'))?.pseudo).toBe('test-coach');
      });
      expect(await stockage.lire((d) => d.usagers.parCourriel('athlete@example.test'))).toMatchObject({
        id: 'athlete',
      });
      expect(await stockage.lire((d) => d.usagers.parPseudoNormalise('test-autre'))).toMatchObject({ id: 'autre' });
      expect(await stockage.lire((d) => d.usagers.parId('absent'))).toBeNull();
    });

    it('refuse un courriel ou un pseudo déjà pris par une ErreurConflit nommée', async () => {
      const doublonCourriel = { ...usagerDeTest('nouveau'), courriel: 'coach@example.test' };
      await expect(stockage.transaction((d) => d.usagers.inserer(doublonCourriel))).rejects.toMatchObject({
        name: 'ErreurConflit',
        contrainte: 'usagers_courriel_key',
      });
      await expect(
        stockage.transaction((d) => d.usagers.inserer(usagerDeTest('nouveau', 'TEST-COACH'))),
      ).rejects.toBeInstanceOf(ErreurConflit);
      await expect(
        stockage.transaction((d) =>
          d.usagers.modifierProfil('autre', {
            pseudo: 'test-coach',
            pseudoNormalise: 'test-coach',
            biographie: '',
            profilPublic: false,
          }),
        ),
      ).rejects.toMatchObject({ contrainte: 'usagers_pseudo_normalise_key' });
      expect(await stockage.transaction((d) => d.usagers.verrouiller('coach'))).toBe(true);
      expect(await stockage.transaction((d) => d.usagers.verrouiller('absent'))).toBe(false);
    });

    it('retire les sessions expirées, celle qui expire à l’instant comprise', async () => {
      await stockage.transaction(async (d) => {
        await d.sessions.inserer({ empreinte: 'e1', usagerId: 'coach', creeLe: T0, expireLe: T0 });
        await d.sessions.inserer({ empreinte: 'e2', usagerId: 'coach', creeLe: T0, expireLe: T1 });
        await d.sessions.supprimerExpirees(new Date(T0));
      });
      expect(await stockage.lire((d) => d.sessions.parEmpreinte('e1'))).toBeNull();
      expect(await stockage.lire((d) => d.sessions.parEmpreinte('e2'))).toEqual({
        empreinte: 'e2',
        usagerId: 'coach',
        creeLe: T0,
        expireLe: T1,
      });
    });

    it('une transaction qui échoue n’écrit rien', async () => {
      await expect(
        stockage.transaction(async (d) => {
          await d.usagers.supprimer('autre');
          await d.sessions.inserer({ empreinte: 'e3', usagerId: 'coach', creeLe: T0, expireLe: T1 });
          throw new Error('échec volontaire');
        }),
      ).rejects.toThrow('échec volontaire');
      expect(await stockage.lire((d) => d.usagers.parId('autre'))).not.toBeNull();
      expect(await stockage.lire((d) => d.sessions.parEmpreinte('e3'))).toBeNull();
    });
  });

  describe('contrat des dépôts : sorties, bravos et commentaires', () => {
    it('rend une sortie complète, valeurs et ordre compris', async () => {
      const complete = sortie('s1', 'coach', {
        deniveleM: 12.5,
        bravos: ['athlete', 'autre'],
        commentaires: [
          { id: 'c1', auteurId: 'athlete', texte: 'Premier', creeLe: T0, masque: false },
          { id: 'c2', auteurId: 'autre', texte: 'Second', creeLe: T1, masque: true },
        ],
      });
      await stockage.transaction((d) => d.sorties.inserer(complete));
      expect(await stockage.lire((d) => d.sorties.parId('s1'))).toEqual(complete);
    });

    it('un bravo ne compte qu’une fois ; bravo ou commentaire sur une sortie absente : sans effet', async () => {
      await stockage.transaction(async (d) => {
        await d.sorties.inserer(sortie('s1', 'coach'));
        await d.sorties.ajouterBravo('s1', 'athlete');
        await d.sorties.ajouterBravo('s1', 'athlete');
        await d.sorties.ajouterBravo('absente', 'athlete');
        await d.sorties.ajouterCommentaire('absente', {
          id: 'c9',
          auteurId: 'athlete',
          texte: 'Perdu',
          creeLe: T0,
          masque: false,
        });
      });
      expect((await stockage.lire((d) => d.sorties.parId('s1')))?.bravos).toEqual(['athlete']);
      expect(await stockage.lire((d) => d.sorties.parId('absente'))).toBeNull();
    });

    it('filtre les sorties partagées, commentées et saluées, et retire les réactions d’une personne', async () => {
      await stockage.transaction(async (d) => {
        await d.sorties.inserer(sortie('s1', 'coach'));
        await d.sorties.inserer(sortie('s2', 'coach', { partage: 'prive', partageLe: null }));
        await d.sorties.inserer(sortie('s3', 'autre', { masquee: true }));
        await d.sorties.ajouterBravo('s2', 'athlete');
        await d.sorties.ajouterCommentaire('s3', {
          id: 'c1',
          auteurId: 'athlete',
          texte: 'Bravo',
          creeLe: T0,
          masque: false,
        });
      });
      const ids = (liste: SortieStockee[]) => liste.map((s) => s.id);
      expect(ids(await stockage.lire((d) => d.sorties.partagees()))).toEqual(['s1']);
      expect(ids(await stockage.lire((d) => d.sorties.salueesPar('athlete')))).toEqual(['s2']);
      expect(ids(await stockage.lire((d) => d.sorties.commenteesPar('athlete')))).toEqual(['s3']);
      expect(ids(await stockage.lire((d) => d.sorties.deAuteur('coach')))).toEqual(['s1', 's2']);

      await stockage.transaction((d) => d.sorties.retirerReactionsDe('athlete'));
      expect(await stockage.lire((d) => d.sorties.salueesPar('athlete'))).toEqual([]);
      expect(await stockage.lire((d) => d.sorties.commenteesPar('athlete'))).toEqual([]);
    });

    it('modifie, partage, masque et supprime une sortie et ses commentaires', async () => {
      await stockage.transaction(async (d) => {
        await d.sorties.inserer(sortie('s1', 'coach'));
        await d.sorties.ajouterCommentaire('s1', {
          id: 'c1',
          auteurId: 'athlete',
          texte: 'Bravo',
          creeLe: T0,
          masque: false,
        });
        await d.sorties.modifier('s1', {
          date: '2026-12-11',
          type: 'trail',
          titre: 'Titre modifié',
          distanceM: 10000,
          dureeS: 3600,
          deniveleM: 250,
          notes: 'Notes de test',
          modifieLe: T1,
        });
        await d.sorties.definirPartage('s1', 'prive', null);
        await d.sorties.definirMasquee('s1', true);
        await d.sorties.definirCommentaireMasque('s1', 'c1', true);
      });
      expect(await stockage.lire((d) => d.sorties.parId('s1'))).toMatchObject({
        date: '2026-12-11',
        type: 'trail',
        titre: 'Titre modifié',
        deniveleM: 250,
        partage: 'prive',
        partageLe: null,
        masquee: true,
        modifieLe: T1,
        commentaires: [{ id: 'c1', masque: true }],
      });
      await stockage.transaction((d) => d.sorties.supprimerCommentaire('s1', 'c1'));
      expect((await stockage.lire((d) => d.sorties.parId('s1')))?.commentaires).toEqual([]);
      await stockage.transaction((d) => d.sorties.supprimer('s1'));
      expect(await stockage.lire((d) => d.sorties.parId('s1'))).toBeNull();
    });
  });

  describe('contrat des dépôts : blocages, signalements et trace d’équipe', () => {
    it('un blocage ne s’enregistre qu’une fois et se retrouve des deux côtés', async () => {
      await stockage.transaction(async (d) => {
        await d.blocages.inserer({ auteurId: 'athlete', cibleId: 'autre', creeLe: T0 });
        await d.blocages.inserer({ auteurId: 'athlete', cibleId: 'autre', creeLe: T1 });
      });
      expect(await stockage.lire((d) => d.blocages.impliquant('autre'))).toEqual([
        { auteurId: 'athlete', cibleId: 'autre', creeLe: T0 },
      ]);
      expect(await stockage.lire((d) => d.blocages.existe('autre', 'athlete'))).toBe(false);
      await stockage.transaction((d) => d.blocages.supprimerImpliquant('autre'));
      expect(await stockage.lire((d) => d.blocages.deAuteur('athlete'))).toEqual([]);
    });

    it('un seul signalement ouvert par personne et par cible ; un auteur absent n’est pas dédoublonné', async () => {
      const resultats = await stockage.transaction(async (d) => [
        await d.signalements.insererSiNouveau(signalement('g1', 'athlete')),
        await d.signalements.insererSiNouveau(signalement('g2', 'athlete')),
        await d.signalements.insererSiNouveau(signalement('g3', null)),
        await d.signalements.insererSiNouveau(signalement('g4', null)),
      ]);
      expect(resultats).toEqual([true, false, true, true]);
      await stockage.transaction((d) => d.signalements.fermer('g1', 'classe', T1));
      expect(await stockage.transaction((d) => d.signalements.insererSiNouveau(signalement('g5', 'athlete')))).toBe(
        true,
      );
      expect((await stockage.lire((d) => d.signalements.tous())).map((g) => g.id)).toEqual(['g1', 'g3', 'g4', 'g5']);
      expect(await stockage.lire((d) => d.signalements.parId('g1'))).toMatchObject({ statut: 'classe', fermeLe: T1 });
    });

    it('ferme un signalement une seule fois, et tous les signalements ouverts d’un même contenu', async () => {
      const T2 = '2026-12-12T17:00:00.000Z';
      await stockage.transaction(async (d) => {
        await d.signalements.insererSiNouveau(signalement('g1', 'athlete'));
        await d.signalements.insererSiNouveau(signalement('g2', 'autre'));
        await d.signalements.insererSiNouveau(signalement('g3', 'coach', { statut: 'classe' }));
        await d.signalements.insererSiNouveau(signalement('g4', 'coach', { cibleId: 's2', sortieId: 's2' }));
        await d.signalements.insererSiNouveau(
          signalement('g5', 'coach', { cibleType: 'commentaire', cibleId: 's1', sortieId: 's9' }),
        );
      });
      await stockage.transaction((d) => d.signalements.fermer('g1', 'classe', T1));
      // Déjà fermé : ni l'état ni la date ne changent.
      await stockage.transaction((d) => d.signalements.fermer('g1', 'traite', T2));
      expect(await stockage.lire((d) => d.signalements.parId('g1'))).toMatchObject({ statut: 'classe', fermeLe: T1 });
      expect(await stockage.transaction((d) => d.signalements.fermerOuvertsSur('sortie', 's1', 'traite', T2))).toBe(1);
      const apres = await stockage.lire((d) => d.signalements.tous());
      expect(apres.map((g) => [g.id, g.statut, g.fermeLe])).toEqual([
        ['g1', 'classe', T1],
        ['g2', 'traite', T2],
        ['g3', 'classe', T1],
        ['g4', 'ouvert', null],
        ['g5', 'ouvert', null],
      ]);
    });

    it('repère les sorties signalées, par elles-mêmes ou par un commentaire, et marque les cibles disparues', async () => {
      await stockage.transaction(async (d) => {
        await d.signalements.insererSiNouveau(signalement('g1', 'athlete', { cibleId: 's1', sortieId: 's1' }));
        await d.signalements.insererSiNouveau(
          signalement('g2', 'athlete', { cibleType: 'commentaire', cibleId: 'c7', sortieId: 's2' }),
        );
        await d.signalements.insererSiNouveau(
          signalement('g3', 'autre', { cibleId: 's3', sortieId: 's3', statut: 'classe' }),
        );
      });
      const signalees = await stockage.lire((d) => d.signalements.sortiesSignalees(['s1', 's2', 's3', 's4']));
      expect([...signalees].sort()).toEqual(['s1', 's2']);
      await stockage.transaction((d) => d.signalements.marquerCiblesSupprimees({ commentaires: ['c7'] }));
      expect((await stockage.lire((d) => d.signalements.parId('g2')))?.cibleSupprimee).toBe(true);
      expect((await stockage.lire((d) => d.signalements.parId('g1')))?.cibleSupprimee).toBe(false);
    });

    it('rend la trace du plus récent au plus ancien ; à horodatage égal, le dernier ajouté d’abord', async () => {
      await stockage.transaction(async (d) => {
        await d.audit.inserer(evenement('ancien', T0));
        await d.audit.inserer(evenement('recent', T1));
        await d.audit.inserer(evenement('meme-instant', T0));
      });
      expect((await stockage.lire((d) => d.audit.recents(10))).map((e) => e.id)).toEqual([
        'recent',
        'meme-instant',
        'ancien',
      ]);
      expect(await stockage.lire((d) => d.audit.recents(1))).toEqual([evenement('recent', T1)]);
    });
  });

  describe('contrat des dépôts : plans, coachs, affectations et programmes', () => {
    it('garde le contenu d’un plan à l’identique et compte les plans d’une personne', async () => {
      const plan = { exemple: true, semaines: [{ numero: 1, seances: [{ jour: 1, duree: 45.5 }] }], z: null };
      await stockage.transaction(async (d) => {
        await d.plans.inserer({
          id: 'p1',
          usagerId: 'athlete',
          creeLe: T0,
          titre: 'Plan de test',
          plan: plan as never,
        });
        await d.plans.inserer({
          id: 'p2',
          usagerId: 'athlete',
          creeLe: T1,
          titre: 'Plan de test 2',
          plan: plan as never,
        });
      });
      const lus = await stockage.lire((d) => d.plans.de('athlete'));
      expect(lus.map((p) => p.id)).toEqual(['p1', 'p2']);
      expect(JSON.stringify(lus[0]?.plan)).toBe(JSON.stringify(plan));
      expect(await stockage.lire((d) => d.plans.compterDe('athlete'))).toBe(2);
      await stockage.transaction((d) => d.plans.supprimerDe('athlete'));
      expect(await stockage.lire((d) => d.plans.compterDe('athlete'))).toBe(0);
    });

    it('le rôle coach ne s’accorde qu’une fois', async () => {
      const coach = { usagerId: 'coach', accordeLe: T0, accordeParId: 'equipe' };
      expect(await stockage.transaction((d) => d.coachs.inserer(coach))).toBe(true);
      expect(await stockage.transaction((d) => d.coachs.inserer({ ...coach, accordeLe: T1 }))).toBe(false);
      expect(await stockage.lire((d) => d.coachs.tous())).toEqual([coach]);
    });

    it('une athlète n’a qu’une affectation ouverte, à l’insertion comme à la modification', async () => {
      await stockage.transaction((d) => d.affectations.inserer(affectation('a1', 'athlete', 'proposee')));
      await expect(
        stockage.transaction((d) => d.affectations.inserer(affectation('a2', 'athlete', 'active'))),
      ).rejects.toMatchObject({ contrainte: 'affectations_une_ouverte_par_athlete' });
      await stockage.transaction(async (d) => {
        await d.affectations.modifier('a1', { statut: 'terminee', termineeLe: T1 });
        await d.affectations.inserer(affectation('a3', 'athlete', 'proposee'));
      });
      await expect(
        stockage.transaction((d) => d.affectations.modifier('a1', { statut: 'active' })),
      ).rejects.toBeInstanceOf(ErreurConflit);
      expect(await stockage.lire((d) => d.affectations.parId('a1'))).toMatchObject({
        statut: 'terminee',
        termineeLe: T1,
      });
      expect((await stockage.lire((d) => d.affectations.impliquant('coach'))).map((a) => a.id)).toEqual(['a1', 'a3']);
    });

    it('archive seulement les programmes publiés de la paire', async () => {
      await stockage.transaction(async (d) => {
        await d.programmes.inserer(programme('p1', 'athlete', 'publie'));
        await d.programmes.inserer(programme('p2', 'athlete', 'brouillon'));
        await d.programmes.inserer(programme('p3', 'autre', 'publie'));
        await d.programmes.archiverPubliesDePaire('coach', 'athlete', T1);
      });
      const statuts = (await stockage.lire((d) => d.programmes.deCoach('coach'))).map((p) => [
        p.id,
        p.statut,
        p.modifieLe,
      ]);
      expect(statuts).toEqual([
        ['p1', 'archive', T1],
        ['p2', 'brouillon', T0],
        ['p3', 'publie', T0],
      ]);
      await stockage.transaction((d) => d.programmes.supprimerImpliquant('athlete'));
      expect((await stockage.lire((d) => d.programmes.impliquant('coach'))).map((p) => p.id)).toEqual(['p3']);
    });
  });

  describe('contrat des dépôts : jetons et file des courriels', () => {
    it('garde un jeton à l’identique, le marque utilisé et retire seulement les inutilisés du type demandé', async () => {
      await stockage.transaction(async (d) => {
        await d.jetons.inserer(jeton('j1'));
        await d.jetons.inserer(jeton('j2'));
        await d.jetons.inserer(jeton('j3', { type: 'verification' }));
        await d.jetons.inserer(jeton('j4', { usagerId: 'autre' }));
        await d.jetons.marquerUtilise('j1', T1);
      });
      expect(await stockage.lire((d) => d.jetons.parEmpreinte('j1'))).toEqual(jeton('j1', { utiliseLe: T1 }));
      await stockage.transaction((d) => d.jetons.supprimerNonUtilises('coach', 'reinitialisation'));
      // Lectures l'une après l'autre : une connexion PostgreSQL ne traite qu'une requête à la fois.
      const restants = await stockage.lire(async (d) => {
        const lus: (string | undefined)[] = [];
        for (const e of ['j1', 'j2', 'j3', 'j4']) lus.push((await d.jetons.parEmpreinte(e))?.empreinte);
        return lus;
      });
      expect(restants).toEqual(['j1', undefined, 'j3', 'j4']);
      await stockage.transaction((d) => d.jetons.supprimer('j3'));
      await stockage.transaction((d) => d.jetons.supprimerDe('autre'));
      expect(await stockage.lire((d) => d.jetons.parEmpreinte('j3'))).toBeNull();
      expect(await stockage.lire((d) => d.jetons.parEmpreinte('j4'))).toBeNull();
      expect(await stockage.lire((d) => d.jetons.parEmpreinte('absent'))).toBeNull();
    });

    it('purge les jetons expirés avant la date donnée, utilisés ou non, et rend leur nombre', async () => {
      await stockage.transaction(async (d) => {
        // Une expiration suit toujours la création (contrainte du schéma PostgreSQL).
        const avant = '2026-12-12T14:00:00.000Z';
        await d.jetons.inserer(jeton('vieux', { creeLe: avant, expireLe: T0 }));
        await d.jetons.inserer(jeton('vieux-utilise', { creeLe: avant, expireLe: T0, utiliseLe: T0 }));
        await d.jetons.inserer(jeton('a-l-instant', { expireLe: T1 }));
      });
      expect(await stockage.transaction((d) => d.jetons.purgerExpires(new Date(T1)))).toBe(2);
      expect(await stockage.lire((d) => d.jetons.parEmpreinte('a-l-instant'))).not.toBeNull();
    });

    it('rend le prochain message dû : en attente et échu, ou repris après interruption ; le plus ancien d’abord', async () => {
      await stockage.transaction(async (d) => {
        await d.courriels.inserer(courriel('futur', { aEnvoyerLe: T1 }));
        await d.courriels.inserer(courriel('second', { aEnvoyerLe: T0 }));
        await d.courriels.inserer(courriel('premier', { aEnvoyerLe: '2026-12-12T14:00:00.000Z' }));
        await d.courriels.inserer(courriel('envoye', { statut: 'envoye', traiteLe: T0 }));
      });
      const prochain = (maintenant: string, reprise: string) =>
        stockage.transaction(async (d) => (await d.courriels.prochain(new Date(maintenant), new Date(reprise)))?.id);
      expect(await prochain(T0, '2026-12-12T00:00:00.000Z')).toBe('premier');
      await stockage.transaction((d) => d.courriels.modifier('premier', { statut: 'en-cours', verrouilleLe: T0 }));
      expect(await prochain(T0, '2026-12-12T00:00:00.000Z')).toBe('second');
      await stockage.transaction((d) => d.courriels.modifier('second', { statut: 'annule', traiteLe: T0 }));
      // « premier » est en cours depuis T0 : repris seulement si la limite de reprise atteint T0.
      expect(await prochain(T0, '2026-12-12T00:00:00.000Z')).toBeUndefined();
      expect(await prochain(T0, T0)).toBe('premier');
      await stockage.transaction((d) => d.courriels.modifier('premier', { statut: 'envoye', traiteLe: T1 }));
      expect(await prochain(T1, '2026-12-12T00:00:00.000Z')).toBe('futur');
    });

    it('modifie seulement les champs donnés, compte par compte, modèle et statut, et purge les messages traités', async () => {
      await stockage.transaction(async (d) => {
        await d.courriels.inserer(courriel('c1'));
        await d.courriels.inserer(courriel('c2', { modele: 'reinitialisation', creeLe: T1 }));
        await d.courriels.inserer(
          courriel('c3', { usagerId: 'autre', statut: 'echec', traiteLe: T0, erreur: 'refus' }),
        );
        await d.courriels.modifier('c1', { statut: 'envoye', tentatives: 1, traiteLe: T0 });
      });
      expect(await stockage.lire((d) => d.courriels.parId('c1'))).toEqual(
        courriel('c1', { statut: 'envoye', tentatives: 1, traiteLe: T0 }),
      );
      expect(await stockage.lire((d) => d.courriels.compterDepuis('coach', 'reinitialisation', new Date(T1)))).toBe(1);
      expect(await stockage.lire((d) => d.courriels.compterDepuis('coach', 'verification', new Date(T1)))).toBe(0);
      expect((await stockage.lire((d) => d.courriels.de('coach'))).map((c) => c.id)).toEqual(['c1', 'c2']);
      expect(await stockage.lire((d) => d.courriels.compterParStatut())).toEqual({
        'en-attente': 1,
        'en-cours': 0,
        envoye: 1,
        echec: 1,
        annule: 0,
      });
      // Traités avant T1 : c1 et c3 ; c2 attend encore et reste.
      expect(await stockage.transaction((d) => d.courriels.purgerTraites(new Date(T1)))).toBe(2);
      expect((await stockage.lire((d) => d.courriels.de('coach'))).map((c) => c.id)).toEqual(['c2']);
      await stockage.transaction((d) => d.courriels.supprimerDe('coach'));
      expect(await stockage.lire((d) => d.courriels.parId('c2'))).toBeNull();
    });

    it('marque l’adresse confirmée, change le mot de passe et la langue', async () => {
      await stockage.transaction(async (d) => {
        await d.usagers.inserer({ ...usagerDeTest('nouveau'), courrielVerifieLe: null });
        await d.usagers.marquerCourrielVerifie('nouveau', T1);
        await d.usagers.modifierMotDePasse('nouveau', 'empreinte-de-test');
        await d.usagers.modifierLangue('nouveau', 'en');
      });
      expect(await stockage.lire((d) => d.usagers.parId('nouveau'))).toMatchObject({
        courrielVerifieLe: T1,
        motDePasse: 'empreinte-de-test',
        langue: 'en',
      });
    });

    it('enregistre un nouvel accord à la politique sans toucher au reste du compte ni aux autres comptes', async () => {
      await stockage.transaction(async (d) => {
        await d.usagers.inserer({
          ...usagerDeTest('politique-ancienne'),
          politiqueVersion: '2026-01-01',
          consentementLe: T0,
        });
        await d.usagers.inserer({
          ...usagerDeTest('politique-autre'),
          politiqueVersion: '2026-01-01',
          consentementLe: T0,
        });
      });
      const avant = await stockage.lire((d) => d.usagers.parId('politique-ancienne'));
      await stockage.transaction((d) => d.usagers.accepterPolitique('politique-ancienne', '2026-12-13', T1));
      expect(await stockage.lire((d) => d.usagers.parId('politique-ancienne'))).toEqual({
        ...avant,
        politiqueVersion: '2026-12-13',
        consentementLe: T1,
      });
      expect(await stockage.lire((d) => d.usagers.parId('politique-autre'))).toMatchObject({
        politiqueVersion: '2026-01-01',
        consentementLe: T0,
      });
      // Un compte absent : rien ne se passe, aucune erreur.
      await stockage.transaction((d) => d.usagers.accepterPolitique('absent', '2026-12-13', T1));
      expect(await stockage.lire((d) => d.usagers.parId('absent'))).toBeNull();
    });
  });

  describe('contrat des dépôts : conformité (pays, âge, consentements, fréquence cardiaque)', () => {
    function consentement(id: string, champs: Partial<ConsentementStocke> = {}): ConsentementStocke {
      return {
        id,
        usagerId: 'athlete',
        type: 'sante',
        version: '2026-12-13',
        accordeLe: T0,
        retireLe: null,
        ...champs,
      };
    }

    it('relit le pays et l’âge minimal du compte, et un compte antérieur sans pays', async () => {
      await stockage.transaction(async (d) => {
        await d.usagers.inserer({ ...usagerDeTest('france'), pays: 'FR', ageMinimum: 15 });
        await d.usagers.inserer({ ...usagerDeTest('ancien'), pays: null, ageMinimum: 14 });
      });
      expect(await stockage.lire((d) => d.usagers.parId('france'))).toMatchObject({ pays: 'FR', ageMinimum: 15 });
      expect(await stockage.lire((d) => d.usagers.parId('ancien'))).toMatchObject({ pays: null, ageMinimum: 14 });
    });

    it('garde l’historique des accords, n’admet qu’un accord actif par type et retire sans effacer', async () => {
      await stockage.transaction(async (d) => {
        await d.consentements.inserer(consentement('k1'));
        await d.consentements.inserer(consentement('k2', { type: 'avertissement-coaching' }));
        await d.consentements.inserer(consentement('k0', { usagerId: 'autre' }));
      });
      await expect(stockage.transaction((d) => d.consentements.inserer(consentement('k3')))).rejects.toMatchObject({
        name: 'ErreurConflit',
        contrainte: 'consentements_actif_unique',
      });
      expect(await stockage.transaction((d) => d.consentements.retirer('athlete', 'sante', T1))).toBe(1);
      expect(await stockage.transaction((d) => d.consentements.retirer('athlete', 'sante', T1))).toBe(0);
      // Après le retrait, un nouvel accord est admis : l'ancien reste, daté de son retrait.
      await stockage.transaction((d) => d.consentements.inserer(consentement('k4', { accordeLe: T1 })));
      expect(await stockage.lire((d) => d.consentements.de('athlete'))).toEqual([
        consentement('k1', { retireLe: T1 }),
        consentement('k2', { type: 'avertissement-coaching' }),
        consentement('k4', { accordeLe: T1 }),
      ]);
      await stockage.transaction((d) => d.consentements.supprimerDe('athlete'));
      expect(await stockage.lire((d) => d.consentements.de('athlete'))).toEqual([]);
      expect(await stockage.lire((d) => d.consentements.de('autre'))).toHaveLength(1);
    });

    it('relit la fréquence cardiaque d’une sortie et l’efface pour une seule autrice', async () => {
      await stockage.transaction(async (d) => {
        await d.sorties.inserer(sortie('s1', 'athlete', { fcMoyenne: 148, fcMax: 181, origine: 'fichier' }));
        await d.sorties.inserer(sortie('s2', 'athlete', { fcMoyenne: 139, fcMax: null, origine: 'fichier' }));
        await d.sorties.inserer(sortie('s3', 'autre', { fcMoyenne: 150, fcMax: 170, origine: 'fichier' }));
      });
      expect(await stockage.lire((d) => d.sorties.parId('s1'))).toMatchObject({ fcMoyenne: 148, fcMax: 181 });
      await stockage.transaction((d) => d.sorties.effacerDonneesSante('athlete'));
      const apres = await stockage.lire((d) => d.sorties.parIds(['s1', 's2', 's3']));
      expect(apres.map((s) => [s.id, s.fcMoyenne, s.fcMax])).toEqual([
        ['s1', null, null],
        ['s2', null, null],
        ['s3', 150, 170],
      ]);
    });
  });

  describe('contrat des dépôts : décisions de modération (C2)', () => {
    it('relit une décision, n’en admet qu’une en vigueur par contenu et suit sa contestation', async () => {
      await stockage.transaction(async (d) => {
        await d.decisions.inserer(decision('x1'));
        await d.decisions.inserer(decision('x2', { cibleType: 'commentaire', cibleId: 'c1', auteurId: 'autre' }));
        // Une décision levée sur le même contenu reste admise.
        await d.decisions.inserer(decision('x0', { etat: 'levee', leveeLe: T1 }));
      });
      await expect(stockage.transaction((d) => d.decisions.inserer(decision('x3')))).rejects.toMatchObject({
        name: 'ErreurConflit',
        contrainte: 'decisions_une_en_vigueur_par_cible',
      });
      expect(await stockage.lire((d) => d.decisions.parId('x1'))).toEqual(decision('x1'));
      expect(await stockage.lire((d) => d.decisions.parId('absente'))).toBeNull();
      expect((await stockage.lire((d) => d.decisions.deAuteur('athlete'))).map((x) => x.id)).toEqual(['x1', 'x0']);
      expect((await stockage.lire((d) => d.decisions.enVigueurSur('sortie', 's1')))?.id).toBe('x1');
      expect(await stockage.lire((d) => d.decisions.enVigueurSur('sortie', 's2'))).toBeNull();

      await stockage.transaction((d) =>
        d.decisions.modifier('x1', {
          contestation: 'ouverte',
          contestationTexte: 'Contestation de test.',
          contesteLe: T1,
        }),
      );
      expect(await stockage.lire((d) => d.decisions.parId('x1'))).toEqual(
        decision('x1', { contestation: 'ouverte', contestationTexte: 'Contestation de test.', contesteLe: T1 }),
      );
      await stockage.transaction((d) =>
        d.decisions.modifier('x1', {
          contestation: 'acceptee',
          reponse: 'Réponse de test.',
          reponduLe: T1,
          etat: 'levee',
          leveeLe: T1,
        }),
      );
      expect(await stockage.lire((d) => d.decisions.enVigueurSur('sortie', 's1'))).toBeNull();
      // Le contenu rétabli peut faire l'objet d'une nouvelle décision.
      await stockage.transaction((d) => d.decisions.inserer(decision('x4', { decideLe: T1 })));
      expect((await stockage.lire((d) => d.decisions.enVigueurSur('sortie', 's1')))?.id).toBe('x4');
    });

    it('rend les contestations ouvertes de la plus ancienne à la plus récente, et retire celles d’une autrice', async () => {
      const T2 = '2026-12-12T17:00:00.000Z';
      const ouverte = (id: string, cibleId: string, contesteLe: string, auteurId = 'athlete') =>
        decision(id, {
          cibleId,
          sortieId: cibleId,
          auteurId,
          contestation: 'ouverte',
          contestationTexte: 'Contestation de test.',
          contesteLe,
        });
      await stockage.transaction(async (d) => {
        await d.decisions.inserer(ouverte('x1', 's1', T2));
        await d.decisions.inserer(ouverte('x2', 's2', T1, 'autre'));
        await d.decisions.inserer(ouverte('x3', 's3', T1));
        await d.decisions.inserer(decision('x4', { cibleId: 's4', sortieId: 's4' }));
      });
      expect((await stockage.lire((d) => d.decisions.contestationsOuvertes())).map((x) => x.id)).toEqual([
        'x2',
        'x3',
        'x1',
      ]);
      await stockage.transaction((d) => d.decisions.supprimerDeAuteur('athlete'));
      expect(await stockage.lire((d) => d.decisions.deAuteur('athlete'))).toEqual([]);
      expect((await stockage.lire((d) => d.decisions.deAuteur('autre'))).map((x) => x.id)).toEqual(['x2']);
    });
  });

  describe('contrat des dépôts : durées de conservation (C3)', () => {
    it('purge les signalements fermés avant la date donnée, jamais un signalement ouvert, et rend leur nombre', async () => {
      const T2 = '2026-12-12T17:00:00.000Z';
      await stockage.transaction(async (d) => {
        await d.signalements.insererSiNouveau(signalement('g1', 'athlete'));
        await d.signalements.insererSiNouveau(signalement('g2', 'autre', { statut: 'classe', fermeLe: T0 }));
        await d.signalements.insererSiNouveau(signalement('g3', 'coach', { statut: 'traite', fermeLe: T1 }));
      });
      // Fermé à l'instant même de la limite : gardé.
      expect(await stockage.transaction((d) => d.signalements.purgerFermesAvant(new Date(T1)))).toBe(1);
      expect((await stockage.lire((d) => d.signalements.tous())).map((g) => g.id)).toEqual(['g1', 'g3']);
      expect(await stockage.transaction((d) => d.signalements.purgerFermesAvant(new Date(T2)))).toBe(1);
      expect((await stockage.lire((d) => d.signalements.tous())).map((g) => g.id)).toEqual(['g1']);
    });

    it('purge les décisions levées avant la date donnée, sauf si leur contestation attend une réponse', async () => {
      const contestee = {
        contestation: 'ouverte' as const,
        contestationTexte: 'Contestation de test.',
        contesteLe: T0,
      };
      await stockage.transaction(async (d) => {
        await d.decisions.inserer(decision('x1'));
        await d.decisions.inserer(decision('x2', { cibleId: 's2', sortieId: 's2', etat: 'levee', leveeLe: T0 }));
        await d.decisions.inserer(
          decision('x3', { cibleId: 's3', sortieId: 's3', etat: 'levee', leveeLe: T0, ...contestee }),
        );
        await d.decisions.inserer(decision('x4', { cibleId: 's4', sortieId: 's4', etat: 'levee', leveeLe: T1 }));
      });
      expect(await stockage.transaction((d) => d.decisions.purgerLeveesAvant(new Date(T1)))).toBe(1);
      expect((await stockage.lire((d) => d.decisions.deAuteur('athlete'))).map((x) => x.id)).toEqual([
        'x1',
        'x3',
        'x4',
      ]);
    });

    it('rend les suppressions de comptes de la plus ancienne à la plus récente, et purge le journal avant une date', async () => {
      const supprime = (compte: string, creeLe: string): EvenementAudit => ({
        id: `suppression-${compte}`,
        creeLe,
        action: 'compte.supprimer',
        acteurId: compte,
        acteurRole: 'membre',
        cibleType: 'compte',
        cibleId: compte,
        signalementId: null,
      });
      await stockage.transaction(async (d) => {
        await d.audit.inserer(supprime('c2', T1));
        await d.audit.inserer(evenement('masquage', T0));
        await d.audit.inserer(supprime('c1', T0));
        await d.audit.inserer(supprime('c3', T1));
      });
      // À horodatage égal, le premier ajouté d'abord.
      expect(await stockage.lire((d) => d.audit.suppressionsDeComptes())).toEqual([
        supprime('c1', T0),
        supprime('c2', T1),
        supprime('c3', T1),
      ]);
      expect(await stockage.transaction((d) => d.audit.purgerAvant(new Date(T1)))).toBe(2);
      expect((await stockage.lire((d) => d.audit.recents(10))).map((e) => e.id)).toEqual([
        'suppression-c3',
        'suppression-c2',
      ]);
    });
  });
}
