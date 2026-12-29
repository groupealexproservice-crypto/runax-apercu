/**
 * Journal des révocations et son témoin, sur les deux stockages, avec des pannes provoquées. Données fictives.
 */
import { copyFile, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { supprimerCompte } from '@/lib/serveur/comptes';
import { definirPartagesSuivi, terminerMonCoaching } from '@/lib/serveur/coaching';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { definirPartage } from '@/lib/serveur/journal';
import { exporterDonneesDe, importerDonnees } from './revocations-copie';
import { deriverCles, defautsDeSuite, type EntreeRevocation } from '@/lib/serveur/revocations/journal';
import { evaluerPreuve, retraitsProuvesPar } from '@/lib/serveur/revocations/preuve';
import { lireAncres } from '@/lib/serveur/revocations/ancres';
import { creerStockageJournalise, type StockageJournalise } from '@/lib/serveur/revocations/stockage';
import { copierTemoin, creerTemoinDossier, nomDEntree, type Temoin } from '@/lib/serveur/revocations/temoin';
import { fermerAcces } from '@/lib/serveur/sauvegarde/fermeture';
import { insererUsagers, SAISIE_MAIN, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const A = 'rev-a';
const B = 'rev-b';
const COACH = 'rev-coach';
const sansEcart = { desaccords: [], illisibles: [], disparues: [] };
const cles = deriverCles(Buffer.alloc(32, 7));

export function suiteRevocations(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let dossier: string;
  let temoin: Temoin;
  let panne: 'aucune' | 'temoin' | 'muet';
  let lignes: string[];
  let heure: number;
  let stockage: StockageJournalise;
  const autres: StockageDeTest[] = [];

  const journaliser = (dessous: Stockage, avec: Temoin = temoin) =>
    creerStockageJournalise(dessous, {
      cles,
      temoin: {
        ...avec,
        ajouter: (e) => {
          if (panne === 'temoin') return Promise.reject(new Error('panne'));
          return panne === 'muet' ? new Promise(() => undefined) : avec.ajouter(e);
        },
      },
      // Court seulement quand le témoin est muet : une machine chargée ne doit pas faire échouer les autres tests.
      delaiTemoinMs: panne === 'muet' ? 200 : 10_000,
      horloge: () => new Date(heure),
      journal: { info: (l: string) => void lignes.push(l), error: (l: string) => void lignes.push(l) },
    });
  /** Un stockage dont la transaction échoue après que tout a été écrit, juste avant la validation. */
  const quiEchoueAValider = (dessous: Stockage): Stockage => ({
    ...dessous,
    transaction: (action) =>
      dessous.transaction(async (d: Depots) => {
        await action(d);
        throw new Error('coupure');
      }),
  });
  const ligne = (s: Stockage = base.stockage) => s.lire((d) => d.revocations.liste());
  const accords = async (id: string, s: Stockage = base.stockage) =>
    (await s.lire((d) => d.consentements.de(id))).filter((c) => c.retireLe === null).map((c) => c.type);
  const options = () => ({ stockage, maintenant: new Date(heure) });
  const passer = (minutes: number) => (heure += minutes * 60_000);
  /** Copie de la base à cet instant : ce qu'une sauvegarde restaurée rendrait. */
  const copier = async () => {
    const copie = await fabrique();
    autres.push(copie);
    await importerDonnees(copie.stockage, await exporterDonneesDe(base.stockage));
    return copie.stockage;
  };
  const ancres = () => lireAncres(lignes.join('\n')).ancres;
  const fichier = (numero: number) => path.join(dossier, nomDEntree(numero));

  beforeEach(async () => {
    base = await fabrique();
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-temoin-'));
    temoin = creerTemoinDossier(dossier, cles);
    panne = 'aucune';
    lignes = [];
    heure = Date.parse('2026-12-20T10:00:00.000Z');
    stockage = journaliser(base.stockage);
    await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(B), usagerDeTest(COACH));
    for (const id of [A, B]) {
      await accorderConsentement(id, 'sante', 'fr', options());
      await accorderConsentement(id, 'recuperation', 'fr', options());
    }
    await stockage.battre();
    passer(1);
  });
  afterEach(async () => {
    await base.fermer();
    for (const copie of autres.splice(0)) await copie.fermer();
    await rm(dossier, { recursive: true, force: true });
  });

  it('numérote chaque sorte de révocation, sans rien dire de la personne ni de sa santé', async () => {
    const quand = new Date(heure).toISOString();
    await stockage.transaction(async (d) => {
      await d.sorties.inserer({
        id: 'rev-sortie',
        auteurId: A,
        date: '2026-12-19',
        titre: 'Sortie fictive',
        type: 'endurance',
        distanceM: 8000,
        dureeS: 2400,
        deniveleM: null,
        rpe: null,
        fcMoyenne: null,
        fcMax: null,
        ressenti: '',
        notes: '',
        origine: 'saisie',
        traceGps: null,
        traceMasquee: false,
        cadenceMoyenne: null,
        empreinteFichier: null,
        tours: null,
        passages: null,
        partage: 'membres',
        partageLe: quand,
        creeLe: quand,
        commentaires: [],
        bravos: [],
        masquee: false,
        modifieLe: quand,
        ...SAISIE_MAIN,
      });
      await d.affectations.inserer({
        id: 'rev-suivi',
        coachId: COACH,
        athleteId: A,
        statut: 'active',
        proposeeParId: COACH,
        proposeeLe: quand,
        repondueLe: quand,
        termineeLe: null,
      });
    });
    await definirPartagesSuivi(A, 'rev-suivi', ['journal'], options());
    expect(await ligne()).toHaveLength(1);
    await definirPartagesSuivi(A, 'rev-suivi', [], options());
    await terminerMonCoaching(A, 'rev-suivi', options());
    await definirPartage(A, 'rev-sortie', 'prive', false, options());
    await definirPartage(A, 'rev-sortie', 'prive', false, options());
    await retirerConsentement(A, 'sante', options());
    await retirerConsentement(A, 'sante', options());
    await retirerConsentement(B, 'recuperation', options());
    await supprimerCompte(B, { ...options(), journal: { info: () => undefined } });

    const locales = await ligne();
    expect(locales.map((l) => l.type)).toEqual([
      'ouverture',
      'partage',
      'suivi',
      'sortie',
      'sante',
      'recuperation',
      'compte',
    ]);
    expect(locales.every((l) => l.temoinLe !== null)).toBe(true);
    expect(defautsDeSuite(cles, locales)).toEqual([]);
    expect((await temoin.toutLire()).entrees).toEqual(locales.map(({ temoinLe: _, ...e }) => e));
    expect(await stockage.controler()).toBeNull();
    // Ni identifiant dans la base et les journaux, ni type lisible au témoin.
    const { consentements } = await exporterDonneesDe(base.stockage);
    const visibles = JSON.stringify(locales) + lignes.join('\n');
    for (const id of [A, B, COACH, 'rev-suivi', 'rev-sortie', 'example.test', ...consentements.map((c) => c.id)]) {
      expect(visibles).not.toContain(id);
    }
    for (const nom of await readdir(dossier)) {
      expect((await readFile(path.join(dossier, nom))).toString('latin1')).not.toMatch(/sante|suivi|compte|numero/);
    }
  });

  it('au moment où la personne a sa réponse, la preuve est déjà hors de la base', async () => {
    let auMomentDeValider = 0;
    const espion = journaliser({
      ...base.stockage,
      transaction: (action) =>
        base.stockage.transaction(async (d) => {
          const resultat = await action(d);
          auMomentDeValider = await temoin.dernier();
          return resultat;
        }),
    });
    await retirerConsentement(A, 'sante', { stockage: espion });
    expect(auMomentDeValider).toBe(2);
  });

  it('la reprise du démarrage ouvre un journal neuf et envoie sa première ancre', async () => {
    const neuve = await fabrique();
    const vide = await mkdtemp(path.join(os.tmpdir(), 'runax-temoin-'));
    autres.push(neuve);
    lignes = [];
    try {
      const ouverte = journaliser(neuve.stockage, creerTemoinDossier(vide, cles));
      expect(await ouverte.resoudre()).toBe(false);
      expect(ancres().map((a) => a.numero)).toEqual([1]);
      expect(await ouverte.battre()).toBe(false);
      expect(ancres()).toHaveLength(1);
    } finally {
      await rm(vide, { recursive: true, force: true });
    }
  });

  it('vingt retraits simultanés : une suite sans trou ni doublon', async () => {
    const ids = Array.from({ length: 20 }, (_, i) => `rev-n${i}`);
    await insererUsagers(stockage, ...ids.map((id) => usagerDeTest(id)));
    for (const id of ids) await accorderConsentement(id, 'sante', 'fr', options());
    await Promise.all(ids.map((id) => retirerConsentement(id, 'sante', options())));
    const locales = await ligne();
    expect(locales).toHaveLength(21);
    expect(new Set(locales.map((l) => l.compte)).size).toBe(21);
    expect(await stockage.controler()).toBeNull();
    for (const id of ids) expect(await accords(id)).toEqual([]);
  });

  describe('interruptions', () => {
    it('témoin en panne : le retrait a lieu, sa preuve attend, et aucun battement ne ment', async () => {
      panne = 'temoin';
      expect(await retirerConsentement(A, 'sante', options())).toBe(true);
      await retirerConsentement(B, 'sante', options());
      expect(await accords(A)).toEqual(['recuperation']);
      expect((await ligne()).map((l) => l.temoinLe !== null)).toEqual([true, false, false]);
      passer(120);
      expect(await stockage.battre()).toBe(false);
      expect(ancres()).toHaveLength(1);
      expect(await stockage.controler()).toBeNull();

      panne = 'aucune';
      expect(await stockage.battre()).toBe(true);
      expect((await ligne()).every((l) => l.temoinLe !== null)).toBe(true);
      expect(ancres().at(-1)?.numero).toBe(4);
      expect(await stockage.controler()).toBeNull();
    });

    it('témoin qui ne répond plus : le retrait n’attend pas', async () => {
      panne = 'muet';
      stockage = journaliser(base.stockage);
      expect(await retirerConsentement(A, 'sante', options())).toBe(true);
      expect((await ligne()).at(-1)?.temoinLe).toBeNull();
    });

    it('base lente, témoin rapide : la preuve part quand même avant la réponse', async () => {
      const lente = creerStockageJournalise(
        {
          ...base.stockage,
          transaction: (action) =>
            base.stockage.transaction((d) =>
              action({
                ...d,
                revocations: {
                  ...d.revocations,
                  inserer: async (l) => {
                    await new Promise((fini) => setTimeout(fini, 700));
                    await d.revocations.inserer(l);
                  },
                },
              }),
            ),
        },
        {
          cles,
          temoin,
          delaiTemoinMs: 500,
          horloge: () => new Date(heure),
          journal: { info: () => {}, error: () => {} },
        },
      );
      await retirerConsentement(A, 'sante', { ...options(), stockage: lente });
      expect((await ligne()).at(-1)).toMatchObject({ type: 'sante', temoinLe: expect.any(String) });
    });

    it('le journal ne redonne jamais un accord : le relire deux fois ne change rien', async () => {
      await couper();
      expect(await stockage.resoudre()).toBe(true);
      const apres = await exporterDonneesDe(base.stockage);
      expect(await stockage.resoudre()).toBe(false);
      expect(await exporterDonneesDe(base.stockage)).toEqual(apres);
      expect(await accords(A)).toEqual(['recuperation']);
    });

    const couper = async () => {
      const coupe = journaliser(quiEchoueAValider(base.stockage));
      await expect(retirerConsentement(A, 'sante', { stockage: coupe })).rejects.toThrow('coupure');
      expect(await accords(A)).toContain('sante');
      expect(await temoin.dernier()).toBe(2);
    };

    it('coupure entre le témoin et la base : la base ne s’ouvre pas, puis le retrait demandé est appliqué', async () => {
      await couper();
      expect(await stockage.controler()).toContain('1 entrée(s) de retard');
      expect(await stockage.resoudre()).toBe(true);
      expect(await accords(A)).toEqual(['recuperation']);
      expect(await ligne()).toHaveLength(2);
      expect(await stockage.controler()).toBeNull();
      expect(await stockage.resoudre()).toBe(false);
    });

    it('après cette coupure, la personne recommence : une seule entrée, un seul retrait', async () => {
      await couper();
      await retirerConsentement(A, 'sante', options());
      expect(await ligne()).toHaveLength(2);
      expect(await stockage.controler()).toBeNull();
    });

    it('après cette coupure, une autre personne retire le sien : les deux retraits sont faits', async () => {
      await couper();
      await retirerConsentement(B, 'recuperation', options());
      expect((await ligne()).map((l) => l.type)).toEqual(['ouverture', 'sante', 'recuperation']);
      expect(await accords(A)).toEqual(['recuperation']);
      expect(await accords(B)).toEqual(['sante']);
      expect(await stockage.controler()).toBeNull();
    });

    it('suppression de compte coupée au même endroit : le compte est fermé, pas supprimé', async () => {
      const coupe = journaliser(quiEchoueAValider(base.stockage));
      const muet = { info: () => undefined };
      await expect(supprimerCompte(A, { stockage: coupe, journal: muet })).rejects.toThrow('coupure');
      expect(await stockage.resoudre()).toBe(true);
      const compte = await base.stockage.lire((d) => d.usagers.parId(A));
      expect(compte?.motDePasse).toMatch(/^ferme-/);
    });
  });

  describe('ancienne base', () => {
    it('restaurée sans aucune marque, elle ne s’ouvre pas, et un retrait n’avale pas le retard', async () => {
      const copie = await copier();
      await retirerConsentement(A, 'sante', options());
      await retirerConsentement(B, 'sante', options());
      const rouverte = journaliser(copie);
      expect(await accords(A, copie)).toContain('sante');
      expect(await rouverte.controler()).toContain('2 entrée(s) de retard');
      expect(await rouverte.resoudre()).toBe(false);
      await retirerConsentement(A, 'recuperation', { stockage: rouverte });
      expect(await rouverte.controler()).not.toBeNull();
      // Le témoin, lui, n'a pas changé.
      expect(await stockage.controler()).toBeNull();
    });

    it('même sans retrait depuis, un seul battement suffit à la reconnaître', async () => {
      const copie = await copier();
      passer(61);
      await stockage.battre();
      expect(await journaliser(copie).controler()).toContain('plus ancienne');
    });

    it('accord redonné après le retrait : l’ancien accord de la copie reste retiré', async () => {
      const copie = await copier();
      await retirerConsentement(A, 'sante', options());
      await accorderConsentement(A, 'sante', 'fr', options());
      await stockage.battre({ force: true });
      const verdict = await evaluerPreuve(
        copie,
        await temoin.toutLire(),
        ancres(),
        cles,
        new Date(heure).toISOString(),
      );
      expect(verdict).toMatchObject({ complete: true, motifs: [] });
      const prouves = await retraitsProuvesPar(verdict, copie, cles);
      expect(prouves).toEqual(new Map([[A, new Set(['sante'])]]));
      await fermerAcces(copie, { effacerSante: prouves });
      for (const id of [A, B]) expect(await accords(id, copie)).toEqual([]);
    });
  });

  describe('base perdue : ce que le témoin prouve', () => {
    let copie: Stockage;
    const verdict = async (coupure = heure, avec: Temoin = temoin, lues = ancres()) =>
      evaluerPreuve(copie, await avec.toutLire(), lues, cles, new Date(coupure).toISOString());

    beforeEach(async () => {
      copie = await copier();
      await retirerConsentement(A, 'sante', options());
      await stockage.battre({ force: true });
    });

    it('des retraits ont pu suivre la dernière ancre : incomplet, mais daté', async () => {
      const recu = await verdict(heure + 60_000);
      expect(recu.complete).toBe(false);
      expect(recu.motifs).toEqual(['retraits inconnus entre la dernière ancre et la coupure']);
      expect(recu.prouveJusquA).toBe(new Date(heure).toISOString());
      expect(recu.depuisLaCopie.map((e) => e.type)).toEqual(['sante', 'battement']);
    });

    it.each([
      ['derniers fichiers disparus', async () => rm(fichier(3)), 'ancre 3 : non retrouvée'],
      ['fichier du milieu disparu', async () => rm(fichier(2)), 'entrées 2 à 2 : manquantes'],
      [
        'fichier tronqué',
        async () => writeFile(fichier(2), (await readFile(fichier(2))).subarray(0, 40)),
        'entrée 2 : illisible',
      ],
      ['fichier recopié sous un autre numéro', async () => copyFile(fichier(2), fichier(4)), 'entrée 4 : illisible'],
      [
        'un bit changé',
        async () => {
          const octets = await readFile(fichier(2));
          octets[30]! ^= 1;
          await writeFile(fichier(2), octets);
        },
        'entrée 2 : illisible',
      ],
    ])('%s : rien n’est prouvé', async (_, abimer, motif) => {
      await abimer();
      const recu = await verdict();
      expect(recu).toMatchObject({ complete: false, prouveJusquA: null, depuisLaCopie: [] });
      expect(recu.motifs).toContain(motif);
      expect(await stockage.controler()).not.toBeNull();
    });

    it('sans ancre, sans témoin, ou avec le témoin d’un autre journal : rien n’est prouvé', async () => {
      expect(await verdict(heure, temoin, [])).toMatchObject({ complete: false, prouveJusquA: null });
      const vide = await mkdtemp(path.join(os.tmpdir(), 'runax-temoin-'));
      try {
        const etranger = creerTemoinDossier(vide, cles);
        expect(await verdict(heure, etranger)).toMatchObject({ complete: false, prouveJusquA: null });
        const autre = await fabrique();
        autres.push(autre);
        await journaliser(autre.stockage, etranger).battre({ force: true });
        const recu = await verdict(heure, etranger, ancres().slice(-1));
        expect(recu.motifs).toContain('la copie et le témoin ne viennent pas du même journal');
        expect(recu.prouveJusquA).toBeNull();
      } finally {
        await rm(vide, { recursive: true, force: true });
      }
    });

    it('base et témoin perdus ensemble : la copie hors de l’hébergement prouve jusqu’à sa dernière ancre', async () => {
      const dehors = await mkdtemp(path.join(os.tmpdir(), 'runax-dehors-'));
      try {
        expect(await copierTemoin(dossier, dehors, cles)).toEqual({ copies: 3, ...sansEcart });
        expect(await copierTemoin(dossier, dehors, cles)).toEqual({ copies: 0, ...sansEcart });
        const connues = ancres();
        await retirerConsentement(B, 'sante', options());
        passer(60);
        await stockage.battre();
        await rm(dossier, { recursive: true });
        const loin = creerTemoinDossier(dehors, cles);
        expect(await verdict(heure, loin, connues)).toMatchObject({
          complete: false,
          prouveJusquA: connues.at(-1)?.le,
        });
        // Les ancres plus récentes montrent ce qui manque à la copie : elle ne prouve alors plus rien.
        expect(await verdict(heure, loin)).toMatchObject({ complete: false, prouveJusquA: null });
      } finally {
        await rm(dehors, { recursive: true, force: true });
      }
    });

    it('une entrée fabriquée sans la clé, ou une suite réordonnée, se voit', async () => {
      const { entrees } = await temoin.toutLire();
      const [un, deux, trois] = entrees as [EntreeRevocation, EntreeRevocation, EntreeRevocation];
      const defauts = (...suite: EntreeRevocation[]) => defautsDeSuite(cles, suite).length;
      expect(defauts(un, deux, trois)).toBe(0);
      expect(defauts(un, trois, deux)).toBeGreaterThan(0);
      expect(defauts(un, deux, deux, trois)).toBeGreaterThan(0);
      expect(defauts(un, { ...deux, type: 'battement' }, trois)).toBeGreaterThan(0);
      expect(defauts(un, { ...deux, le: '2020-01-01T00:00:00.000Z' }, trois)).toBeGreaterThan(0);
    });
  });

  it('témoin abîmé, base intacte : la réparation remet ce qui manque et ne remplace rien', async () => {
    await retirerConsentement(A, 'sante', options());
    await rm(fichier(2));
    expect(await stockage.controler()).toContain('entrée 2');
    expect(await stockage.reparer()).toBe(1);
    expect(await stockage.controler()).toBeNull();
    await writeFile(fichier(1), 'abîmé');
    expect(await stockage.reparer()).toBe(0);
    expect(await stockage.controler()).not.toBeNull();
  });
}
