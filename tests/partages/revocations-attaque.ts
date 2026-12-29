/**
 * Contre-lecture du journal des révocations (SEC-P0-B) : tests adversariaux, sur les deux stockages. Données fictives.
 *
 * « DÉFAUT CORRIGÉ » : le test était rouge sur la première version du journal. « TIENT » : elle résistait déjà.
 */
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { definirPartagesSuivi, retirerRoleCoach } from '@/lib/serveur/coaching';
import { supprimerCompte } from '@/lib/serveur/comptes';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { definirPartage, supprimerSortie } from '@/lib/serveur/journal';
import { verifierRevocationsAuDemarrage } from '@/lib/serveur/demarrage';
import { defautsDeSuite, deriverCles } from '@/lib/serveur/revocations/journal';
import { evaluerPreuve } from '@/lib/serveur/revocations/preuve';
import { lireAncres } from '@/lib/serveur/revocations/ancres';
import { creerStockageJournalise, type StockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier, nomDeConfirmation, nomDEntree, type Temoin } from '@/lib/serveur/revocations/temoin';
import { exporterDonneesDe, importerDonnees } from './revocations-copie';
import { insererUsagers, SAISIE_MAIN, usagerDeTest, type StockageDeTest } from './stockages';

export const CLE_ATTAQUE = Buffer.alloc(32, 9);
export const clesAttaque = deriverCles(CLE_ATTAQUE);

/** Un stockage de test qu'un autre processus peut rouvrir : variables d'environnement de l'application. */
export interface StockageAttaque extends StockageDeTest {
  acces: Record<string, string>;
}

const A = 'att-a';
const B = 'att-b';
const C = 'att-c';
const COACH = 'att-coach';
export const attendre = (ms: number) => new Promise<void>((fini) => setTimeout(fini, ms));
const muet = { info: () => undefined };

/** Processus enfant : la vraie composition de l'application (stockageDeInstance), tuée par SIGKILL. */
export const ENFANT = `
import { stockageDeInstance } from '@/lib/serveur/depots';
import { definirPartagesSuivi } from '@/lib/serveur/coaching';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
const stockage = stockageDeInstance();
const compte = process.env.ATT_COMPTE ?? 'att-a';
const dire = (t) => process.stdout.write(t + '\\n');
for (let i = 0; ; i++) {
  if (process.env.ATT_MODE === 'partages') {
    await definirPartagesSuivi('att-a', 'att-suivi', ['journal', 'plans', 'tests'], { stockage });
    dire('pret');
    await definirPartagesSuivi('att-a', 'att-suivi', [], { stockage });
  } else {
    await accorderConsentement(compte, 'sante', 'fr', { stockage });
    dire('pret');
    await retirerConsentement(compte, 'sante', { stockage });
  }
  dire('retire ' + i);
}
`;

