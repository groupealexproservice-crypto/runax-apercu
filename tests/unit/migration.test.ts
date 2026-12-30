/**
 * Outil de migration (A2.5), partie sans base : générateur de données fictives, analyse, empreintes, écriture
 * vers un fichier JSON. Les essais sur PostgreSQL sont dans tests/postgres/migration.test.ts.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { depotsSurDonnees } from '@/lib/serveur/depots/json';
import { analyserDonnees, examinerHorodatage, type Probleme } from '@/lib/serveur/migration/analyse';
import { calculerEmpreintes, collectionsDifferentes } from '@/lib/serveur/migration/empreinte';
import { CHAMPS_COMMENTAIRE, COLLECTIONS, NOMS_COLLECTIONS } from '@/lib/serveur/migration/schema';
import {
  comptesTousFictifs,
  ecrireDonneesJson,
  ErreurMigration,
  lireFichierDonnees,
  MESSAGE_DONNEES_REELLES,
} from '@/lib/serveur/migration/transfert';
import {
  completerDonnees,
  donneesVides,
  type DecisionStockee,
  type Donnees,
  type SortieStockee,
} from '@/lib/serveur/modele';
import { creerMagasin } from '@/lib/serveur/stockage';
import { genererDonneesFictives, MOT_DE_PASSE_INUTILISABLE } from '../../scripts/donnees-fictives';

type Brutes = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function copie(graine = 1): Brutes {
  return structuredClone(genererDonneesFictives(graine)) as unknown as Brutes;
}

function decisionAvec(d: Brutes, critere: (x: DecisionStockee) => boolean): Brutes {
  const decision = (d.decisions as DecisionStockee[]).find(critere);
  if (!decision) throw new Error('Aucune décision ne correspond dans les données fictives.');
  return decision;
}

function courrielDe(d: Brutes, modele: string): Brutes {
  const courriel = (d.courriels as Brutes[]).find((c) => c.modele === modele);
  if (!courriel) throw new Error(`Aucun message « ${modele} » dans les données fictives.`);
  return courriel;
}

/** Champs déjà donnés aux entrées d'essai, qui ne sont donc pas comptés comme ajoutés. */
const CHAMPS_DONNES: Record<string, Brutes> = {
  // La date de fermeture d'un signalement dépend de son statut et de sa date.
  signalements: { statut: 'traite', creeLe: '2026-01-01T00:00:00.000Z' },
};

/**
 * Champs ajoutés au fichier JSON après coup : ceux que l'application (completerDonnees) donne à une entrée qui ne les a
 * pas, essayés dans chaque collection du fichier (donneesVides). La liste suit ainsi l'application.
 */
function champsAjoutesApresCoup(): Record<string, string[]> {
  const entrees: Record<string, Brutes[]> = {};
  for (const [cle, valeur] of Object.entries(donneesVides())) {
    if (Array.isArray(valeur)) entrees[cle] = [{ ...CHAMPS_DONNES[cle] }];
  }
  completerDonnees(entrees as unknown as Donnees);
  const ajoutes: Record<string, string[]> = {};
  for (const [cle, liste] of Object.entries(entrees)) {
    const champs = Object.keys(liste[0] ?? {}).filter((champ) => !(champ in (CHAMPS_DONNES[cle] ?? {})));
    if (champs.length > 0) ajoutes[cle] = champs;
  }
  return ajoutes;
}

function sortieAvec(d: Brutes, critere: (s: SortieStockee) => boolean): { sortie: Brutes; position: number } {
  const position = (d.sorties as SortieStockee[]).findIndex(critere);
  if (position < 0) throw new Error('Aucune sortie ne correspond dans les données fictives.');
  return { sortie: d.sorties[position], position };
}

describe('données fictives', () => {
  it('sont déterministes, marquées comme fictives et sans problème', () => {
    const a = genererDonneesFictives(1);
    expect(genererDonneesFictives(1)).toEqual(a);
    expect(calculerEmpreintes(genererDonneesFictives(2)).globale).not.toBe(calculerEmpreintes(a).globale);
    expect(comptesTousFictifs(a)).toBe(true);
    expect(a.usagers.every((u) => u.motDePasse === MOT_DE_PASSE_INUTILISABLE)).toBe(true);
    const rapport = analyserDonnees(a);
    expect(rapport.problemes).toEqual([]);
    expect(rapport.remarques).toEqual([]);
    expect(rapport.effectifs).toMatchObject({ usagers: 12, sorties: 30, signalements: 8, affectations: 4 });
    expect(rapport.effectifs.commentaires).toBeGreaterThan(0);
    expect(rapport.effectifs.bravos).toBeGreaterThan(0);
  });

  it('ne partagent jamais une sortie importée de Strava', () => {
    const a = genererDonneesFictives(4);
    expect(a.sorties.filter((s) => s.origine === 'strava').every((s) => s.partage === 'prive')).toBe(true);
  });

  it('couvrent tous les statuts', () => {
    const a = genererDonneesFictives(1);
    expect(new Set(a.affectations?.map((x) => x.statut))).toEqual(
      new Set(['proposee', 'active', 'refusee', 'terminee']),
    );
    expect(new Set(a.programmes?.map((x) => x.statut))).toEqual(new Set(['brouillon', 'publie', 'archive']));
    expect(new Set(a.signalements.map((x) => x.statut))).toEqual(new Set(['ouvert', 'traite', 'classe']));
    expect(new Set(a.sorties.map((x) => x.origine))).toEqual(
      new Set(['saisie', 'fichier', 'direct', 'connecteur', 'strava']),
    );
  });
});

