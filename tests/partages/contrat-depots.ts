/**
 * Contrat des dépôts (lib/serveur/depots/types.ts) : ce que chaque adaptateur doit faire de la même façon.
 * Joué sur le fichier JSON (tests/unit) et sur PostgreSQL (tests/postgres). Données fictives uniquement.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EvenementAudit } from '@/lib/domain/audit';
import { RUBRIQUES_AVIS, type ContenuAvis } from '@/lib/domain/avis-incident';
import { ErreurConflit, type Stockage } from '@/lib/serveur/depots';
import type {
  AffectationStockee,
  AlerteSuiviStockee,
  AvisIncidentStocke,
  ConsentementStocke,
  CourrielStocke,
  DecisionStockee,
  JetonStocke,
  ProgrammeStocke,
  SignalementStocke,
  SortieStockee,
  SyntheseHebdoStockee,
} from '@/lib/serveur/modele';
import { SAISIE_MAIN, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const T0 = '2026-12-12T15:00:00.000Z';
const T1 = '2026-12-12T16:00:00.000Z';

function sortie(id: string, auteurId: string, champs: Partial<SortieStockee> = {}): SortieStockee {
  return {
    id,
    auteurId,
    date: '2026-12-12',
    type: 'course',
    ...SAISIE_MAIN,
    titre: `Sortie de test ${id}`,
    distanceM: 5000.5,
    dureeS: 1500,
    deniveleM: null,
    notes: '',
    ressenti: '',
    rpe: null,
    traceGps: null,
    traceMasquee: false,
    fcMoyenne: null,
    fcMax: null,
    cadenceMoyenne: null,
    empreinteFichier: null,
    tours: null,
    passages: null,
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
    pseudoRemplace: false,
    ancienPseudo: '',
    pseudoAttribue: '',
    presentationRetiree: false,
    anciennePresentation: '',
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
    courrielARetablir: null,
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
    destinataire: null,
    avisId: null,
    ...champs,
  };
}

const CONTENU_AVIS: ContenuAvis = {
  fr: Object.fromEntries(RUBRIQUES_AVIS.map((r) => [r, `Texte de test, ${r}.`])) as ContenuAvis['fr'],
  en: Object.fromEntries(RUBRIQUES_AVIS.map((r) => [r, `Test text, ${r}.`])) as ContenuAvis['en'],
};

function avis(id: string, champs: Partial<AvisIncidentStocke> = {}): AvisIncidentStocke {
  return {
    id,
    creeLe: T0,
    statut: 'brouillon',
    cible: 'choisis',
    destinataires: ['coach', 'athlete'],
    contenu: CONTENU_AVIS,
    envoyeLe: null,
    nombre: null,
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
          { id: 'c1', auteurId: 'athlete', texte: 'Premier', creeLe: T0, masque: false, suspenduLe: null },
          { id: 'c2', auteurId: 'autre', texte: 'Second', creeLe: T1, masque: true, suspenduLe: T1 },
        ],
        affectationId: 'suivi-1',
        accordsNotes: { ressenti: 'accord-1', notes: null },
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
          suspenduLe: null,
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
          suspenduLe: null,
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
          suspenduLe: null,
        });
        await d.sorties.modifier('s1', {
          date: '2026-12-11',
          debutLe: T0,
          fuseau: 'America/Montreal',
          type: 'trail',
          sport: 'marche',
          terrain: 'sentier',
          titre: 'Titre modifié',
          distanceM: 10000,
          dureeS: 3600,
          deniveleM: 250,
          notes: 'Notes de test',
          ressenti: 'Jambes lourdes',
          rpe: 7,
          versionSource: null,
          chiffresCorriges: false,
          modifieLe: T1,
        });
        await d.sorties.definirPartage('s1', 'prive', null);
        await d.sorties.definirMasquee('s1', true);
        await d.sorties.definirCommentaireMasque('s1', 'c1', true);
      });
      expect(await stockage.lire((d) => d.sorties.parId('s1'))).toMatchObject({
        date: '2026-12-11',
        debutLe: T0,
        fuseau: 'America/Montreal',
        type: 'trail',
        sport: 'marche',
        terrain: 'sentier',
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

    it('suspend tous les commentaires ; remet ou efface ceux d’une seule personne, sur toutes les sorties', async () => {
      const T2 = '2026-12-12T17:00:00.000Z';
      const ecrit = (id: string, auteurId: string, suspenduLe: string | null) => {
        return { id, auteurId, texte: 'Texte de test', creeLe: T0, masque: id === 'c2', suspenduLe };
      };
      await stockage.transaction(async (d) => {
        const commentaires = [ecrit('c1', 'athlete', null), ecrit('c2', 'athlete', T0), ecrit('c3', 'autre', null)];
        await d.sorties.inserer(sortie('s1', 'coach', { commentaires }));
        await d.sorties.inserer(sortie('s2', 'coach', { commentaires: [ecrit('c4', 'athlete', null)] }));
      });
      const etat = () =>
        stockage.lire(async (d) =>
          (await d.sorties.deAuteur('coach')).flatMap((s) =>
            s.commentaires.map((c) => `${c.id} ${c.suspenduLe ?? 'en place'}${c.masque ? ' masqué' : ''}`),
          ),
        );
      const comptes = () =>
        stockage.lire(async (d) => [
          await d.sorties.compterCommentaires({ suspendus: true, auteurId: 'athlete' }),
          await d.sorties.compterCommentaires({ suspendus: false, auteurId: 'athlete' }),
          await d.sorties.compterCommentaires({ suspendus: true }),
          await d.sorties.compterCommentaires({ suspendus: false }),
        ]);
      expect(await comptes()).toEqual([1, 2, 1, 3]);
      expect(await stockage.transaction((d) => d.sorties.suspendreCommentaires(T1))).toBe(3);
      expect(await stockage.transaction((d) => d.sorties.suspendreCommentaires(T2))).toBe(0);
      expect(await comptes()).toEqual([3, 0, 4, 0]);
      expect(await etat()).toEqual([`c1 ${T1}`, `c2 ${T0} masqué`, `c3 ${T1}`, `c4 ${T1}`]);

      expect(await stockage.transaction((d) => d.sorties.remettreCommentairesDe('athlete'))).toBe(3);
      expect(await stockage.transaction((d) => d.sorties.remettreCommentairesDe('athlete'))).toBe(0);
      expect(await etat()).toEqual(['c1 en place', 'c2 en place masqué', `c3 ${T1}`, 'c4 en place']);

      expect(await stockage.transaction((d) => d.sorties.supprimerCommentairesSuspendusDe('athlete'))).toEqual([]);
      expect(await stockage.transaction((d) => d.sorties.suspendreCommentaires(T2))).toBe(3);
      await stockage.transaction((d) => d.sorties.ajouterCommentaire('s1', ecrit('c5', 'athlete', null)));
      const effaces = await stockage.transaction((d) => d.sorties.supprimerCommentairesSuspendusDe('athlete'));
      expect(effaces.sort()).toEqual(['c1', 'c2', 'c4']);
      expect(await etat()).toEqual([`c3 ${T1}`, 'c5 en place']);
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
      const commentaires = (ids: string[]) => stockage.lire((d) => d.signalements.commentairesSignales(ids));
      expect([...(await commentaires(['c7', 'c8', 's1']))]).toEqual(['c7']);
      expect((await commentaires([])).size).toBe(0);
      await stockage.transaction((d) => d.signalements.fermer('g2', 'classe', T1));
      expect((await commentaires(['c7'])).size).toBe(0);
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

    it('garde l’adresse d’un lien de rétablissement et ne retire, sur demande, que les liens inutilisés créés après un instant', async () => {
      const T2 = '2026-12-12T17:00:00.000Z';
      const retablissement = (empreinte: string, adresse: string, champs: Partial<JetonStocke> = {}) =>
        jeton(empreinte, { type: 'retablissement-adresse', courrielARetablir: adresse, expireLe: T2, ...champs });
      await stockage.transaction(async (d) => {
        await d.jetons.inserer(retablissement('r1', 'coach-1@example.test'));
        await d.jetons.inserer(retablissement('r2', 'coach-2@example.test', { creeLe: T1 }));
        await d.jetons.inserer(
          retablissement('r3', 'coach-3@example.test', { creeLe: '2026-12-12T16:30:00.000Z', utiliseLe: T2 }),
        );
        await d.jetons.inserer(jeton('autre-type', { creeLe: T1, expireLe: T2 }));
      });
      expect(await stockage.lire((d) => d.jetons.parEmpreinte('r1'))).toEqual(
        retablissement('r1', 'coach-1@example.test'),
      );
      expect((await stockage.lire((d) => d.jetons.de('coach'))).map((j) => j.empreinte)).toEqual([
        'r1',
        'autre-type',
        'r2',
        'r3',
      ]);
      // r1 est créé à T0, pas après ; r3 a déjà servi ; le jeton d'un autre type reste.
      await stockage.transaction((d) => d.jetons.supprimerNonUtilises('coach', 'retablissement-adresse', T0));
      expect((await stockage.lire((d) => d.jetons.de('coach'))).map((j) => j.empreinte)).toEqual([
        'r1',
        'autre-type',
        'r3',
      ]);
      expect(await stockage.lire((d) => d.jetons.de('athlete'))).toEqual([]);
    });

    it('réserve une adresse tant qu’un lien de rétablissement inutilisé et pas encore expiré la porte', async () => {
      const T2 = '2026-12-12T17:00:00.000Z';
      const adresse = 'ancienne@example.test';
      await stockage.transaction(async (d) => {
        await d.jetons.inserer(
          jeton('valable', { type: 'retablissement-adresse', courrielARetablir: adresse, expireLe: T2 }),
        );
        await d.jetons.inserer(
          jeton('deja-utilise', {
            type: 'retablissement-adresse',
            usagerId: 'athlete',
            courrielARetablir: adresse,
            expireLe: T2,
            utiliseLe: T1,
          }),
        );
        await d.jetons.inserer(
          jeton('autre-adresse', {
            type: 'retablissement-adresse',
            usagerId: 'autre',
            courrielARetablir: 'autre-ancienne@example.test',
            expireLe: T2,
          }),
        );
      });
      const reservations = (courriel: string, instant: string) =>
        stockage.lire((d) => d.jetons.reservations(courriel, new Date(instant)));
      expect(await reservations(adresse, T1)).toEqual(['coach']);
      // Expiré à l'instant même : plus de réservation.
      expect(await reservations(adresse, T2)).toEqual([]);
      expect(await reservations('inconnue@example.test', T1)).toEqual([]);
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

    it('garde une nouvelle adresse en attente, la retire, puis remplace l’adresse du compte et la confirme', async () => {
      await stockage.transaction((d) => d.usagers.definirCourrielEnAttente('coach', 'coach-nouvelle@example.test', T0));
      expect(await stockage.lire((d) => d.usagers.parId('coach'))).toMatchObject({
        courriel: 'coach@example.test',
        courrielEnAttente: 'coach-nouvelle@example.test',
        courrielEnAttenteLe: T0,
      });
      // L'adresse en attente n'est pas l'adresse du compte : aucune recherche ne la trouve.
      expect(await stockage.lire((d) => d.usagers.parCourriel('coach-nouvelle@example.test'))).toBeNull();
      await stockage.transaction((d) => d.usagers.definirCourrielEnAttente('coach', null, null));
      expect(await stockage.lire((d) => d.usagers.parId('coach'))).toMatchObject({
        courrielEnAttente: null,
        courrielEnAttenteLe: null,
      });

      await stockage.transaction(async (d) => {
        await d.usagers.definirCourrielEnAttente('coach', 'coach-nouvelle@example.test', T0);
        await d.usagers.remplacerCourriel('coach', 'coach-nouvelle@example.test', T1);
      });
      expect(await stockage.lire((d) => d.usagers.parId('coach'))).toMatchObject({
        courriel: 'coach-nouvelle@example.test',
        courrielVerifieLe: T1,
        courrielEnAttente: null,
        courrielEnAttenteLe: null,
      });
      expect(await stockage.lire((d) => d.usagers.parCourriel('coach-nouvelle@example.test'))).toMatchObject({
        id: 'coach',
      });
    });

    it('refuse de remplacer l’adresse par celle d’un autre compte, sans rien écrire', async () => {
      await expect(
        stockage.transaction((d) => d.usagers.remplacerCourriel('coach', 'athlete@example.test', T1)),
      ).rejects.toMatchObject({ name: 'ErreurConflit', contrainte: 'usagers_courriel_key' });
      expect(await stockage.lire((d) => d.usagers.parId('coach'))).toMatchObject({ courriel: 'coach@example.test' });
    });

    it('purge les nouvelles adresses demandées avant la date donnée et rend leur nombre', async () => {
      await stockage.transaction(async (d) => {
        await d.usagers.definirCourrielEnAttente('coach', 'coach-ancienne-demande@example.test', T0);
        await d.usagers.definirCourrielEnAttente('athlete', 'athlete-recente@example.test', T1);
      });
      expect(await stockage.transaction((d) => d.usagers.purgerCourrielsEnAttente(new Date(T1)))).toBe(1);
      expect(await stockage.lire((d) => d.usagers.parId('coach'))).toMatchObject({ courrielEnAttente: null });
      expect(await stockage.lire((d) => d.usagers.parId('athlete'))).toMatchObject({
        courrielEnAttente: 'athlete-recente@example.test',
        courrielEnAttenteLe: T1,
      });
    });

    it('garde l’ancienne adresse de l’avis de changement, et l’efface sur demande', async () => {
      await stockage.transaction((d) =>
        d.courriels.inserer(courriel('avis', { modele: 'adresse-modifiee', destinataire: 'coach-avant@example.test' })),
      );
      expect(await stockage.lire((d) => d.courriels.parId('avis'))).toEqual(
        courriel('avis', { modele: 'adresse-modifiee', destinataire: 'coach-avant@example.test' }),
      );
      // Tant que l'avis attend son envoi, l'ancienne adresse reste réservée au compte ; pas l'adresse remplacée par un
      // rétablissement, que garde l'autre avis.
      await stockage.transaction((d) =>
        d.courriels.inserer(
          courriel('retablie', {
            modele: 'adresse-retablie',
            usagerId: 'athlete',
            destinataire: 'athlete-remplacee@example.test',
          }),
        ),
      );
      const avis = (adresse: string) => stockage.lire((d) => d.courriels.avisDeChangementVers(adresse));
      expect(await avis('coach-avant@example.test')).toEqual(['coach']);
      expect(await avis('athlete-remplacee@example.test')).toEqual([]);
      await stockage.transaction((d) =>
        d.courriels.modifier('avis', { statut: 'envoye', traiteLe: T1, destinataire: null }),
      );
      expect(await stockage.lire((d) => d.courriels.parId('avis'))).toMatchObject({
        statut: 'envoye',
        destinataire: null,
      });
      expect(await avis('coach-avant@example.test')).toEqual([]);
    });
  });

  describe('contrat des dépôts : conformité (pays, âge, consentements, fréquence cardiaque)', () => {
    function consentement(id: string, champs: Partial<ConsentementStocke> = {}): ConsentementStocke {
      return {
        id,
        usagerId: 'athlete',
        type: 'sante',
        version: '2026-12-13',
        langue: 'fr',
        accordeLe: T0,
        retireLe: null,
        causeFin: null,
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
        // Langue du texte lu (migration 0018) : relue telle qu'écrite.
        await d.consentements.inserer(consentement('k2', { type: 'avertissement-coaching', langue: 'en' }));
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
        consentement('k2', { type: 'avertissement-coaching', langue: 'en' }),
        consentement('k4', { accordeLe: T1 }),
      ]);
      await stockage.transaction((d) => d.consentements.supprimerDe('athlete'));
      expect(await stockage.lire((d) => d.consentements.de('athlete'))).toEqual([]);
      expect(await stockage.lire((d) => d.consentements.de('autre'))).toHaveLength(1);
    });

    it('relit la fréquence cardiaque d’une sortie et l’efface pour une seule autrice', async () => {
      await stockage.transaction(async (d) => {
        await d.sorties.inserer(
          sortie('s1', 'athlete', {
            fcMoyenne: 148,
            fcMax: 181,
            origine: 'fichier',
            tours: { v: 1, items: [{ distanceM: 1000, dureeS: 300, fcMoyenne: 150, cadence: 170 }] },
          }),
        );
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
      expect(apres.find((s) => s.id === 's1')?.tours?.items[0]?.fcMoyenne).toBeNull();
      expect(apres.find((s) => s.id === 's1')?.tours?.items[0]?.cadence).toBe(170);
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

    it('admet plusieurs décisions en vigueur sur un profil et rend les pseudos qu’elles retirent', async () => {
      const surProfil = (id: string, champs: Partial<DecisionStockee> = {}) =>
        decision(id, {
          cibleType: 'membre',
          cibleId: 'athlete',
          sortieId: null,
          pseudoRemplace: true,
          ancienPseudo: `test-ancien-${id}`,
          pseudoAttribue: `membre-00000${id.slice(-1)}`,
          ...champs,
        });
      const presentationSeule = {
        pseudoRemplace: false,
        ancienPseudo: '',
        pseudoAttribue: '',
        presentationRetiree: true,
        anciennePresentation: 'Présentation de test.',
      };
      await stockage.transaction(async (d) => {
        await d.decisions.inserer(surProfil('p1'));
        await d.decisions.inserer(surProfil('p2', { decideLe: T1 }));
        await d.decisions.inserer(surProfil('p3', presentationSeule));
        // Levée après une contestation acceptée : son pseudo n'est plus retiré.
        await d.decisions.inserer(surProfil('p4', { etat: 'levee', leveeLe: T1, ancienPseudo: '' }));
        await d.decisions.inserer(surProfil('p5', { auteurId: 'autre', cibleId: 'autre' }));
      });
      expect(await stockage.lire((d) => d.decisions.parId('p3'))).toEqual(surProfil('p3', presentationSeule));
      expect((await stockage.lire((d) => d.decisions.pseudosRetires())).sort()).toEqual([
        'test-ancien-p1',
        'test-ancien-p2',
        'test-ancien-p5',
      ]);
      // La plus ancienne des décisions en vigueur sur le profil.
      expect((await stockage.lire((d) => d.decisions.enVigueurSur('membre', 'athlete')))?.id).toBe('p1');

      // La réponse à une contestation efface ce qui était gardé : la présentation, et le pseudo si elle est acceptée.
      await stockage.transaction(async (d) => {
        await d.decisions.modifier('p3', { anciennePresentation: '' });
        await d.decisions.modifier('p1', { etat: 'levee', leveeLe: T1, ancienPseudo: '' });
      });
      expect(await stockage.lire((d) => d.decisions.parId('p3'))).toEqual(
        surProfil('p3', { ...presentationSeule, anciennePresentation: '' }),
      );
      expect((await stockage.lire((d) => d.decisions.pseudosRetires())).sort()).toEqual([
        'test-ancien-p2',
        'test-ancien-p5',
      ]);
      expect((await stockage.lire((d) => d.decisions.enVigueurSur('membre', 'athlete')))?.id).toBe('p2');
      await stockage.transaction((d) => d.decisions.supprimerDeAuteur('athlete'));
      expect(await stockage.lire((d) => d.decisions.pseudosRetires())).toEqual(['test-ancien-p5']);
    });

    it('efface les présentations retirées sans contestation avant la date donnée, et rend leur nombre', async () => {
      const retiree = (id: string, decideLe: string, champs: Partial<DecisionStockee> = {}) =>
        decision(id, {
          cibleType: 'membre',
          cibleId: id === 'q3' ? 'autre' : 'athlete',
          auteurId: id === 'q3' ? 'autre' : 'athlete',
          sortieId: null,
          presentationRetiree: true,
          anciennePresentation: `Présentation de test ${id}.`,
          decideLe,
          ...champs,
        });
      await stockage.transaction(async (d) => {
        await d.decisions.inserer(retiree('q1', T0));
        // Décidée à l'instant même de la limite : gardée.
        await d.decisions.inserer(retiree('q2', T1));
        await d.decisions.inserer(
          retiree('q3', T0, { contestation: 'ouverte', contestationTexte: 'Contestation de test.', contesteLe: T1 }),
        );
        await d.decisions.inserer(retiree('q4', T0, { anciennePresentation: '' }));
      });
      expect(await stockage.transaction((d) => d.decisions.effacerPresentationsNonContesteesAvant(new Date(T1)))).toBe(
        1,
      );
      const textes = async () =>
        Object.fromEntries(
          (await Promise.all(['q1', 'q2', 'q3', 'q4'].map((id) => stockage.lire((d) => d.decisions.parId(id))))).map(
            (x) => [x?.id, x?.anciennePresentation],
          ),
        );
      expect(await textes()).toEqual({
        q1: '',
        q2: 'Présentation de test q2.',
        q3: 'Présentation de test q3.',
        q4: '',
      });
      // Une seconde passe ne trouve plus rien ; la décision et son état restent.
      expect(await stockage.transaction((d) => d.decisions.effacerPresentationsNonContesteesAvant(new Date(T1)))).toBe(
        0,
      );
      expect(await stockage.lire((d) => d.decisions.parId('q1'))).toMatchObject({
        etat: 'en-vigueur',
        presentationRetiree: true,
      });
    });
  });

  describe('contrat des dépôts : clubs, challenges et événements', () => {
    const REGLAGES = { acces: 'membres', publication: 'equipe', fuseau: 'America/Montreal' } as const;
    const HORS_CLUB = { clubId: null, heure: null, fuseau: 'America/Montreal', annuleLe: null, rappeleLe: null };

    /** Le club k1 et son challenge réservé h1, un challenge libre h2 et un événement e1, créés par le coach. */
    async function remplir(): Promise<void> {
      const contenu = { description: '', createurId: 'coach', creeLe: T0, masque: false };
      const periode = { debut: '2026-12-01', fin: '2026-12-31' };
      await stockage.transaction(async (d) => {
        await d.social.insererClub({ id: 'k1', nom: 'Club de test', ...contenu, ...REGLAGES, slug: 'club-de-test' });
        // Un challenge réservé ne garde que des membres du club : le fichier JSON l'applique à chaque lecture.
        await d.social.ajouterMembre({ clubId: 'k1', usagerId: 'coach', role: 'admin', rejointLe: T0, avis: true });
        await d.social.ajouterMembre({ clubId: 'k1', usagerId: 'athlete', role: 'membre', rejointLe: T0, avis: true });
        await d.social.insererChallenge({ id: 'h1', clubId: 'k1', titre: 'Challenge du club', ...periode, ...contenu });
        await d.social.insererChallenge({ id: 'h2', clubId: null, titre: 'Challenge libre', ...periode, ...contenu });
        await d.social.insererEvenement({
          id: 'e1',
          titre: 'Course de test',
          lieu: 'Lieu de test',
          debutLe: '2026-12-31',
          ...contenu,
          ...HORS_CLUB,
        });
        for (const [challengeId, usagerId] of [
          ['h1', 'coach'],
          ['h1', 'athlete'],
          ['h2', 'athlete'],
        ] as const) {
          await d.social.ajouterParticipantChallenge({ challengeId, usagerId, rejointLe: T1 });
        }
        const inscription = { evenementId: 'e1', usagerId: 'athlete', rejointLe: T1, reponse: 'oui' as const };
        await d.social.ajouterParticipantEvenement(inscription);
      });
    }

    /** Sortie du club k1, proposée par le coach ; le coach y va, l'athlète hésite. */
    async function sortieDuClub(id: string, debutLe: string): Promise<void> {
      await stockage.transaction(async (d) => {
        await d.social.insererEvenement({
          ...HORS_CLUB,
          id,
          titre: 'Sortie de test',
          lieu: 'Lieu de test',
          debutLe,
          description: '',
          createurId: 'coach',
          creeLe: T0,
          masque: false,
          clubId: 'k1',
          heure: '09:00',
        });
        for (const [usagerId, reponse] of [
          ['coach', 'oui'],
          ['athlete', 'peut-etre'],
        ] as const) {
          await d.social.ajouterParticipantEvenement({ evenementId: id, usagerId, rejointLe: T1, reponse });
        }
      });
    }

    it('un club se lit par son adresse, unique ; ses réglages et ses membres se modifient un à un', async () => {
      await remplir();
      const double = {
        ...{ id: 'k2', nom: 'Autre club', description: '', createurId: 'coach', creeLe: T0, masque: false },
        ...REGLAGES,
        slug: 'club-de-test',
      };
      await expect(stockage.transaction((d) => d.social.insererClub(double))).rejects.toMatchObject({
        contrainte: 'clubs_slug_key',
      });
      const reglages = { nom: 'Club réglé', description: 'Texte.', acces: 'prive', publication: 'membres' } as const;
      await stockage.transaction(async (d) => {
        await d.social.modifierClub('k1', { ...reglages, fuseau: 'Europe/Paris' });
        await d.social.modifierMembre('k1', 'athlete', { avis: false });
        await d.social.modifierMembre('k1', 'athlete', { role: 'animateur' });
      });
      await stockage.lire(async (d) => {
        const club = { id: 'k1', slug: 'club-de-test', ...reglages, fuseau: 'Europe/Paris' };
        expect(await d.social.clubParSlug('club-de-test')).toMatchObject(club);
        expect(await d.social.clubParSlug('inconnu')).toBeNull();
        expect(await d.social.membre('k1', 'athlete')).toMatchObject({ role: 'animateur', avis: false });
        expect(await d.social.membre('k1', 'coach')).toMatchObject({ role: 'admin', avis: true });
        expect([...(await d.social.effectifs())]).toEqual([['k1', 2]]);
      });
    });

    it('une sortie de club garde son heure ; ses rappels, ses réponses et leur échéance se retrouvent', async () => {
      await remplir();
      await sortieDuClub('e2', '2026-12-20');
      await sortieDuClub('e3', '2026-12-22');
      const ids = (liste: { id: string }[]) => liste.map((x) => x.id);
      await stockage.lire(async (d) => {
        expect(ids(await d.social.evenementsDuClub('k1'))).toEqual(['e2', 'e3']);
        // Bornes comprises, et jamais un événement ouvert.
        expect(ids(await d.social.sortiesARappeler('2026-12-20', '2026-12-31'))).toEqual(['e2', 'e3']);
        expect(ids(await d.social.sortiesARappeler('2026-12-21', '2026-12-22'))).toEqual(['e3']);
      });
      await stockage.transaction(async (d) => {
        await d.social.modifierEvenement('e2', { rappeleLe: T1 });
        await d.social.modifierEvenement('e3', { annuleLe: T1, heure: '10:30' });
        expect(await d.social.modifierReponse('e2', 'athlete', 'non')).toBe(true);
        expect(await d.social.modifierReponse('e2', 'autre', 'non')).toBe(false);
      });
      await stockage.lire(async (d) => {
        expect(await d.social.sortiesARappeler('2026-12-01', '2026-12-31')).toEqual([]);
        expect(await d.social.evenement('e2')).toMatchObject({ rappeleLe: T1, annuleLe: null, heure: '09:00' });
        expect(await d.social.evenement('e3')).toMatchObject({ rappeleLe: null, annuleLe: T1, heure: '10:30' });
        expect((await d.social.participantsEvenement('e2')).map((x) => x.reponse)).toEqual(['oui', 'non']);
      });
      // Une valeur vide s'écrit : une nouvelle heure mérite un nouveau rappel.
      await stockage.transaction((d) => d.social.modifierEvenement('e2', { rappeleLe: null }));
      expect(ids(await stockage.lire((d) => d.social.sortiesARappeler('2026-12-20', '2026-12-20')))).toEqual(['e2']);
      // Les réponses partent, jamais celles d'un événement ouvert, ni celles du jour donné.
      expect(await stockage.transaction((d) => d.social.purgerReponsesAvant('2026-12-22'))).toBe(2);
      expect(await stockage.transaction((d) => d.social.purgerReponsesAvant('2027-12-31'))).toBe(2);
      expect(await stockage.lire((d) => d.social.participantsEvenement('e1'))).toHaveLength(1);
    });

    it('un départ retire les réponses aux sorties du club ; un club supprimé emporte ses sorties', async () => {
      await remplir();
      await sortieDuClub('e2', '2026-12-20');
      await stockage.transaction((d) => d.social.retirerParticipationsDuClub('k1', 'athlete'));
      expect((await stockage.lire((d) => d.social.participantsEvenement('e2'))).map((x) => x.usagerId)).toEqual([
        'coach',
      ]);
      expect(await stockage.lire((d) => d.social.participantsEvenement('e1'))).toHaveLength(1);
      await stockage.transaction((d) => d.social.supprimerClub('k1'));
      expect((await stockage.lire((d) => d.social.evenements())).map((x) => x.id)).toEqual(['e1']);
      expect(await stockage.lire((d) => d.social.participantsEvenement('e2'))).toEqual([]);
    });

    it('rend les participations d’une personne, et retire celles des challenges d’un seul club', async () => {
      await remplir();
      await stockage.lire(async (d) => {
        expect(await d.social.participationsChallengesDe('athlete')).toEqual([
          { challengeId: 'h1', usagerId: 'athlete', rejointLe: T1 },
          { challengeId: 'h2', usagerId: 'athlete', rejointLe: T1 },
        ]);
        expect(await d.social.participationsEvenementsDe('athlete')).toEqual([
          { evenementId: 'e1', usagerId: 'athlete', rejointLe: T1, reponse: 'oui' },
        ]);
        expect(await d.social.participationsEvenementsDe('autre')).toEqual([]);
      });
      await stockage.transaction((d) => d.social.retirerParticipationsDuClub('k1', 'athlete'));
      const restantes = await stockage.lire((d) => d.social.participationsChallengesDe('athlete'));
      expect(restantes.map((x) => x.challengeId)).toEqual(['h2']);
      expect((await stockage.lire((d) => d.social.participantsChallenge('h1'))).map((x) => x.usagerId)).toEqual([
        'coach',
      ]);
    });

    it('rend pour un calcul les sorties d’une personne entre deux dates comprises, sans texte ni fréquence', async () => {
      const heures = { debutLe: T0, fuseau: 'America/Montreal', terrain: 'sentier' as const };
      await stockage.transaction(async (d) => {
        await d.sorties.inserer(sortie('s1', 'athlete', { date: '2026-12-10', ...heures, origine: 'fichier' }));
        await d.sorties.inserer(sortie('s2', 'athlete', { date: '2026-12-01', masquee: true, partage: 'prive' }));
        await d.sorties.inserer(sortie('s3', 'athlete', { date: '2026-12-11' }));
        await d.sorties.inserer(sortie('s4', 'coach', { date: '2026-12-05' }));
      });
      const legeres = await stockage.lire((d) => d.sorties.legeresDe('athlete', '2026-12-01', '2026-12-10'));
      const commun = { distanceM: 5000.5, dureeS: 1500, sport: 'course', distincte: false, empreinteFichier: null };
      expect(legeres).toEqual([
        {
          id: 's1',
          date: '2026-12-10',
          ...commun,
          ...heures,
          fuseau: undefined,
          origine: 'fichier',
          masquee: false,
          creeLe: T0,
        },
        {
          id: 's2',
          date: '2026-12-01',
          ...commun,
          debutLe: null,
          terrain: null,
          origine: 'saisie',
          masquee: true,
          creeLe: T0,
        },
      ]);
      expect(Object.keys(legeres[0] ?? {})).not.toContain('titre');
    });

    it('marque une sortie comme distincte, et retrouve celle d’un connecteur par son identifiant', async () => {
      const externe = { origine: 'connecteur' as const, sourceExterne: 'essai', identifiantExterne: 'a-1' };
      await stockage.transaction(async (d) => {
        await d.sorties.inserer(sortie('s1', 'athlete', externe));
        // Un autre compte peut avoir reçu une activité de même identifiant.
        await d.sorties.inserer(sortie('s2', 'coach', externe));
        await d.sorties.definirDistincte('s1', true);
      });
      const parId = (auteurId: string, source: string, identifiant: string) =>
        stockage.lire((d) => d.sorties.parIdentifiantExterne(auteurId, source, identifiant));
      expect(await parId('athlete', 'essai', 'a-1')).toMatchObject({ id: 's1', distincte: true });
      expect(await parId('coach', 'essai', 'a-1')).toMatchObject({ id: 's2', distincte: false });
      expect(await parId('athlete', 'essai', 'a-2')).toBeNull();
      expect(await parId('athlete', 'autre', 'a-1')).toBeNull();
      const refus = await stockage
        .transaction((d) => d.sorties.inserer(sortie('s3', 'athlete', externe)))
        .catch((e: unknown) => e);
      expect(refus).toMatchObject({ name: 'ErreurConflit', contrainte: 'sorties_source_externe_idx' });
    });

    it('garde la version d’une sortie de connecteur, et si la personne en a corrigé les chiffres', async () => {
      const externe = { origine: 'connecteur' as const, sourceExterne: 'essai', identifiantExterne: 'a-1' };
      const lue = () => stockage.lire((d) => d.sorties.parId('s1'));
      await stockage.transaction((d) => d.sorties.inserer(sortie('s1', 'athlete', { ...externe, versionSource: T0 })));
      expect(await lue()).toMatchObject({ versionSource: T0, chiffresCorriges: false });
      const champs = sortie('s1', 'athlete', { ...externe, versionSource: T1, chiffresCorriges: true });
      await stockage.transaction((d) => d.sorties.modifier('s1', champs));
      expect(await lue()).toMatchObject({ versionSource: T1, chiffresCorriges: true });
    });

    it('rend pour un classement les seules distances partagées de ces personnes sur la période, jamais Strava', async () => {
      const partagee: Partial<SortieStockee> = { date: '2026-12-05' };
      await stockage.transaction(async (d) => {
        await d.sorties.inserer(sortie('s1', 'athlete', { ...partagee, distanceM: 5000 }));
        await d.sorties.inserer(sortie('s2', 'coach', { date: '2026-12-01', distanceM: 7000 }));
        await d.sorties.inserer(sortie('s3', 'athlete', { date: '2026-12-10', distanceM: 9000, origine: 'fichier' }));
        // Privée, masquée, de Strava, hors période, puis d'une personne qui n'est pas demandée.
        await d.sorties.inserer(sortie('s4', 'athlete', { ...partagee, partage: 'prive', partageLe: null }));
        await d.sorties.inserer(sortie('s5', 'athlete', { ...partagee, masquee: true }));
        await d.sorties.inserer(sortie('s6', 'athlete', { ...partagee, origine: 'strava' }));
        await d.sorties.inserer(sortie('s7', 'athlete', { date: '2026-11-30' }));
        await d.sorties.inserer(sortie('s8', 'athlete', { date: '2026-12-11' }));
        await d.sorties.inserer(sortie('s9', 'autre', partagee));
      });
      const distances = (ids: string[]) =>
        stockage.lire((d) => d.sorties.distancesPartagees(ids, '2026-12-01', '2026-12-10'));
      // Ce qu'il faut pour écarter un doublon ou une autre activité, et rien de plus : ni titre, ni notes, ni tracé.
      const commun = {
        debutLe: null,
        dureeS: 1500,
        sport: 'course',
        distincte: false,
        empreinteFichier: null,
        creeLe: T0,
        partage: 'membres',
        masquee: false,
      };
      expect(await distances(['coach', 'athlete'])).toEqual([
        { ...commun, id: 's1', auteurId: 'athlete', date: '2026-12-05', distanceM: 5000, origine: 'saisie' },
        { ...commun, id: 's2', auteurId: 'coach', date: '2026-12-01', distanceM: 7000, origine: 'saisie' },
        { ...commun, id: 's3', auteurId: 'athlete', date: '2026-12-10', distanceM: 9000, origine: 'fichier' },
      ]);
      expect(await distances([])).toEqual([]);
    });

    it('rend pour un indicateur les jours actifs, la plus longue course de chacun, jamais Strava', async () => {
      await stockage.transaction(async (d) => {
        const jour = { date: '2026-12-05' };
        await d.sorties.inserer(sortie('s1', 'athlete', { ...jour, distanceM: 5000 }));
        await d.sorties.inserer(
          sortie('s2', 'athlete', { ...jour, distanceM: 900, partage: 'prive', partageLe: null }),
        );
        await d.sorties.inserer(sortie('s3', 'athlete', { ...jour, distanceM: 40_000, sport: 'autre' }));
        await d.sorties.inserer(sortie('s4', 'coach', { ...jour, distanceM: 6000, sport: 'marche' }));
        // Bornes comprises, puis un jour de trop de chaque côté, et une sortie de Strava.
        await d.sorties.inserer(sortie('s5', 'coach', { date: '2026-12-01', distanceM: 2000 }));
        await d.sorties.inserer(sortie('s6', 'coach', { date: '2026-12-10', distanceM: 3000 }));
        await d.sorties.inserer(sortie('s7', 'coach', { date: '2026-11-30' }));
        await d.sorties.inserer(sortie('s8', 'coach', { date: '2026-12-11' }));
        await d.sorties.inserer(sortie('s9', 'autre', { ...jour, origine: 'strava' }));
      });
      const jours = await stockage.lire((d) => d.sorties.joursActifs('2026-12-01', '2026-12-10'));
      expect(jours).toHaveLength(4);
      expect(jours).toEqual(
        expect.arrayContaining([
          { auteurId: 'athlete', date: '2026-12-05', courseM: 5000 },
          { auteurId: 'coach', date: '2026-12-01', courseM: 2000 },
          { auteurId: 'coach', date: '2026-12-05', courseM: 0 },
          { auteurId: 'coach', date: '2026-12-10', courseM: 3000 },
        ]),
      );
    });

    it('rend les comptes créés depuis un instant, sans adresse ni pseudo', async () => {
      await insererUsagers(
        stockage,
        usagerDeTest('avant', 'test-avant', '2026-12-19T23:59:59.999Z'),
        usagerDeTest('pile', 'test-pile', '2026-12-20T00:00:00.000Z'),
        { ...usagerDeTest('apres', 'test-apres', '2026-12-21T00:00:00.000Z'), courrielVerifieLe: null },
      );
      expect(await stockage.lire((d) => d.usagers.inscritsDepuis(new Date('2026-12-20T00:00:00Z')))).toEqual([
        { id: 'pile', creeLe: '2026-12-20T00:00:00.000Z', confirme: true },
        { id: 'apres', creeLe: '2026-12-21T00:00:00.000Z', confirme: false },
      ]);
    });
  });

  describe('contrat des dépôts : poste de pilotage', () => {
    const alerte = (id: string, champs: Partial<AlerteSuiviStockee> = {}): AlerteSuiviStockee => ({
      id,
      athleteId: 'athlete',
      code: 'charge-hausse',
      statut: 'a_valider_coach',
      fenetreFin: '2026-12-12',
      detail: 'Alerte de test.',
      detecteeLe: T0,
      decideeLe: null,
      motifDecision: null,
      ...champs,
    });
    const synthese = (usagerId: string, fin: string, calculeLe: string): SyntheseHebdoStockee => ({
      usagerId,
      fin,
      seancesRpe: 0,
      charge: 0,
      suffisant: false,
      calculeLe,
    });

    it('rend « détectées » les alertes d’une personne qui attendaient un coach, sans toucher aux autres', async () => {
      await stockage.transaction(async (d) => {
        await d.alertesSuivi.inserer(alerte('a1'));
        await d.alertesSuivi.inserer(alerte('a2', { code: 'silence', statut: 'validee', decideeLe: T1 }));
        await d.alertesSuivi.inserer(alerte('a3', { athleteId: 'autre' }));
        await d.alertesSuivi.rendreDetectees('athlete');
      });
      const etats = async (id: string) =>
        (await stockage.lire((d) => d.alertesSuivi.deAthlete(id))).map((a) => [a.id, a.statut]);
      expect(await etats('athlete')).toEqual([
        ['a1', 'detectee'],
        ['a2', 'validee'],
      ]);
      expect(await etats('autre')).toEqual([['a3', 'a_valider_coach']]);
    });

    it('comptes à recalculer : un suivi actif ou un rappel, sans calcul depuis l’instant donné ; jamais calculés d’abord', async () => {
      const LIMITE = new Date('2026-12-12T15:30:00.000Z');
      await insererUsagers(stockage, usagerDeTest('rappel'), usagerDeTest('recent'), usagerDeTest('jamais'));
      await stockage.transaction(async (d) => {
        // « autre » : suivi seulement proposé et rappel éteint ; il n'entre jamais dans la liste.
        await d.affectations.inserer(affectation('s1', 'athlete', 'active'));
        await d.affectations.inserer(affectation('s2', 'autre', 'proposee'));
        await d.affectations.inserer(affectation('s3', 'jamais', 'active'));
        for (const [usagerId, actif] of [
          ['autre', false],
          ['rappel', true],
          ['recent', true],
          // Suivi actif et rappel à la fois : le compte n'est rendu qu'une fois.
          ['jamais', true],
        ] as const) {
          await d.preferencesRappels.enregistrer({ usagerId, actif, delaiJours: 3, misAJourLe: T0 });
        }
        await d.synthesesHebdo.enregistrer(synthese('rappel', '2026-12-12', T0));
        // Une synthèse ancienne ne compte pas quand une plus récente existe.
        await d.synthesesHebdo.enregistrer(synthese('athlete', '2026-12-10', '2026-12-10T15:00:00.000Z'));
        await d.synthesesHebdo.enregistrer(synthese('athlete', '2026-12-12', LIMITE.toISOString()));
        await d.synthesesHebdo.enregistrer(synthese('recent', '2026-12-10', '2026-12-10T15:00:00.000Z'));
        await d.synthesesHebdo.enregistrer(synthese('recent', '2026-12-12', T1));
      });
      const attendus = ['jamais', 'rappel', 'athlete'];
      expect(await stockage.lire((d) => d.synthesesHebdo.aActualiser(LIMITE, 10))).toEqual(attendus);
      expect(await stockage.lire((d) => d.synthesesHebdo.aActualiser(LIMITE, 2))).toEqual(attendus.slice(0, 2));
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

  describe('contrat des dépôts : avis d’incident de confidentialité', () => {
    const AUCUN = { 'en-attente': 0, 'en-cours': 0, envoye: 0, echec: 0, annule: 0 };

    it('garde un avis à l’identique, refuse un identifiant déjà pris, et le marque envoyé en vidant la liste', async () => {
      await stockage.transaction((d) => d.avisIncidents.inserer(avis('a1')));
      expect(await stockage.lire((d) => d.avisIncidents.parId('a1'))).toEqual(avis('a1'));
      expect(await stockage.lire((d) => d.avisIncidents.parId('absent'))).toBeNull();
      await expect(
        stockage.transaction((d) => d.avisIncidents.inserer(avis('a1', { cible: 'tous', destinataires: [] }))),
      ).rejects.toMatchObject({ name: 'ErreurConflit', contrainte: 'avis_incidents_pkey' });
      expect(await stockage.transaction((d) => d.avisIncidents.parId('a1', { verrouiller: true }))).toEqual(avis('a1'));
      await stockage.transaction((d) => d.avisIncidents.marquerEnvoye('a1', T1, 2));
      expect(await stockage.lire((d) => d.avisIncidents.parId('a1'))).toEqual(
        avis('a1', { statut: 'envoye', envoyeLe: T1, nombre: 2, destinataires: [] }),
      );
    });

    it('compte les comptes et met en file un message par compte visé qui existe, puis en fait le bilan', async () => {
      expect(await stockage.lire((d) => d.usagers.compter())).toBe(4);
      await stockage.transaction(async (d) => {
        await d.avisIncidents.inserer(avis('choisis'));
        await d.avisIncidents.inserer(avis('tous', { cible: 'tous', destinataires: [] }));
      });
      const mettreEnFile = (avisId: string, usagerIds: readonly string[] | null) =>
        stockage.transaction((d) => d.courriels.mettreEnFileAvis({ avisId, usagerIds, creeLe: T0, perimeLe: T1 }));
      // Un compte de la liste qui n'existe plus ne reçoit rien.
      expect(await mettreEnFile('choisis', ['athlete', 'absent', 'coach'])).toBe(2);
      expect(await mettreEnFile('tous', null)).toBe(4);
      expect(await mettreEnFile('tous', [])).toBe(0);

      const messages = await stockage.lire((d) => d.courriels.de('coach'));
      expect(messages.map((c) => c.avisId).sort()).toEqual(['choisis', 'tous']);
      expect(messages.find((c) => c.avisId === 'choisis')).toEqual({
        id: expect.any(String),
        modele: 'avis-incident',
        usagerId: 'coach',
        creeLe: T0,
        aEnvoyerLe: T0,
        perimeLe: T1,
        statut: 'en-attente',
        tentatives: 0,
        verrouilleLe: null,
        traiteLe: null,
        erreur: null,
        destinataire: null,
        avisId: 'choisis',
      });
      expect(new Set((await stockage.lire((d) => d.courriels.de('equipe'))).map((c) => c.avisId))).toEqual(
        new Set(['tous']),
      );

      const premier = messages.find((c) => c.avisId === 'choisis');
      await stockage.transaction((d) => d.courriels.modifier(premier?.id ?? '', { statut: 'envoye', traiteLe: T1 }));
      expect(await stockage.lire((d) => d.courriels.bilanAvis('choisis'))).toEqual({
        ...AUCUN,
        'en-attente': 1,
        envoye: 1,
      });
      expect(await stockage.lire((d) => d.courriels.bilanAvis('tous'))).toEqual({ ...AUCUN, 'en-attente': 4 });
      expect(await stockage.lire((d) => d.courriels.bilanAvis('absent'))).toEqual(AUCUN);
      // Les messages d'un avis comptent aussi dans l'état général de la file.
      expect(await stockage.lire((d) => d.courriels.compterParStatut())).toEqual({
        ...AUCUN,
        'en-attente': 5,
        envoye: 1,
      });

      // Un avis absent : refusé, sans rien écrire (clé étrangère des messages).
      await expect(mettreEnFile('absent', null)).rejects.toThrow();
      expect(await stockage.lire((d) => d.courriels.compterParStatut())).toEqual({
        ...AUCUN,
        'en-attente': 5,
        envoye: 1,
      });
    });

    it('rend les avis du plus récent au plus ancien, retire un avis avec ses messages et purge selon le statut', async () => {
      const T2 = '2026-12-12T17:00:00.000Z';
      await stockage.transaction(async (d) => {
        await d.avisIncidents.inserer(avis('ancien'));
        await d.avisIncidents.inserer(avis('recent', { creeLe: T1 }));
        await d.avisIncidents.inserer(avis('meme-instant', { creeLe: T1 }));
        await d.avisIncidents.inserer(avis('envoye'));
        await d.avisIncidents.marquerEnvoye('envoye', T1, 1);
        await d.courriels.mettreEnFileAvis({ avisId: 'envoye', usagerIds: ['coach'], creeLe: T1, perimeLe: T2 });
        // Un message rattaché à une version préparée : seule la suppression de l'avis le retire.
        await d.courriels.inserer(courriel('message-recent', { modele: 'avis-incident', avisId: 'recent' }));
      });
      // À horodatage égal, le dernier ajouté d'abord.
      expect((await stockage.lire((d) => d.avisIncidents.recents(10))).map((a) => a.id)).toEqual([
        'meme-instant',
        'recent',
        'envoye',
        'ancien',
      ]);
      expect((await stockage.lire((d) => d.avisIncidents.recents(2))).map((a) => a.id)).toEqual([
        'meme-instant',
        'recent',
      ]);

      await stockage.transaction((d) => d.avisIncidents.supprimer('recent'));
      expect(await stockage.lire((d) => d.avisIncidents.parId('recent'))).toBeNull();
      expect(await stockage.lire((d) => d.courriels.parId('message-recent'))).toBeNull();
      await stockage.transaction((d) => d.avisIncidents.supprimer('absent'));

      // Versions préparées avant T2 : retirées ; l'avis envoyé, préparé à T0 mais envoyé à T1, reste.
      expect(await stockage.transaction((d) => d.avisIncidents.purger(new Date(T2), new Date(T1)))).toBe(2);
      expect((await stockage.lire((d) => d.avisIncidents.recents(10))).map((a) => a.id)).toEqual(['envoye']);
      expect(await stockage.lire((d) => d.courriels.bilanAvis('envoye'))).toEqual({ ...AUCUN, 'en-attente': 1 });
      // Avis envoyés avant T2 : retirés avec leurs messages, même en attente.
      expect(await stockage.transaction((d) => d.avisIncidents.purger(new Date(T0), new Date(T2)))).toBe(1);
      expect(await stockage.lire((d) => d.avisIncidents.recents(10))).toEqual([]);
      expect(await stockage.lire((d) => d.courriels.de('coach'))).toEqual([]);
    });
  });
}