export function lancerEnfant(source: string, env: Record<string, string>) {
  const enfant = spawn(
    process.execPath,
    ['--import', './scripts/chargeur-ts.mjs', '--input-type=module', '-e', source],
    { cwd: process.cwd(), env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let sortie = '';
  let erreurs = '';
  enfant.stdout.on('data', (d) => (sortie += String(d)));
  enfant.stderr.on('data', (d) => (erreurs += String(d)));
  const fini = new Promise<void>((resoudre) => enfant.on('close', () => resoudre()));
  return { enfant, fini, sortie: () => sortie, erreurs: () => erreurs };
}

export function suiteAttaque(fabrique: () => Promise<StockageAttaque>): void {
  let base: StockageAttaque;
  let dossier: string;
  let temoin: Temoin;
  let panne: boolean;
  let lignes: string[];
  let heure: number;
  let stockage: StockageJournalise;
  const autres: StockageDeTest[] = [];
  const dossiers: string[] = [];

  const nouveauDossier = async () => {
    const d = await mkdtemp(path.join(os.tmpdir(), 'runax-attaque-'));
    dossiers.push(d);
    return d;
  };
  const journaliser = (
    dessous: Stockage,
    remplace: Partial<Temoin> = {},
    delaiTemoinMs = 10_000,
    reposTemoinMs = 0,
  ) => {
    const passe = <T>(action: () => Promise<T>) => (panne ? Promise.reject(new Error('panne')) : action());
    return creerStockageJournalise(dessous, {
      cles: clesAttaque,
      temoin: {
        ajouter: (e) => passe(() => temoin.ajouter(e)),
        lire: (n) => passe(() => temoin.lire(n)),
        dernier: () => passe(() => temoin.dernier()),
        toutLire: () => passe(() => temoin.toutLire()),
        confirmer: (e) => passe(() => temoin.confirmer(e)),
        dernierConfirme: () => passe(() => temoin.dernierConfirme()),
        ...remplace,
      },
      delaiTemoinMs,
      reposTemoinMs,
      horloge: () => new Date(heure),
      journal: { info: (l: string) => void lignes.push(l), error: (l: string) => void lignes.push(l) },
    });
  };
  /** La base échoue au moment de valider : le témoin, lui, a déjà tout reçu. */
  const quiEchoueAValider = (dessous: Stockage): Stockage => ({
    ...dessous,
    transaction: (action) =>
      dessous.transaction(async (d: Depots) => {
        await action(d);
        throw new Error('coupure');
      }),
  });
  const coupe = () => journaliser(quiEchoueAValider(base.stockage));
  const options = (s: Stockage = stockage) => ({ stockage: s, maintenant: new Date(heure) });
  const lignesDe = (s: Stockage = base.stockage) => s.lire((d) => d.revocations.liste());
  const accords = async (id: string, s: Stockage = base.stockage) =>
    (await s.lire((d) => d.consentements.de(id))).filter((c) => c.retireLe === null).map((c) => c.type);
  const partagesOuverts = async () =>
    (await base.stockage.lire((d) => d.partagesSuivi.liste({ usagerId: A, retireLe: null }))).length;
  const ancres = () => lireAncres(lignes.join('\n')).ancres;
  const fichier = (numero: number) => path.join(dossier, nomDEntree(numero));
  const copier = async () => {
    const copie = await fabrique();
    autres.push(copie);
    await importerDonnees(copie.stockage, await exporterDonneesDe(base.stockage));
    return copie.stockage;
  };
  const suivre = async (id: string, athleteId: string) => {
    const quand = new Date(heure).toISOString();
    await base.stockage.transaction((d) =>
      d.affectations.inserer({
        id,
        coachId: COACH,
        athleteId,
        statut: 'active',
        proposeeParId: COACH,
        proposeeLe: quand,
        repondueLe: quand,
        termineeLe: null,
      }),
    );
  };
  const sortiePartagee = async (id: string) => {
    const quand = new Date(heure).toISOString();
    await base.stockage.transaction((d) =>
      d.sorties.inserer({
        id,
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
      }),
    );
  };
  const commande = (...args: string[]) => {
    const r = spawnSync(
      process.execPath,
      ['--import', './scripts/chargeur-ts.mjs', 'scripts/revocations.ts', ...args],
      {
        cwd: process.cwd(),
        encoding: 'utf8',
        env: {
          ...process.env,
          ...base.acces,
          RUNAX_REVOCATIONS_CLE: CLE_ATTAQUE.toString('base64'),
          RUNAX_REVOCATIONS_DOSSIER: dossier,
        },
      },
    );
    return { code: r.status, texte: r.stdout + r.stderr };
  };

  beforeEach(async () => {
    base = await fabrique();
    dossier = await nouveauDossier();
    temoin = creerTemoinDossier(dossier, clesAttaque);
    panne = false;
    lignes = [];
    heure = Date.parse('2026-12-20T10:00:00.000Z');
    stockage = journaliser(base.stockage);
    await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(B), usagerDeTest(C), usagerDeTest(COACH));
    for (const id of [A, B, C]) {
      await accorderConsentement(id, 'sante', 'fr', options());
      await accorderConsentement(id, 'recuperation', 'fr', options());
    }
    await stockage.battre();
    heure += 60_000;
  });
  afterEach(async () => {
    await base.fermer();
    for (const copie of autres.splice(0)) await copie.fermer();
    for (const d of dossiers.splice(0)) await rm(d, { recursive: true, force: true });
  });

  describe('coupure : plus d’une entrée d’avance au témoin', () => {
    it('DÉFAUT CORRIGÉ · une personne reprend deux partages d’un coup, la base ne valide pas : la reprise doit aboutir', async () => {
      await suivre('att-suivi', A);
      await definirPartagesSuivi(A, 'att-suivi', ['journal', 'plans'], options());
      await expect(definirPartagesSuivi(A, 'att-suivi', [], options(coupe()))).rejects.toThrow('coupure');
      expect(await temoin.dernier()).toBe(3);
      expect(await stockage.resoudre()).toBe(true);
      expect(await stockage.controler()).toBeNull();
      expect(await partagesOuverts()).toBe(0);
    });

    it('DÉFAUT CORRIGÉ · le même geste, recommencé après la coupure, doit être prouvé au témoin', async () => {
      await suivre('att-suivi', A);
      await definirPartagesSuivi(A, 'att-suivi', ['journal', 'plans'], options());
      await expect(definirPartagesSuivi(A, 'att-suivi', [], options(coupe()))).rejects.toThrow('coupure');
      await definirPartagesSuivi(A, 'att-suivi', [], options());
      expect(await partagesOuverts()).toBe(0);
      expect((await lignesDe()).filter((l) => l.temoinLe === null)).toEqual([]);
      expect(await stockage.controler()).toBeNull();
    });

    it('DÉFAUT CORRIGÉ · l’équipe retire un coach qui suit deux personnes, coupure : la base doit pouvoir se rouvrir', async () => {
      await suivre('att-suivi-a', A);
      await suivre('att-suivi-b', B);
      await base.stockage.transaction((d) =>
        d.coachs.inserer({ usagerId: COACH, accordeLe: new Date(heure).toISOString(), accordeParId: COACH }),
      );
      const vue = { usagerId: COACH, estAdmin: true };
      await expect(retirerRoleCoach(vue as never, COACH, options(coupe()))).rejects.toThrow('coupure');
      expect(await temoin.dernier()).toBe(3);
      await stockage.resoudre();
      expect(await stockage.controler()).toBeNull();
    });

    it('DÉFAUT CORRIGÉ · deux coupures de suite, une personne puis une autre : les deux retraits doivent finir par tenir', async () => {
      await expect(retirerConsentement(A, 'sante', options(coupe()))).rejects.toThrow('coupure');
      await expect(retirerConsentement(B, 'sante', options(coupe()))).rejects.toThrow('coupure');
      await retirerConsentement(C, 'sante', options());
      await stockage.resoudre();
      expect(await stockage.controler()).toBeNull();
      expect(await accords(A)).toEqual(['recuperation']);
    });

    it('DÉFAUT CORRIGÉ · premier retrait après l’activation, coupé avant la validation : rien ne reste bloqué', async () => {
      const neuve = await fabrique();
      autres.push(neuve);
      dossier = await nouveauDossier();
      temoin = creerTemoinDossier(dossier, clesAttaque);
      await insererUsagers(neuve.stockage, usagerDeTest(A));
      await accorderConsentement(A, 'sante', 'fr', options(neuve.stockage));
      await expect(
        retirerConsentement(A, 'sante', options(journaliser(quiEchoueAValider(neuve.stockage)))),
      ).rejects.toThrow('coupure');
      const ouverte = journaliser(neuve.stockage);
      // L'ouverture du journal est validée avant tout retrait : cette coupure n'a rien laissé au témoin. La personne a vu une
      // erreur, et son accord est inchangé, comme pour toute écriture refusée ; elle recommence et tout est prouvé.
      expect(await temoin.dernier()).toBe(0);
      expect(await ouverte.controler()).toBeNull();
      expect(await retirerConsentement(A, 'sante', options(ouverte))).toBe(true);
      expect(await accords(A, neuve.stockage)).toEqual([]);
      expect(await temoin.dernier()).toBe(2);
      expect(await ouverte.controler()).toBeNull();
    });
  });

  describe('pannes simultanées : le journal et son témoin divergent', () => {
    it('DÉFAUT CORRIGÉ · coupure, puis témoin en panne pendant un autre retrait : au retour du témoin, tout doit concorder', async () => {
      await expect(retirerConsentement(A, 'sante', options(coupe()))).rejects.toThrow('coupure');
      panne = true;
      expect(await retirerConsentement(B, 'sante', options())).toBe(true);
      panne = false;
      heure += 61 * 60_000;
      await stockage.battre().catch(() => undefined);
      await stockage.resoudre();
      expect(await stockage.controler()).toBeNull();
      expect(await accords(A)).toEqual(['recuperation']);
    });

    it('DÉFAUT CORRIGÉ · témoin lent, sans aucune panne : l’écriture arrivée en retard ne doit pas bloquer le journal', async () => {
      const enCours: Promise<unknown>[] = [];
      const lent = journaliser(
        base.stockage,
        {
          ajouter: (e) => {
            const ecriture = attendre(150).then(() => temoin.ajouter(e));
            enCours.push(ecriture);
            return ecriture;
          },
        },
        50,
      );
      heure += 61 * 60_000;
      // Trois tours de tâches : chaque battement dépasse le délai, est annulé en base, puis arrive au témoin.
      for (let i = 0; i < 3; i++) {
        await lent.battre().catch(() => undefined);
        await Promise.all(enCours);
      }
      // Le témoin redevient rapide : un retrait et un battement ordinaires doivent suffire.
      await retirerConsentement(A, 'sante', options());
      await stockage.battre({ force: true }).catch(() => undefined);
      await stockage.resoudre();
      expect(await stockage.controler()).toBeNull();
    });
  });

  describe('réactivation, ou copie déclarée complète à tort', () => {
    it('DÉFAUT CORRIGÉ · horloge en avance au battement, puis corrigée : la copie ne doit pas être dite complète', async () => {
      const copie = await copier();
      heure += 24 * 60 * 60_000;
      await stockage.battre({ force: true });
      const connues = ancres();
      heure -= 24 * 60 * 60_000 - 60_000;
      const temoinCopie = await temoin.toutLire();
      // Retrait réel après la dernière ancre ; la base et la fin du témoin sont ensuite perdues.
      await retirerConsentement(A, 'sante', options());
      heure += 60_000;
      const verdict = await evaluerPreuve(copie, temoinCopie, connues, clesAttaque, new Date(heure).toISOString());
      expect(verdict.complete).toBe(false);
    });

    it('DÉFAUT CORRIGÉ · journal coupé (variables retirées) sur une base qui en porte un : le serveur ne démarre pas', async () => {
      // Rien ne peut le deviner après coup : c'est au démarrage que cette situation est refusée.
      const arrets: number[] = [];
      const refus: string[] = [];
      const journal = { error: (l: string) => void refus.push(l), warn: () => undefined };
      await verifierRevocationsAuDemarrage(
        () => base.stockage,
        (code) => void arrets.push(code),
        journal,
      );
      expect(arrets).toEqual([1]);
      expect(refus.join()).toContain('ses réglages sont absents');
    });

    it('DÉFAUT CORRIGÉ · ligne d’ancre à la date changée : l’heure doit être comparée à celle de l’entrée signée', async () => {
      const copie = await copier();
      await stockage.battre({ force: true });
      const fausses = lireAncres(lignes.join('\n').replaceAll('le=2026-12-20', 'le=2026-12-29')).ancres;
      expect(fausses).toHaveLength(2);
      const coupure = '2026-12-28T00:00:00.000Z';
      const verdict = await evaluerPreuve(copie, await temoin.toutLire(), fausses, clesAttaque, coupure);
      expect(verdict.complete).toBe(false);
    });

    it('DÉFAUT CORRIGÉ · suppression confirmée, puis base ramenée en arrière sous l’application : le compte ne doit pas revenir', async () => {
      const copie = await copier();
      await supprimerCompte(A, { ...options(), journal: muet });
      // L'application tourne encore : le tour de tâches suivant bat le journal sur la base restaurée.
      const rouverte = journaliser(copie);
      expect(await rouverte.controler()).toContain('1 entrée(s) de retard');
      heure += 61 * 60_000;
      await rouverte.battre().catch(() => undefined);
      const revenu = (await copie.lire((d) => d.usagers.parId(A))) !== null;
      expect({ revenu, refusee: (await rouverte.controler()) !== null }).not.toEqual({ revenu: true, refusee: false });
    });

    it('CONSTAT · base ancienne et fin du témoin perdue : vue par sa confirmation, invisible si elle est perdue aussi', async () => {
      const copie = await copier();
      await retirerConsentement(A, 'sante', options());
      await rm(fichier(2));
      expect(await journaliser(copie).controler()).toContain('plus ancienne');
      await rm(path.join(dossier, nomDeConfirmation(2)));
      // LIMITE : seules les ancres du journal du serveur le montreraient, et le démarrage ne les lit pas.
      expect(await journaliser(copie).controler()).toBeNull();
      expect(await accords(A, copie)).toContain('sante');
    });

    it('DÉFAUT CORRIGÉ · suppression coupée puis reprise : le compte « fermé » ne doit garder aucun accord de santé', async () => {
      await expect(supprimerCompte(A, { ...options(coupe()), journal: muet })).rejects.toThrow('coupure');
      expect(await stockage.resoudre()).toBe(true);
      expect(await accords(A)).toEqual([]);
    });
  });

  it('DÉFAUT CORRIGÉ · sortie partagée puis supprimée : ce retrait doit avoir une entrée, une copie la republierait', async () => {
    await sortiePartagee('att-sortie');
    await supprimerSortie(A, 'att-sortie', options());
    expect((await lignesDe()).map((l) => l.type)).toEqual(['ouverture', 'sortie']);
  });

  describe('confidentialité', () => {
    it('DÉFAUT CORRIGÉ · la base seule, sans la clé, ne doit pas relier une entrée à une personne', async () => {
      // Horloges réalistes : quelques millisecondes séparent le geste et l'entrée.
      const suivi = async (id: string, geste: (quand: Date) => Promise<unknown>) => {
        heure += 7 * 60_000;
        const quand = new Date(heure);
        heure += 4;
        await geste(quand);
        return id;
      };
      await suivi(B, (maintenant) => retirerConsentement(B, 'sante', { stockage, maintenant }));
      await suivi(A, (maintenant) => retirerConsentement(A, 'recuperation', { stockage, maintenant }));
      await suivi(A, (maintenant) => supprimerCompte(A, { stockage, maintenant, journal: muet }));
      // Lecture seule de la base, comme quelqu'un qui en aurait une copie : ni clé, ni témoin.
      const { entrees, audit, retires } = await base.stockage.lire(async (d) => ({
        entrees: await d.revocations.liste(),
        audit: await d.audit.suppressionsDeComptes(),
        retires: (await d.consentements.de(B)).filter((c) => c.retireLe !== null),
      }));
      const proche = (le: string) =>
        entrees.find((e) => Math.abs(Date.parse(e.le) - Date.parse(le)) < 1000 && e.type !== 'ouverture');
      const empreinteDeB = retires.map((c) => proche(c.retireLe!)?.compte)[0];
      const suppression = audit.find((e) => e.cibleId === A)!;
      const empreinteDeA = proche(suppression.creeLe)?.compte;
      const histoireDeA = entrees.filter((e) => e.compte === empreinteDeA).map((e) => e.type);
      // L'heure relie une entrée au geste que la base raconte déjà (accord retiré, suppression à l'audit). Elle ne doit rien
      // apprendre de plus : ni ses autres entrées, ni celles d'une autre personne.
      expect(histoireDeA).toEqual(['compte']);
      expect(entrees.filter((e) => e.compte === empreinteDeB)).toHaveLength(1);
      expect(new Set(entrees.map((e) => e.compte)).size).toBe(entrees.length);
    });

    it('DÉFAUT CORRIGÉ · la taille d’un fichier chiffré ne doit pas dire quel accord a été retiré', async () => {
      await retirerConsentement(A, 'sante', options());
      await retirerConsentement(A, 'recuperation', options());
      await supprimerCompte(B, { ...options(), journal: muet });
      const tailles = await Promise.all([2, 3, 4].map(async (n) => (await stat(fichier(n))).size));
      expect(new Set(tailles).size).toBe(1);
    });

    it('TIENT · commandes, journaux et fichiers ne nomment ni compte ni type', async () => {
      await retirerConsentement(A, 'sante', options());
      await rm(fichier(1));
      const avant = await readdir(dossier);
      const etat = commande('etat');
      expect(etat.code).toBe(1);
      expect(await readdir(dossier)).toEqual(avant);
      const textes = [
        etat.texte,
        commande('copier', '--vers', path.join(fichier(2), 'impossible')).texte,
        lignes.join('\n'),
      ];
      for (const texte of textes) expect(texte).not.toMatch(/att-|sante|example\.test|postgres:|runax-attaque/);
    });
  });

  describe('copie hors de l’hébergement', () => {
    it('DÉFAUT CORRIGÉ · fichier abîmé à la source : la commande ne doit pas annoncer une copie sans problème', async () => {
      await retirerConsentement(A, 'sante', options());
      await writeFile(fichier(2), 'abîmé');
      const r = commande('copier', '--vers', path.join(await nouveauDossier(), 'dehors'));
      expect(r.texte).toContain('Copie');
      expect(r.code).toBe(1);
    });

    it('DÉFAUT CORRIGÉ · témoin vidé alors que la copie en sait plus : la commande doit le signaler', async () => {
      await retirerConsentement(A, 'sante', options());
      const dehors = path.join(await nouveauDossier(), 'dehors');
      expect(commande('copier', '--vers', dehors).code).toBe(0);
      await rm(fichier(1));
      await rm(fichier(2));
      const r = commande('copier', '--vers', dehors);
      expect(r.texte).toContain('Copie');
      expect(r.code).toBe(1);
    });

    it('DÉFAUT CORRIGÉ · entrée réécrite par « reparer » : la même entrée ne doit pas passer pour un désaccord', async () => {
      await retirerConsentement(A, 'sante', options());
      const dehors = path.join(await nouveauDossier(), 'dehors');
      expect(commande('copier', '--vers', dehors).code).toBe(0);
      await rm(fichier(2));
      expect(await stockage.reparer()).toBe(1);
      expect(await stockage.controler()).toBeNull();
      expect(commande('copier', '--vers', dehors)).toMatchObject({ code: 0 });
    });

    it('TIENT · copie interrompue : un fichier provisoire laissé là ne compte pas, et la reprise complète', async () => {
      await retirerConsentement(A, 'sante', options());
      const dehors = path.join(await nouveauDossier(), 'dehors');
      await mkdir(dehors);
      await writeFile(path.join(dehors, `.${nomDEntree(1)}.abcdef`), 'moitié');
      await copyFile(fichier(1), path.join(dehors, nomDEntree(1)));
      expect(commande('copier', '--vers', dehors)).toMatchObject({ code: 0 });
      const lecture = await creerTemoinDossier(dehors, clesAttaque).toutLire();
      expect(lecture.illisibles).toEqual([]);
      expect(defautsDeSuite(clesAttaque, lecture.entrees)).toEqual([]);
      expect(lecture.entrees).toHaveLength(2);
    });
  });

  describe('démarrage et attente', () => {
    it('DÉFAUT CORRIGÉ · un retrait normal pendant le contrôle ne doit pas refuser le démarrage d’une seconde instance', async () => {
      // Seconde instance qui démarre (déploiement sans coupure) : la première sert encore.
      const seconde = journaliser(base.stockage, {
        toutLire: async () => {
          const lecture = await temoin.toutLire();
          await retirerConsentement(A, 'sante', options());
          return lecture;
        },
      });
      expect(await seconde.controler()).toBeNull();
    });

    it('DÉFAUT CORRIGÉ · témoin muet au démarrage : le contrôle doit rendre une réponse, pas attendre sans fin', async () => {
      const bloque = journaliser(base.stockage, { toutLire: () => new Promise(() => undefined) }, 50);
      const reponse = await Promise.race([bloque.controler(), attendre(2000).then(() => 'sans réponse')]);
      expect(reponse).not.toBe('sans réponse');
    });

    it('DÉFAUT CORRIGÉ (JSON) · témoin muet : le reste de l’application n’attend jamais plus d’un délai', async () => {
      const bloque = journaliser(
        base.stockage,
        {
          ajouter: () => new Promise(() => undefined),
          lire: () => new Promise(() => undefined),
          dernier: () => new Promise(() => undefined),
        },
        500,
      );
      const retrait = retirerConsentement(A, 'sante', options(bloque));
      await attendre(20);
      const debut = performance.now();
      await base.stockage.transaction((d) => d.usagers.modifierMotDePasse(C, 'autre-chose'));
      const attente = performance.now() - debut;
      expect(await retrait).toBe(true);
      // Un fichier JSON n'a qu'une file d'écriture : l'attente existe, bornée à un seul délai (500 ms ici), pas à plusieurs.
      expect(attente).toBeLessThan(1000);
    });
  });

  describe('vraies interruptions : SIGKILL', () => {
    /** Tue l'application en plein travail, plusieurs fois ; après chaque mort, la reprise documentée doit suffire. */
    async function tuer(mode: string, entrees: number, tours: number, verifier: (sortie: string) => Promise<void>) {
      const env = {
        ...base.acces,
        ATT_MODE: mode,
        RUNAX_REVOCATIONS_CLE: CLE_ATTAQUE.toString('base64'),
        RUNAX_REVOCATIONS_DOSSIER: dossier,
      };
      heure = Date.now();
      let orphelines = 0;
      for (let tour = 0; tour < tours; tour++) {
        const e = lancerEnfant(ENFANT, env);
        const limite = Date.now() + 20_000;
        while (!e.sortie().includes('retire 1') && Date.now() < limite && e.enfant.exitCode === null) await attendre(2);
        if (e.erreurs() !== '') e.enfant.kill('SIGKILL');
        expect(e.erreurs()).toBe('');
        // Un tour sur quatre, la mort tombe n'importe quand ; sinon, dès que le témoin a reçu ces entrées.
        if (tour % 4 === 3) await attendre((tour * 5) % 23);
        else {
          const cible = readdirSync(dossier).filter((n) => n.endsWith('.revocation')).length + entrees;
          while (readdirSync(dossier).filter((n) => n.endsWith('.revocation')).length < cible && Date.now() < limite) {
            await new Promise(setImmediate);
          }
        }
        e.enfant.kill('SIGKILL');
        await e.fini;
        await attendre(150);
        heure = Date.now();
        if ((await stockage.controler()) !== null) orphelines += 1;
        await stockage.resoudre();
        expect({ tour, raison: await stockage.controler() }).toEqual({ tour, raison: null });
        await verifier(e.sortie());
      }
      return orphelines;
    }

    it('TIENT · retraits d’accord en boucle, tués douze fois : aucun retrait confirmé perdu, reprise complète', async () => {
      let total = 0;
      const orphelines = await tuer('accords', 1, 12, async (sortie) => {
        const confirmes = sortie.split('\n').filter((l) => l.startsWith('retire ')).length;
        expect(confirmes).toBeGreaterThan(0);
        const entrees = (await lignesDe()).filter((l) => l.type === 'sante').length;
        const retires = (await base.stockage.lire((d) => d.consentements.de(A))).filter(
          (c) => c.type === 'sante' && c.retireLe !== null,
        ).length;
        total += confirmes;
        expect(entrees).toBe(retires);
        expect(retires).toBeGreaterThanOrEqual(total);
      });
      // La fenêtre visée a bien été atteinte : sans cela, le test ne prouverait rien.
      expect(orphelines).toBeGreaterThan(0);
      if (process.env.ATT_TRACE) process.stderr.write(`[attaque] orphelines : ${orphelines} sur 12\n`);
    }, 110_000);

    it('DÉFAUT CORRIGÉ · trois partages repris d’un coup, en boucle, tués : la reprise documentée doit suffire', async () => {
      await suivre('att-suivi', A);
      await tuer('partages', 2, 12, async () => undefined);
    }, 110_000);
  });

  it('TIENT · retraits, suppressions et battements mêlés : suite continue, tout retrait appliqué', async () => {
    const ids = Array.from({ length: 24 }, (_, i) => `att-n${i}`);
    await insererUsagers(stockage, ...ids.map((id) => usagerDeTest(id)));
    for (const id of ids) await accorderConsentement(id, 'sante', 'fr', options());
    await sortiePartagee('att-sortie');
    await Promise.all([
      ...ids.map((id, i) =>
        i % 3 === 0
          ? supprimerCompte(id, { ...options(), journal: muet })
          : retirerConsentement(id, 'sante', options()),
      ),
      definirPartage(A, 'att-sortie', 'prive', false, options()),
      ...[1, 2, 3].map(() => stockage.battre({ force: true })),
    ]);
    const locales = await lignesDe();
    expect(locales).toHaveLength(1 + 24 + 1 + 3);
    expect(await stockage.controler()).toBeNull();
    for (const id of ids) expect(await accords(id)).toEqual([]);
  });
}
