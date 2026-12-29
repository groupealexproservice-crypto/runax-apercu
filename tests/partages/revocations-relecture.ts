/**
 * Seconde contre-lecture du journal des révocations (SEC-P0-B) : protocole refait. Données fictives.
 *
 * « DÉFAUT CORRIGÉ » : rouge sur le commit relu (d6406f3). « LIMITE » : constat gardé, écrit dans la conception.
 * « TIENT » : le protocole a résisté.
 */
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { definirPartagesSuivi } from '@/lib/serveur/coaching';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { verifierRevocationsAuDemarrage } from '@/lib/serveur/demarrage';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import type { SortieStockee } from '@/lib/serveur/modele';
import type { RevocationStockee } from '@/lib/serveur/modele-decrit';
import { supprimerSortie } from '@/lib/serveur/journal';
import { definirSelectionLab, selectionPourCoach } from '@/lib/serveur/performance-lab';
import {
  deriverCles,
  designe,
  rangDeCle,
  type ClesRevocations,
  type EntreeRevocation,
} from '@/lib/serveur/revocations/journal';
import { evaluerPreuve } from '@/lib/serveur/revocations/preuve';
import { lireAncres } from '@/lib/serveur/revocations/ancres';
import { creerStockageJournalise, type StockageJournalise } from '@/lib/serveur/revocations/stockage';
import { copierTemoin, creerTemoinDossier, nomDEntree, type Temoin } from '@/lib/serveur/revocations/temoin';
import { exporterDonneesDe, importerDonnees } from './revocations-copie';
import { insererUsagers, SAISIE_MAIN, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

export const clesRelecture = deriverCles(Buffer.alloc(32, 7));
/** Après un changement : la clé d'avant relit seulement. */
const clesSuivantes = deriverCles(Buffer.alloc(32, 9), [Buffer.alloc(32, 7)]);
const A = 'rel-a';
const B = 'rel-b';
const C = 'rel-c';
const COACH = 'rel-coach';
const SUIVI = 'rel-suivi';
const HEURE = Date.parse('2026-12-20T10:00:00.000Z');
export const attendre = (ms: number) => new Promise<void>((fini) => setTimeout(fini, ms));

async function preparerComptes(stockage: Stockage): Promise<void> {
  await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(B), usagerDeTest(C), usagerDeTest(COACH));
  const quand = new Date(HEURE - 1000).toISOString();
  await stockage.transaction(async (d) => {
    await d.coachs.inserer({ usagerId: COACH, accordeLe: quand, accordeParId: COACH });
    await d.affectations.inserer({
      id: SUIVI,
      coachId: COACH,
      athleteId: A,
      statut: 'active',
      proposeeParId: COACH,
      proposeeLe: quand,
      repondueLe: quand,
      termineeLe: null,
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Explorateur : une panne à chaque point, puis une seconde, puis la reprise.
// ---------------------------------------------------------------------------------------------------------------------

/** Témoin en mémoire : mêmes règles que le dossier (un numéro ne s'écrit qu'une fois), avec un contrôle à l'arrivée. */
class TemoinMemoire {
  entrees = new Map<number, EntreeRevocation>();
  confirmees = new Map<number, ClesRevocations>();
  private readonly aLArrivee: (e: EntreeRevocation, fin: number) => Promise<void>;
  constructor(aLArrivee: (e: EntreeRevocation, fin: number) => Promise<void>) {
    this.aLArrivee = aLArrivee;
  }
  readonly fin = () => Math.max(0, ...this.entrees.keys());
  async ajouter(e: EntreeRevocation) {
    if (this.entrees.has(e.numero)) return false;
    this.entrees.set(e.numero, structuredClone(e));
    await this.aLArrivee(e, this.fin());
    return true;
  }
  /** Comme le vrai témoin, chiffré : ce qu'une clé inconnue de cette instance a écrit lui est illisible. */
  acces(cles: ClesRevocations): Temoin {
    const lisible = <T extends EntreeRevocation | null>(e: T): T => {
      if (e && rangDeCle(cles, e) < 0) throw new Error('illisible');
      return e;
    };
    const confirmee = () => {
      const numero = Math.max(0, ...this.confirmees.keys());
      const par = this.confirmees.get(numero);
      if (par && par !== cles && !(par === clesRelecture && cles === clesSuivantes)) throw new Error('illisible');
      return numero;
    };
    return {
      ajouter: (e) => this.ajouter(e),
      lire: async (n) => structuredClone(lisible(this.entrees.get(n) ?? null)),
      dernier: async () => this.fin(),
      confirmer: async ({ numero }) => {
        if (!this.confirmees.has(numero)) this.confirmees.set(numero, cles);
      },
      dernierConfirme: async () => confirmee(),
      toutLire: async () => ({
        entrees: [...this.entrees.values()].map(lisible).sort((a, b) => a.numero - b.numero),
        illisibles: [],
        confirme: confirmee(),
      }),
    };
  }
}

/**
 * mort : le processus s'arrête APRÈS ce point, la transaction est annulée. panne : le témoin échoue à partir de ce point.
 * accroc : il échoue une fois. retard : l'opération dépasse son délai, et n'arrive au témoin que plus tard.
 * livrer : l'écriture en retard du geste précédent arrive juste AVANT ce point.
 */
type Mode = 'mort' | 'panne' | 'accroc' | 'retard' | 'livrer';
interface Faute {
  point: number;
  mode: Mode;
}
type Geste = 'partages' | 'sante' | 'battement' | 'reprise';
type Point = 'temoin' | 'base' | 'validation' | 'apres-validation';

class Coupure extends Error {}

/** Une instance de l'application, dont chaque appel au témoin et à la base est un point numéroté. */
function instanceFautive(
  base: Stockage,
  temoin: Temoin,
  faute: Faute | null,
  outils: {
    enRetard: (() => Promise<unknown>)[];
    /** Compter aussi chaque appel à la base ; sinon le témoin et les validations seulement. */
    base: boolean;
    auPoint?: (point: number) => Promise<void>;
    signaler: (ligne: string) => void;
  },
  cles: ClesRevocations = clesRelecture,
) {
  let points = 0;
  let mort = false;
  let enPanne = false;
  const passer = async <T>(genre: Point, action: () => Promise<T>): Promise<T> => {
    if (mort) throw new Coupure();
    points += 1;
    const ici = faute?.point === points ? faute.mode : null;
    await outils.auPoint?.(points);
    if (ici === 'livrer') for (const ecriture of outils.enRetard.splice(0)) await ecriture();
    if (genre === 'temoin') {
      if (ici === 'panne') enPanne = true;
      // Une lecture en retard échoue ou réussit sans que personne l'attende encore.
      if (ici === 'retard') outils.enRetard.push(() => action().catch(() => undefined));
      if (enPanne || ici === 'accroc' || ici === 'retard') throw new Error('témoin');
    }
    const rendu = await action();
    if (ici === 'mort') {
      mort = true;
      throw new Coupure();
    }
    return rendu;
  };
  const surveiller = (d: Depots): Depots =>
    new Proxy(d, {
      get(cible, nom) {
        const depot = Reflect.get(cible, nom) as object;
        return new Proxy(depot, {
          get(interne, methode) {
            const f = Reflect.get(interne, methode) as (...a: unknown[]) => Promise<unknown>;
            return (...a: unknown[]) => {
              const appel = () => f.apply(interne, a);
              if (mort) return Promise.reject(new Coupure());
              return outils.base ? passer('base', appel) : appel();
            };
          },
        });
      },
    });
  const dessous: Stockage = {
    ...base,
    async transaction(action) {
      if (mort) throw new Coupure();
      const rendu = await base.transaction(async (d) => {
        const r = await action(surveiller(d));
        await passer('validation', async () => undefined);
        return r;
      });
      await passer('apres-validation', async () => undefined);
      return rendu;
    },
  };
  const t = Object.fromEntries(
    Object.entries(temoin).map(([nom, f]) => [
      nom,
      (...a: never[]) => passer('temoin', () => (f as (...x: never[]) => Promise<unknown>)(...a)),
    ]),
  ) as unknown as Temoin;
  const stockage = creerStockageJournalise(dessous, {
    cles,
    temoin: t,
    delaiTemoinMs: 20_000,
    reposTemoinMs: 0,
    horloge: () => new Date(HEURE),
    journal: { info: () => undefined, error: (l: string) => outils.signaler(l) },
  });
  return { stockage, points: () => points };
}

const MODES: Mode[] = ['mort', 'panne', 'accroc', 'retard'];
const GESTES: Geste[] = ['partages', 'sante', 'battement'];

/** Le monde d'un scénario : remis à neuf à chaque fois, sur la même base. */
async function creerMonde(base: Stockage, courantes: ClesRevocations = clesRelecture) {
  await preparerComptes(base);
  let serie = 0;
  let ouverture: RevocationStockee | null = null;
  const anomalies: string[] = [];
  const etat = {
    nom: '',
    temoin: null as unknown as TemoinMemoire,
    enRetard: [] as (() => Promise<unknown>)[],
    doubles: 0,
  };
  const signaler = (texte: string) => {
    if (anomalies.length < 12) anomalies.push(`${etat.nom} : ${texte}`);
  };
  const verifierAvance = async (e: EntreeRevocation, fin: number) => {
    const queue = await base.lire((d) => d.revocations.liste({}, { recentes: true, limite: 1 }));
    const tete = queue[0]?.numero ?? 0;
    const premiere = etat.temoin.entrees.get(tete + 1);
    if (fin > tete && (!premiere || fin > premiere.finLot)) signaler(`avance de ${fin - tete} (entrée ${e.numero})`);
  };
  const objets = () => ({ sante: `rel-sante-${serie}`, p1: `rel-p1-${serie}`, p2: `rel-p2-${serie}` });
  const neuf = async (nom: string) => {
    serie += 1;
    etat.nom = nom;
    etat.temoin = new TemoinMemoire(verifierAvance);
    etat.enRetard = [];
    const quand = new Date(HEURE - 500).toISOString();
    await base.transaction(async (d) => {
      await d.revocations.supprimer({ numero: { min: 1 } });
      if (ouverture) await d.revocations.inserer(ouverture);
      await d.consentements.supprimerDe(B);
      await d.partagesSuivi.supprimer({ usagerId: A });
      const { sante, p1, p2 } = objets();
      await d.consentements.inserer({
        id: sante,
        usagerId: B,
        type: 'sante',
        version: '2026-12-12',
        langue: 'fr',
        accordeLe: quand,
        retireLe: null,
      });
      for (const [id, categorie] of [
        [p1, 'journal'],
        [p2, 'plans'],
      ] as const) {
        await d.partagesSuivi.inserer({
          id,
          usagerId: A,
          affectationId: SUIVI,
          categorie,
          accordeLe: quand,
          retireLe: null,
        });
      }
    });
    if (!ouverture) {
      await instance(null, false, undefined, clesRelecture).stockage.battre();
      ouverture = (await base.lire((d) => d.revocations.liste()))[0]!;
    } else {
      const entree = { ...ouverture, temoinLe: undefined };
      etat.temoin.entrees.set(1, entree as EntreeRevocation);
      etat.temoin.confirmees.set(1, clesRelecture);
    }
  };
  const instance = (
    faute: Faute | null,
    chaqueAppel = false,
    auPoint?: (point: number) => Promise<void>,
    cles = courantes,
  ) =>
    instanceFautive(
      base,
      etat.temoin.acces(cles),
      faute,
      {
        enRetard: etat.enRetard,
        base: chaqueAppel,
        auPoint,
        signaler: (l) => {
          if (l.includes('plus ancienne')) signaler('base saine dite ancienne');
        },
      },
      cles,
    );
  /** Vrai si le geste a répondu à la personne. */
  const jouer = async (s: StockageJournalise, geste: Geste): Promise<boolean> => {
    const options = { stockage: s, maintenant: new Date(HEURE) };
    try {
      if (geste === 'partages') await definirPartagesSuivi(A, SUIVI, [], options);
      else if (geste === 'sante') await retirerConsentement(B, 'sante', options);
      else if (geste === 'reprise') await s.resoudre();
      else await s.battre({ force: true });
      return true;
    } catch (erreur) {
      if (!(erreur instanceof Coupure) && geste !== 'battement') signaler(`${geste} refusé (${String(erreur)})`);
      return false;
    }
  };
  /** Reprise documentée, puis arrivée des dernières écritures en retard, puis reprise de nouveau. Tout doit concorder. */
  const conclure = async (repondus: readonly Geste[]) => {
    for (const tour of [1, 2]) {
      const { stockage } = instance(null);
      const battu = await stockage.battre({ force: true }).catch((e: unknown) => String(e));
      if (battu !== true) signaler(`battement après reprise ${tour} : ${battu}`);
      const raison = await stockage.controler();
      if (raison !== null) signaler(`contrôle ${tour} : ${raison}`);
      if (etat.enRetard.length === 0) break;
      for (const ecriture of etat.enRetard.splice(0)) await ecriture();
    }
    const { lignes, sante, partages } = await base.lire(async (d) => ({
      lignes: await d.revocations.liste(),
      sante: await d.consentements.de(B),
      partages: await d.partagesSuivi.liste({ usagerId: A }),
    }));
    for (const [geste, type, id, retireLe] of [
      ...sante.map((c) => ['sante', 'sante', c.id, c.retireLe] as const),
      ...partages.map((p) => ['partages', 'partage', p.id, p.retireLe] as const),
    ]) {
      const inscrites = lignes.filter((l) => designe(courantes, type, id, l.id, l.objet)).length;
      if (repondus.includes(geste) && retireLe === null) signaler(`${geste} : répondu, puis perdu`);
      // Deux entrées pour un même retrait : possible (lot interrompu, puis même geste témoin en panne), sans effet.
      if (inscrites > 1) etat.doubles += 1;
      if (inscrites > 0 !== (retireLe !== null)) signaler(`${id} : retiré=${retireLe}, entrées=${inscrites}`);
    }
  };
  return { anomalies, etat, neuf, instance, jouer, conclure };
}

/** REL_PART=i/n joue tous les couples de la part i ; sinon un échantillon fixe, qui tient dans le temps de la suite. */
const PART = /^(\d+)\/(\d+)$/.exec(process.env.REL_PART ?? '');

/** `changementDeCle` : les cas où la clé change en route, joués à part pour que les deux séries avancent ensemble. */
export function suiteExplorateur(fabrique: FabriqueStockage, pas: number, changementDeCle = false): void {
  let base: StockageDeTest;
  beforeEach(async () => {
    base = await fabrique();
  });
  afterEach(() => base.fermer());
  const tracer = (texte: string) => {
    if (process.env.ATT_TRACE) process.stderr.write(`[relecture] ${texte}\n`);
  };

  if (!changementDeCle)
    it('TIENT · une panne après chaque appel au témoin et à la base, puis la reprise', async () => {
      const monde = await creerMonde(base.stockage);
      let joues = 0;
      for (const geste of [...GESTES, 'reprise' as const]) {
        for (const mode of MODES) {
          for (let point = 1; ; point += 1) {
            await monde.neuf(`${geste} ${mode}@${point}`);
            const i = monde.instance({ point, mode }, true);
            const repondu = await monde.jouer(i.stockage, geste);
            if (i.points() < point) break;
            await monde.conclure(repondu ? [geste] : []);
            joues += 1;
          }
        }
      }
      tracer(`une panne : ${joues} scénarios`);
      expect(monde.anomalies).toEqual([]);
      expect(joues).toBeGreaterThan(100);
    }, 110_000);

  /** Avec un changement de clé : la première instance a l'ancienne clé, la suivante et la reprise ont la nouvelle. */
  const deuxPannes = async (courantes: ClesRevocations, pas: number) => {
    const monde = await creerMonde(base.stockage, courantes);
    let vus = 0;
    let joues = 0;
    const [reste, diviseur] = PART ? [Number(PART[1]), Number(PART[2])] : [0, pas];
    const debut = performance.now();
    const jouer = async (g1: Geste, un: Faute, g2: Geste, deux: Faute | null) => {
      await monde.neuf(
        `${g1} ${un.mode}@${un.point}, puis ${g2} ${deux ? `${deux.mode}@${deux.point}` : 'sans panne'}`,
      );
      const premiere = monde.instance(un, false, undefined, clesRelecture);
      const r1 = await monde.jouer(premiere.stockage, g1);
      const seconde = monde.instance(deux);
      const r2 = await monde.jouer(seconde.stockage, g2);
      await monde.conclure([...(r1 ? [g1] : []), ...(r2 ? [g2] : [])]);
      joues += 1;
      return { un: premiere.points(), deux: seconde.points() };
    };
    for (const g1 of GESTES) {
      for (const m1 of MODES) {
        for (let p1 = 1, reste1 = true; reste1; p1 += 1) {
          for (const g2 of GESTES) {
            const sonde = await jouer(g1, { point: p1, mode: m1 }, g2, null);
            if (sonde.un < p1) {
              reste1 = false;
              break;
            }
            // Une panne peut allonger le second geste de quelques points : une reprise de plus.
            for (const mode of m1 === 'retard' ? ([...MODES, 'livrer'] as const) : MODES) {
              for (let point = 1; point <= sonde.deux + 6; point += 1) {
                vus += 1;
                if (vus % diviseur !== reste) continue;
                await jouer(g1, { point: p1, mode: m1 }, g2, { point, mode });
              }
            }
          }
        }
      }
    }
    tracer(
      `deux pannes : ${joues} scénarios sur ${vus}, ${monde.etat.doubles} entrées en double, ${Math.round(performance.now() - debut)} ms`,
    );
    expect(monde.anomalies).toEqual([]);
    expect(joues).toBeGreaterThan(100);
  };
  if (!changementDeCle)
    it(
      'TIENT · deux pannes de suite, écritures en retard comprises, puis la reprise',
      () => deuxPannes(clesRelecture, pas),
      600_000,
    );

  const deuxInstances = async (courantes: ClesRevocations, cles1 = courantes, cles2 = courantes) => {
    const monde = await creerMonde(base.stockage, courantes);
    let joues = 0;
    for (const avant of [null, ...GESTES]) {
      for (const g1 of GESTES) {
        for (const g2 of GESTES) {
          for (let point = 1; ; point += 1) {
            await monde.neuf(`${avant ?? 'rien'} interrompu, ${g1}, et ${g2} au point ${point}`);
            if (avant) {
              // Interrompu juste avant la validation : tout son lot est au témoin, rien dans la base.
              const point = { sante: 5, partages: 6, battement: 11, reprise: 0 }[avant];
              await monde.jouer(
                monde.instance({ point, mode: 'mort' }, false, undefined, clesRelecture).stockage,
                avant,
              );
              expect(monde.etat.temoin.fin()).toBe(avant === 'partages' ? 3 : 2);
            }
            let autre: Promise<boolean> | null = null;
            const seconde = monde.instance(null, false, undefined, cles2);
            const premiere = monde.instance(
              null,
              false,
              async (ici) => {
                if (ici !== point) return;
                autre = monde.jouer(seconde.stockage, g2);
                // Elle va au bout, ou attend le verrou de la première.
                await Promise.race([autre, attendre(4)]);
              },
              cles1,
            );
            const r1 = await monde.jouer(premiere.stockage, g1);
            if (autre === null) break;
            const r2 = await autre;
            await monde.conclure([...(r1 ? [g1] : []), ...(r2 ? [g2] : [])]);
            joues += 1;
          }
        }
      }
    }
    tracer(`deux instances : ${joues} scénarios`);
    expect(monde.anomalies).toEqual([]);
    expect(joues).toBeGreaterThan(50);
  };
  if (!changementDeCle)
    it(
      'TIENT · une seconde instance agit à chaque point de la première, avec ou sans lot interrompu avant',
      () => deuxInstances(clesRelecture),
      110_000,
    );
  if (!changementDeCle) return;
  it('TIENT · deux pannes de suite, clé changée entre les deux', () => deuxPannes(clesSuivantes, 2 * pas), 600_000);
  it(
    'TIENT · clé changée sur la seconde instance, la première garde l’ancienne',
    () => deuxInstances(clesSuivantes, clesRelecture),
    110_000,
  );
  it(
    'TIENT · clé changée sur la première instance, la seconde garde l’ancienne',
    () => deuxInstances(clesSuivantes, undefined, clesRelecture),
    110_000,
  );
}

// ---------------------------------------------------------------------------------------------------------------------

export function suiteRelecture(fabrique: FabriqueStockage): void {
  describe('défauts', () => {
    let base: StockageDeTest;
    let dossier: string;
    let temoin: Temoin;
    let heure: number;
    let lignes: string[];
    let stockage: StockageJournalise;
    const dossiers: string[] = [];
    const autres: StockageDeTest[] = [];

    const nouveauDossier = async () => {
      const d = await mkdtemp(path.join(os.tmpdir(), 'runax-relecture-'));
      dossiers.push(d);
      return d;
    };
    const journaliser = (dessous: Stockage, avec: Partial<Temoin> = {}, delaiTemoinMs = 10_000) =>
      creerStockageJournalise(dessous, {
        cles: clesRelecture,
        temoin: { ...temoin, ...avec },
        delaiTemoinMs,
        reposTemoinMs: 0,
        horloge: () => new Date(heure),
        journal: { info: (l: string) => void lignes.push(l), error: () => undefined },
      });
    const ralentir = (ms: number): Temoin => ({
      ajouter: (e) => attendre(ms).then(() => temoin.ajouter(e)),
      lire: (n) => attendre(ms).then(() => temoin.lire(n)),
      dernier: () => attendre(ms).then(() => temoin.dernier()),
      confirmer: (e) => attendre(ms).then(() => temoin.confirmer(e)),
      dernierConfirme: () => attendre(ms).then(() => temoin.dernierConfirme()),
      toutLire: () => attendre(ms).then(() => temoin.toutLire()),
    });
    const enPanne = (): Temoin => {
      const refuser = () => Promise.reject(new Error('panne'));
      return {
        ajouter: refuser,
        lire: refuser,
        dernier: refuser,
        toutLire: refuser,
        confirmer: refuser,
        dernierConfirme: refuser,
      };
    };
    /** La base échoue au moment de valider : le témoin a déjà tout reçu. */
    const coupe = () =>
      journaliser({
        ...base.stockage,
        transaction: (action) =>
          base.stockage.transaction(async (d) => {
            await action(d);
            throw new Error('coupure');
          }),
      });
    const options = (s: Stockage = stockage) => ({ stockage: s, maintenant: new Date(heure) });
    const lignesDe = (s: Stockage = base.stockage) => s.lire((d) => d.revocations.liste());
    const accords = async (id: string, s: Stockage = base.stockage) =>
      (await s.lire((d) => d.consentements.de(id))).filter((c) => c.retireLe === null).map((c) => c.type);
    const accorderEtRetirer = async (id: string, fois: number, s: Stockage) => {
      for (let i = 0; i < fois; i += 1) {
        await accorderConsentement(id, 'recuperation', 'fr', options(base.stockage));
        expect(await retirerConsentement(id, 'recuperation', options(s))).toBe(true);
      }
    };
    const copier = async () => {
      const copie = await fabrique();
      autres.push(copie);
      await importerDonnees(copie.stockage, await exporterDonneesDe(base.stockage));
      return copie.stockage;
    };
    const demarrer = async (s: Stockage) => {
      const refus: string[] = [];
      await verifierRevocationsAuDemarrage(
        () => s,
        () => undefined,
        { error: (l: string) => void refus.push(l), warn: () => undefined },
      );
      return refus;
    };

    beforeEach(async () => {
      base = await fabrique();
      dossier = await nouveauDossier();
      temoin = creerTemoinDossier(dossier, clesRelecture);
      heure = HEURE;
      lignes = [];
      await preparerComptes(base.stockage);
      for (const id of [A, B, C]) await accorderConsentement(id, 'sante', 'fr', options(base.stockage));
      stockage = journaliser(base.stockage);
      await stockage.battre();
      heure += 60_000;
    });
    afterEach(async () => {
      await base.fermer();
      for (const copie of autres.splice(0)) await copie.fermer();
      for (const d of dossiers.splice(0)) await rm(d, { recursive: true, force: true });
    });

    it('DÉFAUT CORRIGÉ · panne terminée, retraits en attente trop nombreux pour un seul délai : la reprise doit finir par aboutir', async () => {
      await accorderEtRetirer(A, 40, journaliser(base.stockage, enPanne()));
      // Témoin revenu, régulier : 10 ms par opération, 400 ms pour tout remettre, 300 ms par délai.
      const revenu = journaliser(base.stockage, ralentir(10), 300);
      const attente: number[] = [];
      for (let tour = 0; tour < 8; tour += 1) {
        await revenu.resoudre();
        attente.push((await lignesDe()).filter((l) => l.temoinLe === null).length);
      }
      expect(attente.at(-1)).toBe(0);
    }, 60_000);

    it('DÉFAUT CORRIGÉ · montage du témoin disparu puis revenu : une base saine doit pouvoir redémarrer', async () => {
      const ailleurs = `${dossier}-demonte`;
      dossiers.push(ailleurs);
      // Démonter un disque laisse voir, au même chemin, un dossier local vide.
      await rename(dossier, ailleurs);
      await mkdir(dossier);
      expect(await retirerConsentement(A, 'sante', options())).toBe(true);
      const cruRemis = (await lignesDe()).at(-1)!.temoinLe !== null;
      await rm(dossier, { recursive: true });
      await rename(ailleurs, dossier);
      expect({ cruRemis, refus: await demarrer(stockage) }).toEqual({ cruRemis: false, refus: [] });
    });

    it('base et témoin vides sans autorisation : refus, rien d’écrit ; autorisés : le journal s’ouvre, puis l’autorisation est inutile', async () => {
      const vide = await fabrique();
      autres.push(vide);
      const neuf = creerTemoinDossier(await nouveauDossier(), clesRelecture);
      const ouvrir = (premiereActivation: boolean) =>
        creerStockageJournalise(vide.stockage, {
          cles: clesRelecture,
          temoin: neuf,
          premiereActivation,
          delaiTemoinMs: 10_000,
          reposTemoinMs: 0,
          journal: { info: () => undefined, error: () => undefined },
        });
      expect((await demarrer(ouvrir(false))).join()).toContain('première activation');
      expect([await neuf.dernier(), (await lignesDe(vide.stockage)).length]).toEqual([0, 0]);
      expect(await demarrer(ouvrir(true))).toEqual([]);
      expect(await demarrer(ouvrir(false))).toEqual([]);
    });

    it('DÉFAUT CORRIGÉ · seconde instance qui démarre pendant des retraits ordinaires : elle ne doit pas refuser une base saine', async () => {
      const comptes = [A, B, C];
      const retraits: Promise<boolean>[] = [];
      let recue = () => undefined as void;
      let valider = () => undefined as void;
      // Première instance : l'entrée est au témoin, la base n'a pas encore validé.
      const premiere = journaliser(base.stockage, {
        ajouter: async (e) => {
          const ecrite = await temoin.ajouter(e);
          const suite = new Promise<void>((fini) => (valider = fini));
          recue();
          await suite;
          return ecrite;
        },
      });
      const seconde = journaliser(
        {
          ...base.stockage,
          lire: async (action) => {
            const lu = await base.stockage.lire(action);
            valider();
            return lu;
          },
        },
        {
          toutLire: async () => {
            const compte = comptes.shift();
            if (compte) {
              const arrivee = new Promise<void>((fini) => (recue = fini));
              retraits.push(retirerConsentement(compte, 'sante', options(premiere)));
              await arrivee;
            }
            return temoin.toutLire();
          },
        },
      );
      const refus = await demarrer(seconde);
      expect(await Promise.all(retraits)).not.toContain(false);
      expect(await stockage.controler()).toBeNull();
      expect(refus).toEqual([]);
    });

    it('LIMITE · processus tué entre deux écritures d’un même lot : ce qui est parti est repris, la personne redemande le reste', async () => {
      await definirPartagesSuivi(A, SUIVI, ['journal', 'plans'], options());
      const i = instanceFautive(
        base.stockage,
        temoin,
        { point: 4, mode: 'mort' },
        {
          enRetard: [],
          base: false,
          signaler: () => undefined,
        },
      );
      await expect(definirPartagesSuivi(A, SUIVI, [], options(i.stockage))).rejects.toThrow(Coupure);
      expect(await temoin.dernier()).toBe(2);
      expect(await stockage.resoudre()).toBe(true);
      const ouverts = await base.stockage.lire((d) => d.partagesSuivi.liste({ usagerId: A, retireLe: null }));
      // La seconde moitié n'a quitté le processus nulle part : personne ne peut la connaître. La personne a vu une erreur.
      expect(ouverts).toHaveLength(1);
      await definirPartagesSuivi(A, SUIVI, [], options());
      expect(await base.stockage.lire((d) => d.partagesSuivi.liste({ usagerId: A, retireLe: null }))).toEqual([]);
      expect(await stockage.controler()).toBeNull();
    });

    it('DÉFAUT CORRIGÉ · séance décochée au laboratoire : le coach perd un accès, ce retrait doit avoir une entrée', async () => {
      await base.stockage.transaction((d) => d.sorties.inserer(sortie('rel-seance')));
      await definirSelectionLab(A, ['rel-seance'], SUIVI, options());
      expect(await selectionPourCoach(COACH, A, options())).toHaveLength(1);
      await definirSelectionLab(A, [], SUIVI, options());
      expect(await selectionPourCoach(COACH, A, options())).toHaveLength(0);
      expect((await lignesDe()).map((l) => l.type)).toEqual(['ouverture', 'partage']);
    });

    it('séance du laboratoire : retrait interrompu repris, et suppression de la séance notée', async () => {
      await base.stockage.transaction(async (d) => {
        for (const id of ['rel-s1', 'rel-s2']) await d.sorties.inserer(sortie(id));
      });
      await definirSelectionLab(A, ['rel-s1', 'rel-s2'], SUIVI, options());
      await expect(definirSelectionLab(A, ['rel-s2'], SUIVI, options(coupe()))).rejects.toThrow('coupure');
      expect(await stockage.resoudre()).toBe(true);
      const choisies = () => base.stockage.lire((d) => d.labSelection.liste({ usagerId: A }));
      expect((await choisies()).map((s) => s.sortieId)).toEqual(['rel-s2']);
      await supprimerSortie(A, 'rel-s2', options());
      expect((await lignesDe()).map((l) => l.type)).toEqual(['ouverture', 'partage', 'partage']);
    });

    it('DÉFAUT CORRIGÉ · copie hors de l’hébergement pendant que l’application sert : elle doit rester une preuve', async () => {
      const copieDeBase = await copier();
      await accorderEtRetirer(A, 40, stockage);
      const dehors = path.join(await nouveauDossier(), 'dehors');
      let finie = false;
      const bilan = copierTemoin(dossier, dehors, clesRelecture).finally(() => (finie = true));
      while (!finie) await accorderEtRetirer(B, 1, stockage);
      expect(await bilan).toMatchObject({ desaccords: [], illisibles: [], disparues: [] });
      // Base et témoin perdus ensuite : il ne reste que cette copie.
      const lecture = await creerTemoinDossier(dehors, clesRelecture).toutLire();
      expect(lecture.entrees.length).toBeGreaterThan(40);
      const verdict = await evaluerPreuve(
        copieDeBase,
        lecture,
        lireAncres(lignes.join('\n')).ancres,
        clesRelecture,
        new Date(heure).toISOString(),
      );
      expect(verdict.motifs).not.toContain('dernières entrées confirmées disparues');
      expect(verdict.prouveJusquA).not.toBeNull();
    }, 60_000);

    it('DÉFAUT CORRIGÉ · base ramenée en arrière en marche, dernier fichier du témoin perdu : sa confirmation doit la trahir', async () => {
      const copie = await copier();
      await retirerConsentement(A, 'sante', options());
      await rm(path.join(dossier, nomDEntree(2)));
      const rouverte = journaliser(copie);
      const battu = await rouverte.battre({ force: true }).catch((e: Error) => e.message);
      const etat = { battu, controle: await rouverte.controler(), sante: (await accords(A, copie)).includes('sante') };
      expect(etat).not.toEqual({ battu: true, controle: null, sante: true });
    });

    it('DÉFAUT CORRIGÉ · copie prise témoin en panne, puis attente renumérotée : la copie ne doit pas être prise pour une autre base', async () => {
      await expect(retirerConsentement(A, 'sante', options(coupe()))).rejects.toThrow('coupure');
      expect(await retirerConsentement(B, 'sante', options(journaliser(base.stockage, enPanne())))).toBe(true);
      const copie = await copier();
      await stockage.battre({ force: true });
      expect(await stockage.controler()).toBeNull();
      const verdict = await evaluerPreuve(
        copie,
        await temoin.toutLire(),
        lireAncres(lignes.join('\n')).ancres,
        clesRelecture,
        new Date(heure).toISOString(),
      );
      expect(verdict.motifs).not.toContain('la copie et le témoin ne viennent pas du même journal');
    });

    it('DÉFAUT CORRIGÉ · témoin lent, un retrait interrompu avant : la personne attend le témoin « un délai au plus en tout »', async () => {
      await expect(retirerConsentement(A, 'sante', options(coupe()))).rejects.toThrow('coupure');
      const lent = journaliser(base.stockage, ralentir(150), 600);
      const debut = performance.now();
      expect(await retirerConsentement(B, 'sante', options(lent))).toBe(true);
      expect(performance.now() - debut).toBeLessThan(600 + 300);
    });

    it('DÉFAUT CORRIGÉ · « reparer » sur un long journal : la perte du dernier fichier doit pouvoir être réparée', async () => {
      await accorderEtRetirer(A, 60, stockage);
      const dernier = await temoin.dernier();
      await rm(path.join(dossier, nomDEntree(dernier)));
      // 10 ms par opération ; la lecture complète a 15 délais, soit 300 ms ici.
      const lent = journaliser(base.stockage, ralentir(10), 20);
      for (let essai = 0; essai < 5; essai += 1) await lent.reparer().catch(() => undefined);
      expect(await temoin.lire(dernier)).not.toBeNull();
    }, 60_000);
  });
}

function sortie(id: string): SortieStockee {
  // Avant le suivi : sans ce choix, le coach ne la lit pas.
  const quand = '2026-12-01T10:00:00.000Z';
  return {
    id,
    auteurId: A,
    date: '2026-12-01',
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
    partage: 'prive',
    partageLe: null,
    creeLe: quand,
    commentaires: [],
    bravos: [],
    masquee: false,
    modifieLe: quand,
    ...SAISIE_MAIN,
  };
}