describe('schéma de migration', () => {
  it('couvre exactement les collections du fichier', () => {
    expect(Object.keys(donneesVides()).sort()).toEqual(['version', ...NOMS_COLLECTIONS].sort());
  });

  it('décrit exactement les champs des données fictives, écrites avec les types du modèle', () => {
    const donnees = genererDonneesFictives(1);
    for (const collection of NOMS_COLLECTIONS) {
      const lus: object[] = donnees[collection] ?? [];
      expect(lus.length, collection).toBeGreaterThan(0);
      const champs = Object.keys(COLLECTIONS[collection].champs).sort();
      for (const enregistrement of lus) expect(Object.keys(enregistrement).sort(), collection).toEqual(champs);
    }
    const commentaires = donnees.sorties.flatMap((sortie) => sortie.commentaires);
    expect(commentaires.length).toBeGreaterThan(0);
    for (const c of commentaires) expect(Object.keys(c).sort()).toEqual(Object.keys(CHAMPS_COMMENTAIRE).sort());
  });

  it('accepte un fichier vide et un fichier sans les collections facultatives', () => {
    expect(analyserDonnees(donneesVides()).problemes).toEqual([]);
    const ancien = copie() as Brutes;
    for (const nom of [
      'audit',
      'plans',
      'ajustementsAllure',
      'referencesAllure',
      'strategiesCourse',
      'repetitionsCourse',
      'coachs',
      'affectations',
      'programmes',
    ])
      delete ancien[nom];
    expect(analyserDonnees(ancien).problemes).toEqual([]);
  });

  it('les données fictives couvrent la conformité : pays, âges, accords actifs et retirés, fréquences avec accord', () => {
    const d = genererDonneesFictives(1);
    expect(new Set(d.usagers.map((u) => u.pays))).toEqual(new Set([null, 'CA-QC', 'FR', 'US', 'AUTRE']));
    expect(new Set(d.usagers.map((u) => u.ageMinimum))).toEqual(new Set([13, 14, 15, 16]));
    const consentements = d.consentements ?? [];
    expect(new Set(consentements.map((c) => c.type))).toEqual(
      new Set(['sante', 'avertissement-coaching', 'recuperation']),
    );
    expect(consentements.some((c) => c.retireLe !== null)).toBe(true);
    const avecFc = d.sorties.filter((s) => s.fcMoyenne !== null);
    expect(avecFc.length).toBeGreaterThan(0);
    expect(avecFc.every((s) => s.origine === 'fichier')).toBe(true);
  });

  it('les données fictives couvrent la modération : décisions de chaque état et de chaque suite de contestation', () => {
    const d = genererDonneesFictives(1);
    const decisions = d.decisions ?? [];
    expect(new Set(decisions.map((x) => x.cibleType))).toEqual(new Set(['sortie', 'commentaire', 'membre']));
    expect(new Set(decisions.map((x) => x.etat))).toEqual(new Set(['en-vigueur', 'levee']));
    expect(new Set(decisions.map((x) => x.contestation))).toEqual(
      new Set(['aucune', 'ouverte', 'acceptee', 'rejetee']),
    );
    // Chaque contenu masqué porte sa décision en vigueur ; un contenu visible n'en a aucune.
    for (const sortie of d.sorties) {
      const enVigueur = decisions.filter(
        (x) => x.cibleType === 'sortie' && x.cibleId === sortie.id && x.etat === 'en-vigueur',
      );
      expect(enVigueur).toHaveLength(sortie.masquee ? 1 : 0);
      for (const c of sortie.commentaires) {
        const surCommentaire = decisions.filter(
          (x) => x.cibleType === 'commentaire' && x.cibleId === c.id && x.etat === 'en-vigueur',
        );
        expect(surCommentaire).toHaveLength(c.masque ? 1 : 0);
      }
    }
    expect(d.signalements.every((g) => (g.statut === 'ouvert') === (g.fermeLe === null))).toBe(true);
  });

  it('les données fictives couvrent les mesures sur un profil : pseudo remplacé, présentation retirée, chaque suite', () => {
    const d = genererDonneesFictives(1);
    const profils = (d.decisions ?? []).filter((x) => x.cibleType === 'membre');
    expect(new Set(profils.map((x) => x.contestation))).toEqual(new Set(['aucune', 'ouverte', 'acceptee', 'rejetee']));
    expect(profils.some((x) => x.pseudoRemplace && x.presentationRetiree)).toBe(true);
    const comptes = new Map(d.usagers.map((u) => [u.id, u]));
    for (const x of profils) {
      expect(x.sortieId).toBeNull();
      expect(x.cibleId).toBe(x.auteurId);
      // En vigueur, le compte porte le pseudo attribué et le pseudo retiré est gardé ; levée, il ne l'est plus.
      if (x.pseudoRemplace && x.etat === 'en-vigueur') {
        expect(comptes.get(x.auteurId)?.pseudo).toBe(x.pseudoAttribue);
        expect(x.ancienPseudo).not.toBe('');
      }
      if (x.etat === 'levee') expect(x.ancienPseudo).toBe('');
      // La présentation retirée n'est gardée que tant qu'une contestation est possible ou attend sa réponse.
      if (x.contestation === 'acceptee' || x.contestation === 'rejetee') expect(x.anciennePresentation).toBe('');
      // Le compte reste marqué comme fictif, pseudo attribué compris : l'outil de migration l'exige.
      expect(comptes.get(x.auteurId)?.pseudo.startsWith('test-')).toBe(true);
    }
    expect((d.audit ?? []).some((e) => e.action === 'profil.moderer')).toBe(true);
  });

  it('les données fictives couvrent les avis d’incident : envoyé avec ses messages, préparés pour tous ou pour des comptes choisis', () => {
    const d = genererDonneesFictives(1);
    const avis = d.avisIncidents ?? [];
    expect(new Set(avis.map((a) => `${a.statut}:${a.cible}`))).toEqual(
      new Set(['envoye:choisis', 'brouillon:choisis', 'brouillon:tous']),
    );
    const envoye = avis.find((a) => a.statut === 'envoye');
    const courriels = d.courriels ?? [];
    const messages = courriels.filter((c) => c.avisId !== null);
    expect(messages.length).toBeGreaterThan(0);
    expect(messages.every((c) => c.modele === 'avis-incident' && c.avisId === envoye?.id)).toBe(true);
    expect(courriels.filter((c) => c.modele === 'avis-incident')).toEqual(messages);
    // Une version préparée peut viser un compte supprimé depuis : aucune référence n'est exigée pour la liste.
    const comptes = new Set(d.usagers.map((u) => u.id));
    expect(avis.some((a) => a.destinataires.some((id) => !comptes.has(id)))).toBe(true);
    expect((d.audit ?? []).some((e) => e.action === 'avis.envoyer' && e.cibleId === envoye?.id)).toBe(true);
  });
});

describe('horodatages', () => {
  it.each([
    ['2026-01-05T08:00:00.000Z', 'canonique'],
    ['2024-02-29T00:00:00.000Z', 'canonique'],
    ['2026-01-05T09:00:00+01:00', 'reecrit'],
    ['2026-01-05T08:00Z', 'reecrit'],
    ['2026-01-05T08:00:00.1Z', 'reecrit'],
    ['2026-01-05T08:00:00.123000Z', 'reecrit'],
    ['2026-01-05T08:00:00.1234Z', 'precision'],
    ['2026-02-29T00:00:00.000Z', 'invalide'],
    ['2026-13-01T00:00:00.000Z', 'invalide'],
    ['2026-01-01T24:00:00.000Z', 'invalide'],
    ['2026-01-01 08:00:00Z', 'invalide'],
    ['2026-01-01T08:00:00', 'invalide'],
    ['2026-01-01T08:00:00+16:00', 'invalide'],
    ['0000-01-01T00:00:00.000Z', 'invalide'],
    ['5 janvier 2026', 'invalide'],
  ])('%s → %s', (valeur, attendu) => {
    expect(examinerHorodatage(valeur)).toBe(attendu);
  });
});

describe('analyse avant import', () => {
  const premiereCommentee = (d: Brutes) => sortieAvec(d, (s) => s.commentaires.length > 0);
  const premiereSaluee = (d: Brutes) => sortieAvec(d, (s) => s.bravos.length > 0);

  const cas: [string, (d: Brutes) => void, Partial<Probleme>][] = [
    ['version absente', (d) => delete d.version, { regle: 'forme', champ: 'version' }],
    ['collection inconnue', (d) => (d.messages = []), { regle: 'forme', champ: 'messages' }],
    ['collection obligatoire absente', (d) => delete d.sessions, { regle: 'forme', collection: 'sessions' }],
    ['collection facultative qui n’est pas une liste', (d) => (d.plans = {}), { regle: 'forme', collection: 'plans' }],
    ['enregistrement qui n’est pas un objet', (d) => (d.sessions[0] = 'x'), { regle: 'enregistrement', position: 0 }],
    [
      'champ obligatoire absent',
      (d) => delete d.usagers[2].courriel,
      { regle: 'champ-manquant', champ: 'courriel', position: 2 },
    ],
    ['champ inconnu', (d) => (d.sorties[1].photo = 'x'), { regle: 'champ-inconnu', champ: 'photo', position: 1 }],
    [
      'champ inconnu dans un commentaire',
      (d) => (premiereCommentee(d).sortie.commentaires[0].reaction = 'x'),
      { regle: 'champ-inconnu', champ: 'commentaires[0].reaction' },
    ],
    ['booléen attendu', (d) => (d.usagers[0].profilPublic = 'oui'), { regle: 'type', champ: 'profilPublic' }],
    ['nombre attendu', (d) => (d.sorties[0].distanceM = '10'), { regle: 'type', champ: 'distanceM' }],
    ['caractère nul', (d) => (d.sorties[0].notes = 'a\u0000b'), { regle: 'caractere-nul', champ: 'notes' }],
    [
      'moitié haute isolée',
      (d) => (d.usagers[1].biographie = 'x\ud800'),
      { regle: 'substitut-isole', champ: 'biographie' },
    ],
    [
      'moitié basse isolée',
      (d) => (d.usagers[1].biographie = '\udc00x'),
      { regle: 'substitut-isole', champ: 'biographie' },
    ],
    ['30 février', (d) => (d.usagers[0].creeLe = '2026-02-30T00:00:00.000Z'), { regle: 'horodatage-invalide' }],
    ['horodatage sans fuseau', (d) => (d.usagers[0].creeLe = '2026-01-05T08:00:00'), { regle: 'horodatage-invalide' }],
    ['précision perdue', (d) => (d.usagers[0].creeLe = '2026-01-05T08:00:00.1234Z'), { regle: 'precision-perdue' }],
    ['29 février d’une année commune', (d) => (d.sorties[3].date = '2025-02-29'), { regle: 'date-invalide' }],
    ['an 0', (d) => (d.sorties[3].date = '0000-01-01'), { regle: 'date-invalide' }],
    ['nombre infini', (d) => (d.sorties[0].dureeS = Infinity), { regle: 'nombre-non-fini', champ: 'dureeS' }],
    ['valeur hors liste', (d) => (d.sorties[0].origine = 'garmin'), { regle: 'valeur-hors-liste', champ: 'origine' }],
    [
      'action d’audit inconnue',
      (d) => (d.audit[0].action = 'compte.vendre'),
      { regle: 'valeur-hors-liste', champ: 'action' },
    ],
    ['plan qui n’est pas un objet', (d) => (d.plans[0].plan = []), { regle: 'type', champ: 'plan' }],
    ['bravos qui ne sont pas une liste', (d) => (d.sorties[0].bravos = 'a'), { regle: 'type', champ: 'bravos' }],
    [
      'identifiant en double',
      (d) => (d.sorties[2].id = d.sorties[1].id),
      { regle: 'doublon', champ: 'id', position: 2 },
    ],
    [
      'courriel en double',
      (d) => (d.usagers[4].courriel = d.usagers[3].courriel),
      { regle: 'doublon', champ: 'courriel' },
    ],
    [
      'pseudo normalisé en double',
      (d) => (d.usagers[5].pseudoNormalise = d.usagers[6].pseudoNormalise),
      { regle: 'doublon', champ: 'pseudoNormalise' },
    ],
    [
      'blocage en double',
      (d) => d.blocages.push({ ...d.blocages[0] }),
      { regle: 'doublon', champ: 'auteurId+cibleId' },
    ],
    ['rôle coach en double', (d) => d.coachs.push({ ...d.coachs[0] }), { regle: 'doublon', champ: 'usagerId' }],
    [
      'session en double',
      (d) => (d.sessions[1].empreinte = d.sessions[0].empreinte),
      { regle: 'doublon', champ: 'empreinte', position: 1 },
    ],
    [
      'bravo en double',
      (d) => {
        const { sortie } = premiereSaluee(d);
        sortie.bravos.push(sortie.bravos[0]);
      },
      { regle: 'doublon', collection: 'sorties' },
    ],
    [
      'identifiant de commentaire en double',
      (d) => {
        const { sortie } = premiereCommentee(d);
        sortie.commentaires.push({ ...sortie.commentaires[0] });
      },
      { regle: 'doublon', collection: 'sorties' },
    ],
    [
      'compte absent',
      (d) => (d.sorties[0].auteurId = 'compte-absent'),
      { regle: 'reference-absente', champ: 'auteurId' },
    ],
    [
      'bravo d’un compte absent',
      (d) => premiereSaluee(d).sortie.bravos.push('compte-absent'),
      { regle: 'reference-absente', collection: 'sorties' },
    ],
    [
      'commentaire d’un compte absent',
      (d) => (premiereCommentee(d).sortie.commentaires[0].auteurId = 'compte-absent'),
      { regle: 'reference-absente', champ: 'commentaires[0].auteurId' },
    ],
    [
      'deux affectations ouvertes pour le même compte athlète',
      (d) => d.affectations.push({ ...d.affectations[1], id: 'affectation-en-plus', statut: 'proposee' }),
      { regle: 'doublon', champ: 'athleteId' },
    ],
    [
      'coach et athlète identiques',
      (d) => (d.affectations[0].athleteId = d.affectations[0].coachId),
      { regle: 'meme-compte' },
    ],
    [
      'deux signalements ouverts de la même personne sur la même cible',
      (d) => d.signalements.push({ ...d.signalements[0], id: 'signalement-en-plus' }),
      { regle: 'doublon', champ: 'signaleParId+cibleType+cibleId' },
    ],
    ['âge minimal sous 13 ans', (d) => (d.usagers[0].ageMinimum = 12), { regle: 'hors-bornes', champ: 'ageMinimum' }],
    ['âge minimal non entier', (d) => (d.usagers[0].ageMinimum = 14.5), { regle: 'hors-bornes', champ: 'ageMinimum' }],
    ['pays en toutes lettres', (d) => (d.usagers[1].pays = 'France'), { regle: 'hors-bornes', champ: 'pays' }],
    ['âge minimal absent', (d) => delete d.usagers[0].ageMinimum, { regle: 'champ-manquant', champ: 'ageMinimum' }],
    [
      'fréquence cardiaque hors bornes',
      (d) => (sortieAvec(d, (s) => s.fcMax !== null).sortie.fcMax = 251),
      { regle: 'hors-bornes', champ: 'fcMax' },
    ],
    [
      'fréquence maximale sous la moyenne',
      (d) => {
        const { sortie } = sortieAvec(d, (s) => s.fcMoyenne !== null);
        sortie.fcMax = sortie.fcMoyenne - 1;
      },
      { regle: 'hors-bornes', champ: 'fcMax' },
    ],
    [
      'fréquence cardiaque sur une saisie à la main',
      (d) => (sortieAvec(d, (s) => s.origine === 'saisie').sortie.fcMoyenne = 140),
      { regle: 'sans-accord', champ: 'fcMoyenne' },
    ],
    [
      'fréquence cardiaque sans accord actif',
      (d) => {
        const { sortie } = sortieAvec(d, (s) => s.fcMoyenne !== null);
        for (const c of d.consentements)
          if (c.usagerId === sortie.auteurId && c.type === 'sante') c.retireLe = c.accordeLe;
      },
      { regle: 'sans-accord', collection: 'sorties' },
    ],
    [
      'consentement d’un type inconnu',
      (d) => (d.consentements[0].type = 'publicite'),
      { regle: 'valeur-hors-liste', champ: 'type' },
    ],
    [
      'consentement donné sur un texte d’une langue inconnue',
      (d) => (d.consentements[0].langue = 'de'),
      { regle: 'valeur-hors-liste', champ: 'langue' },
    ],
    [
      'accord actif marqué comme remplacé',
      (d) => {
        const actif = d.consentements.find((c: Brutes) => c.retireLe === null);
        actif.causeFin = 'renouvellement';
      },
      { regle: 'hors-bornes', champ: 'causeFin' },
    ],
    [
      'retrait avant l’accord',
      (d) => {
        const retire = d.consentements.find((c: Brutes) => c.retireLe !== null);
        retire.retireLe = '2020-01-01T00:00:00.000Z';
      },
      { regle: 'hors-bornes', champ: 'retireLe' },
    ],
    [
      'deux accords actifs du même type',
      (d) => d.consentements.push({ ...d.consentements[0], id: 'accord-en-plus' }),
      { regle: 'doublon', champ: 'usagerId+type' },
    ],
    [
      'accord d’un compte absent',
      (d) => (d.consentements[0].usagerId = 'compte-absent'),
      { regle: 'reference-absente', champ: 'usagerId' },
    ],
    [
      'signalement ouvert avec une date de fermeture',
      (d) => {
        const g = d.signalements.find((x: Brutes) => x.statut === 'ouvert');
        g.fermeLe = g.creeLe;
      },
      { regle: 'incoherent', collection: 'signalements', champ: 'fermeLe' },
    ],
    [
      'signalement fermé sans date de fermeture',
      (d) => (d.signalements.find((x: Brutes) => x.statut !== 'ouvert').fermeLe = null),
      { regle: 'incoherent', collection: 'signalements', champ: 'fermeLe' },
    ],
    [
      'fermeture antérieure au signalement',
      (d) => (d.signalements.find((x: Brutes) => x.statut !== 'ouvert').fermeLe = '2020-01-01T00:00:00.000Z'),
      { regle: 'hors-bornes', collection: 'signalements', champ: 'fermeLe' },
    ],
    [
      'décision sur une sortie rattachée à une autre sortie',
      (d) => (decisionAvec(d, (x) => x.cibleType === 'sortie').sortieId = 'autre-sortie'),
      { regle: 'incoherent', champ: 'sortieId' },
    ],
    [
      'décision sans explication',
      (d) => (d.decisions[0].explication = ''),
      { regle: 'hors-bornes', collection: 'decisions', champ: 'explication' },
    ],
    [
      'règle de la communauté inconnue',
      (d) => (d.decisions[0].regle = 'autre'),
      { regle: 'valeur-hors-liste', collection: 'decisions', champ: 'regle' },
    ],
    [
      'décision levée sans date de levée',
      (d) => (decisionAvec(d, (x) => x.etat === 'en-vigueur').etat = 'levee'),
      { regle: 'incoherent', champ: 'leveeLe' },
    ],
    [
      'levée antérieure à la décision',
      (d) => (decisionAvec(d, (x) => x.etat === 'levee').leveeLe = '2020-01-01T00:00:00.000Z'),
      { regle: 'hors-bornes', champ: 'leveeLe' },
    ],
    [
      'contestation sans texte',
      (d) => (decisionAvec(d, (x) => x.contestation === 'ouverte').contestationTexte = ''),
      { regle: 'incoherent', champ: 'contestation' },
    ],
    [
      'contestation antérieure à la décision',
      (d) => (decisionAvec(d, (x) => x.contestation === 'ouverte').contesteLe = '2020-01-01T00:00:00.000Z'),
      { regle: 'hors-bornes', champ: 'contesteLe' },
    ],
    [
      'réponse à une contestation encore ouverte',
      (d) => {
        const x = decisionAvec(d, (y) => y.contestation === 'ouverte');
        x.reponse = 'Texte de test.';
        x.reponduLe = x.contesteLe;
      },
      { regle: 'incoherent', champ: 'reponse' },
    ],
    [
      'réponse antérieure à la contestation',
      (d) => (decisionAvec(d, (x) => x.contestation === 'rejetee').reponduLe = '2020-01-01T00:00:00.000Z'),
      { regle: 'hors-bornes', champ: 'reponduLe' },
    ],
    [
      'contestation acceptée sur une décision encore en vigueur',
      (d) => {
        const x = decisionAvec(d, (y) => y.contestation === 'acceptee');
        x.etat = 'en-vigueur';
        x.leveeLe = null;
      },
      { regle: 'incoherent', champ: 'etat' },
    ],
    [
      'deux décisions en vigueur sur le même contenu',
      (d) =>
        d.decisions.push({
          ...decisionAvec(d, (x) => x.etat === 'en-vigueur' && x.cibleType !== 'membre'),
          id: 'decision-en-plus',
        }),
      { regle: 'doublon', champ: 'cibleType+cibleId' },
    ],
    [
      'décision visant un compte absent',
      (d) => (d.decisions[0].auteurId = 'compte-absent'),
      { regle: 'reference-absente', collection: 'decisions', champ: 'auteurId' },
    ],
    [
      'décision sur un profil rattachée à une sortie',
      (d) => (decisionAvec(d, (x) => x.cibleType === 'membre').sortieId = d.sorties[0].id),
      { regle: 'incoherent', collection: 'decisions', champ: 'sortieId' },
    ],
    [
      'décision sur un profil qui vise un autre compte',
      (d) => (decisionAvec(d, (x) => x.cibleType === 'membre').cibleId = 'autre-compte'),
      { regle: 'incoherent', collection: 'decisions', champ: 'cibleId' },
    ],
    [
      'décision sur un profil sans mesure',
      (d) => {
        const x = decisionAvec(
          d,
          (y) => y.cibleType === 'membre' && !y.pseudoRemplace && y.anciennePresentation !== '',
        );
        x.presentationRetiree = false;
        x.anciennePresentation = '';
      },
      { regle: 'incoherent', collection: 'decisions', champ: 'pseudoRemplace' },
    ],
    [
      'décision sur un contenu qui prend une mesure de profil',
      (d) => (decisionAvec(d, (x) => x.cibleType === 'sortie').presentationRetiree = true),
      { regle: 'incoherent', collection: 'decisions', champ: 'pseudoRemplace' },
    ],
    [
      'pseudo remplacé sans pseudo attribué',
      (d) => (decisionAvec(d, (x) => x.pseudoRemplace).pseudoAttribue = ''),
      { regle: 'incoherent', collection: 'decisions', champ: 'pseudoAttribue' },
    ],
    [
      'pseudo retiré gardé sans remplacement',
      (d) => (decisionAvec(d, (x) => x.cibleType === 'membre' && !x.pseudoRemplace).ancienPseudo = 'test-ancien'),
      { regle: 'incoherent', collection: 'decisions', champ: 'pseudoAttribue' },
    ],
    [
      'pseudo retiré oublié alors que la décision est en vigueur',
      (d) => (decisionAvec(d, (x) => x.pseudoRemplace && x.etat === 'en-vigueur').ancienPseudo = ''),
      { regle: 'incoherent', collection: 'decisions', champ: 'ancienPseudo' },
    ],
    [
      'présentation gardée sans présentation retirée',
      (d) =>
        (decisionAvec(d, (x) => x.cibleType === 'membre' && !x.presentationRetiree).anciennePresentation =
          'Texte de test.'),
      { regle: 'incoherent', collection: 'decisions', champ: 'anciennePresentation' },
    ],
    [
      'avis envoyé sans date d’envoi',
      (d) => (d.avisIncidents[0].envoyeLe = null),
      { regle: 'incoherent', collection: 'avisIncidents', champ: 'statut' },
    ],
    [
      'version préparée qui compte des messages',
      (d) => (d.avisIncidents[2].nombre = 3),
      { regle: 'incoherent', collection: 'avisIncidents', champ: 'statut' },
    ],
    [
      'avis envoyé avant sa préparation',
      (d) => (d.avisIncidents[0].envoyeLe = '2020-01-01T00:00:00.000Z'),
      { regle: 'hors-bornes', collection: 'avisIncidents', champ: 'envoyeLe' },
    ],
    [
      'nombre de messages fractionnaire',
      (d) => (d.avisIncidents[0].nombre = 1.5),
      { regle: 'hors-bornes', collection: 'avisIncidents', champ: 'nombre' },
    ],
    [
      'avis envoyé qui garde la liste des comptes',
      (d) => (d.avisIncidents[0].destinataires = [d.usagers[1].id]),
      { regle: 'incoherent', collection: 'avisIncidents', champ: 'destinataires' },
    ],
    [
      'version pour des comptes choisis sans liste',
      (d) => (d.avisIncidents[1].destinataires = []),
      { regle: 'incoherent', collection: 'avisIncidents', champ: 'destinataires' },
    ],
    [
      'texte d’avis sans sa version anglaise',
      (d) => delete d.avisIncidents[1].contenu.en,
      { regle: 'incoherent', collection: 'avisIncidents', champ: 'contenu' },
    ],
    [
      'texte d’avis avec une rubrique vide',
      (d) => (d.avisIncidents[2].contenu.fr.mesures = ' '),
      { regle: 'incoherent', collection: 'avisIncidents', champ: 'contenu' },
    ],
    [
      'message d’avis d’incident sans son avis',
      (d) => (courrielDe(d, 'avis-incident').avisId = null),
      { regle: 'incoherent', collection: 'courriels', champ: 'avisId' },
    ],
    [
      'autre message rattaché à un avis',
      (d) => (courrielDe(d, 'verification').avisId = d.avisIncidents[0].id),
      { regle: 'incoherent', collection: 'courriels', champ: 'avisId' },
    ],
    [
      'message rattaché à un avis absent',
      (d) => (courrielDe(d, 'avis-incident').avisId = 'avis-absent'),
      { regle: 'reference-absente', collection: 'courriels', champ: 'avisId' },
    ],
    [
      'cible d’avis inconnue',
      (d) => (d.avisIncidents[2].cible = 'quelques-uns'),
      { regle: 'valeur-hors-liste', collection: 'avisIncidents', champ: 'cible' },
    ],
  ];

  it.each(cas)('relève : %s', (_nom, alterer, attendu) => {
    const d = copie();
    alterer(d);
    expect(analyserDonnees(d).problemes).toContainEqual(expect.objectContaining(attendu));
  });

  it('admet plusieurs décisions en vigueur sur un même profil', () => {
    const d = copie();
    const x = decisionAvec(d, (y) => y.cibleType === 'membre' && y.etat === 'en-vigueur');
    d.decisions.push({ ...x, id: 'decision-en-plus' });
    expect(analyserDonnees(d).problemes).toEqual([]);
  });

  it('compte sans les bloquer les horodatages réécrits et les champs facultatifs absents', () => {
    const d = copie();
    d.usagers[0].creeLe = '2026-01-05T09:00:00+01:00';
    delete d.sorties[0].deniveleM;
    const rapport = analyserDonnees(d);
    expect(rapport.problemes).toEqual([]);
    expect(rapport.remarques).toContainEqual(
      expect.objectContaining({ collection: 'usagers', champ: 'creeLe', regle: 'horodatage-reecrit', nombre: 1 }),
    );
    expect(rapport.remarques).toContainEqual(
      expect.objectContaining({ collection: 'sorties', champ: 'deniveleM', regle: 'champ-absent', nombre: 1 }),
    );
  });

  it('ne cite aucune valeur lue dans les données', () => {
    const d = copie();
    const premier = d.usagers[0];
    d.usagers[1].courriel = premier.courriel;
    d.usagers[2].pseudo = `${premier.pseudo}\u0000`;
    d.usagers[3].biographie = 'Biographie fictive à ne pas citer \ud800';
    const { sortie } = premiereCommentee(d);
    sortie.commentaires[0].texte = 'Commentaire fictif à ne pas citer\u0000';
    d.sessions[1].empreinte = d.sessions[0].empreinte;
    d.signalements[0].precision = 'Précision fictive à ne pas citer \udc00';
    const rapport = analyserDonnees(d);
    expect(rapport.problemes.length).toBeGreaterThanOrEqual(6);
    const texte = JSON.stringify(rapport);
    const valeurs = [
      ...d.usagers.flatMap((u: Brutes) => [u.courriel, u.pseudo, u.biographie]),
      ...d.sessions.map((s: Brutes) => s.empreinte),
      ...d.sorties.flatMap((s: Brutes) => [s.titre, s.notes, ...s.commentaires.map((c: Brutes) => c.texte)]),
      ...d.signalements.map((s: Brutes) => s.precision),
    ].filter((v: string) => v.length >= 8);
    for (const valeur of valeurs) expect(texte).not.toContain(JSON.stringify(valeur).slice(1, -1));
  });
});

describe('empreintes', () => {
  it('ne dépendent ni de la version ni de l’écriture d’un même instant', () => {
    const d = copie();
    const avant = calculerEmpreintes(d as Donnees);
    d.version = 99;
    d.usagers[0].creeLe = new Date(Date.parse(d.usagers[0].creeLe)).toISOString().replace('Z', '+00:00');
    expect(calculerEmpreintes(d as Donnees)).toEqual(avant);
  });

  it('traitent une collection facultative absente comme vide', () => {
    const d = copie();
    d.coachs = [];
    const vide = calculerEmpreintes(d as Donnees);
    delete d.coachs;
    expect(calculerEmpreintes(d as Donnees)).toEqual(vide);
  });

  it('changent avec un texte, l’ordre des sorties ou l’ordre des clés d’un plan, collection par collection', () => {
    const d = copie();
    const avant = calculerEmpreintes(d as Donnees);

    const texte = structuredClone(d);
    const { position } = sortieAvec(texte, (s) => s.commentaires.length > 0);
    texte.sorties[position].commentaires[0].texte += ' (modifié)';
    expect(collectionsDifferentes(avant, calculerEmpreintes(texte as Donnees))).toEqual(['sorties']);

    const ordre = structuredClone(d);
    [ordre.sorties[0], ordre.sorties[1]] = [ordre.sorties[1], ordre.sorties[0]];
    expect(collectionsDifferentes(avant, calculerEmpreintes(ordre as Donnees))).toEqual(['sorties']);

    const cles = structuredClone(d);
    cles.plans[0].plan = Object.fromEntries(Object.entries(cles.plans[0].plan).reverse());
    expect(collectionsDifferentes(avant, calculerEmpreintes(cles as Donnees))).toEqual(['plans']);
  });
});

describe('écriture vers un fichier JSON', () => {
  let dossier: string;

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(tmpdir(), 'runax-migration-'));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  it('écrit, relit à l’identique et refuse d’écraser', async () => {
    const donnees = genererDonneesFictives(2);
    const attendues = calculerEmpreintes(donnees);
    const resultat = await ecrireDonneesJson(donnees, dossier);
    expect(resultat.empreintes).toEqual(attendues);
    expect(calculerEmpreintes(await creerMagasin(dossier).lire())).toEqual(attendues);
    expect(calculerEmpreintes((await lireFichierDonnees(dossier)) as Donnees)).toEqual(attendues);

    await expect(ecrireDonneesJson(genererDonneesFictives(3), dossier)).rejects.toThrow(/aucun écrasement/);
    expect(calculerEmpreintes(await creerMagasin(dossier).lire())).toEqual(attendues);
  });

  it('lit un fichier d’avant la conformité avec les mêmes valeurs par défaut que l’application', async () => {
    const ancien = copie();
    for (const u of ancien.usagers) {
      delete u.pays;
      delete u.ageMinimum;
    }
    for (const s of ancien.sorties) {
      delete s.fcMoyenne;
      delete s.fcMax;
    }
    delete ancien.consentements;
    await writeFile(path.join(dossier, 'donnees.json'), JSON.stringify(ancien));
    const lu = (await lireFichierDonnees(dossier)) as Brutes;
    expect(lu.usagers.every((u: Brutes) => u.pays === null && u.ageMinimum === 14)).toBe(true);
    expect(lu.sorties.every((s: Brutes) => s.fcMoyenne === null && s.fcMax === null)).toBe(true);
    expect(analyserDonnees(lu).problemes).toEqual([]);
  });

  it('lit des accords d’avant leur langue (migration 0018) comme donnés sur le texte français, comme l’application', async () => {
    const ancien = copie();
    expect(new Set(ancien.consentements.map((c: Brutes) => c.langue))).toEqual(new Set(['fr', 'en']));
    for (const c of ancien.consentements) delete c.langue;
    await writeFile(path.join(dossier, 'donnees.json'), JSON.stringify(ancien));
    const lu = (await lireFichierDonnees(dossier)) as Brutes;
    expect(lu.consentements.every((c: Brutes) => c.langue === 'fr')).toBe(true);
    expect(analyserDonnees(lu).problemes).toEqual([]);
    // L'application complète le fichier lu en ouvrant ses dépôts (depotsSurDonnees appelle completerDonnees).
    const application = await creerMagasin(dossier).lire();
    depotsSurDonnees(application);
    expect(application.consentements?.map((c) => c.langue)).toEqual(lu.consentements.map((c: Brutes) => c.langue));
  });

  it('complète chaque champ ajouté après coup comme l’application', async () => {
    const ajoutes = champsAjoutesApresCoup();
    // La liste vient de l'application. Un ancien accord conserve une cause de fermeture inconnue.
    expect(ajoutes.signalements).toEqual(['fermeLe']);
    expect(ajoutes.consentements).toEqual(['langue', 'causeFin']);
    const ancien = copie();
    let retires = 0;
    for (const [cle, champs] of Object.entries(ajoutes)) {
      expect((ancien[cle] ?? []).length, cle).toBeGreaterThan(0);
      for (const entree of ancien[cle] as Brutes[]) {
        for (const champ of champs) {
          if (champ in entree) retires += 1;
          delete entree[champ];
        }
      }
    }
    expect(retires).toBeGreaterThan(0);
    await writeFile(path.join(dossier, 'donnees.json'), JSON.stringify(ancien));
    const lu = (await lireFichierDonnees(dossier)) as Brutes;
    expect(lu.consentements.every((c: Brutes) => c.causeFin === null)).toBe(true);
    // L'application complète le fichier lu en ouvrant ses dépôts (depotsSurDonnees appelle completerDonnees).
    const application = await creerMagasin(dossier).lire();
    depotsSurDonnees(application);
    const relue = application as unknown as Brutes;
    // Seules les valeurs complétées sont comparées : une entrée qui se sert d'une fonction plus récente (une décision
    // sur un profil, par exemple) n'existerait pas dans un ancien fichier, et l'analyse la signalerait.
    for (const [cle, champs] of Object.entries(ajoutes)) {
      const choisir = (liste: Brutes[]) => liste.map((e) => champs.map((c) => (c in e ? e[c] : 'absent')));
      expect(choisir(lu[cle]), cle).toEqual(choisir(relue[cle]));
    }
  });

  it('lit des signalements d’avant la modération (C2) comme fermés à leur date de création, comme l’application', async () => {
    const ancien = copie();
    // Des signalements ouverts et fermés : la date de fermeture dépend du statut.
    expect(new Set(ancien.signalements.map((g: Brutes) => g.statut === 'ouvert'))).toEqual(new Set([true, false]));
    for (const g of ancien.signalements) delete g.fermeLe;
    await writeFile(path.join(dossier, 'donnees.json'), JSON.stringify(ancien));
    const lu = (await lireFichierDonnees(dossier)) as Brutes;
    expect(lu.signalements.every((g: Brutes) => g.fermeLe === (g.statut === 'ouvert' ? null : g.creeLe))).toBe(true);
    expect(analyserDonnees(lu).problemes).toEqual([]);
  });

  it('refuse des données à problème ou des comptes non fictifs, sans créer de fichier', async () => {
    const aProbleme = copie();
    aProbleme.sorties[0].auteurId = 'compte-absent';
    const erreur = await ecrireDonneesJson(aProbleme, dossier).catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(ErreurMigration);
    expect((erreur as ErreurMigration).rapport?.problemes).toHaveLength(1);

    const reelles = copie();
    reelles.usagers[0].courriel = 'quelqu-un@exemple.org';
    await expect(ecrireDonneesJson(reelles, dossier)).rejects.toThrow(MESSAGE_DONNEES_REELLES);

    await expect(lireFichierDonnees(dossier)).rejects.toThrow(/Aucun fichier/);
  });
});
