/**
 * Stockage journalisé : chaque révocation reçoit un numéro dans sa propre transaction, et part au témoin AVANT la
 * validation. Quand la personne lit « c'est retiré », la preuve est déjà hors de la base.
 *
 * Trois règles tiennent l'ensemble :
 * 1. le témoin n'a jamais plus d'UN lot (une transaction) d'avance sur la base. Un lot n'est écrit que sur une base et un
 *    témoin d'accord ; ce qu'une transaction interrompue a laissé est d'abord repris, dans une transaction à part ;
 * 2. après la validation, le lot est confirmé au témoin. Un lot en trop et confirmé : la base est ancienne ;
 * 3. le témoin en panne n'empêche jamais un retrait : l'entrée attend dans la base, et aucun battement n'est écrit
 *    entre-temps. Une restauration sait donc que cette période n'est pas prouvée.
 */
import { randomUUID } from 'node:crypto';
import { ErreurConflit } from '../depots/conflit';
import type { Depots, Stockage } from '../depots/types';
import type { RevocationStockee, TypeRevocation } from '../modele-decrit';
import {
  defautsDeSuite,
  empreinteEntree,
  designe,
  rangDeCle,
  suiteSignee,
  pseudonyme,
  type ClesRevocations,
  type EntreeRevocation,
} from './journal';
import { AGE_MAX_ANCRE_MS, fraicheurAncre, ligneAncre, type Ancre } from './ancres';
import { revocationsNotees } from './noter';
import type { Temoin } from './temoin';

/** Tours au plus : reprises, et premières écritures simultanées d'un journal encore vide. */
const TOURS_MAX = 60;
/** Reprises tentées avant de laisser l'entrée attendre dans la base. */
const REPRISES_MAX = 5;
/** Attente au plus pour tout le témoin, dans une transaction. */
const DELAI_TEMOIN_MS = 2000;
/** Après un délai dépassé, le témoin n'est plus sollicité pendant ce temps : un support muet ne ralentit qu'un retrait. */
const REPOS_TEMOIN_MS = 30_000;
/** Une lecture complète (démarrage, commandes) peut durer autant de délais. */
const FACTEUR_LECTURE = 15;

export const BATTEMENT_MS = 60 * 60 * 1000;
/** Au plus entre deux entrées d'un service en marche : un battement, et un tour des tâches (une heure au plus, taches.ts). */
const SILENCE_MAX_MS = 2 * BATTEMENT_MS;

const INJOIGNABLE = 'témoin des révocations injoignable.';

/** Attente au plus derrière les retraits des autres ; au-delà, celui-ci a lieu et sa preuve attend. */
const ATTENTE_FILE_MS = 10_000;

/** Le témoin et la base ne sont pas prêts pour une écriture : reprendre d'abord. */
class ReprendreDAbord extends Error {}
/** Un autre retrait de ce processus écrit déjà : attendre sans garder de connexion à la base. */
class AttendreSonTour extends Error {}

export class ErreurBaseAncienne extends Error {
  constructor() {
    super('Base plus ancienne que le témoin des révocations.');
  }
}

export interface ContexteRevocations {
  temoin: Temoin;
  cles: ClesRevocations;
  horloge?: () => Date;
  delaiTemoinMs?: number;
  reposTemoinMs?: number;
  journal?: Pick<Console, 'error' | 'info'>;
  /** Faux : une base sans journal devant un témoin vide est refusée au lieu d'en ouvrir un. */
  premiereActivation?: boolean;
  /** Le journal a déjà atteint cette ancre : une base qui ne l'a pas est ancienne, ou vide après un sinistre. */
  ancre?: Ancre | null;
  /**
   * Vrai dans l'application (depots/index.ts) : sans ancre, la base ne s'ouvre pas. Seule exception, un journal que la première
   * activation, encore autorisée, vient d'ouvrir. Sinon, retirer l'ancre des réglages suffirait à éviter le contrôle.
   */
  ancreExigee?: boolean;
  /** Âge au plus de l'entrée signée que l'ancre désigne ; AGE_MAX_ANCRE_MS par défaut. */
  ageMaxAncreMs?: number;
}

/** Ce que le contrôle établit. */
export interface Examen {
  /** Pourquoi cette base reste fermée, ou null. */
  refus: string | null;
  /** Date signée de l'entrée que l'ancre désigne : tout retrait fait jusque-là est connu. Null : aucune ancre ne le prouve. */
  prouveJusquA: string | null;
  /** Avec cette ancre, un démarrage est accepté jusqu'à cet instant compris. Null : refusé, ou aucune ancre. */
  demarrageJusquA: string | null;
}

export interface StockageJournalise extends Stockage {
  /**
   * Reprend ce qui attend, puis date le journal si le dernier battement est ancien. Lève ErreurBaseAncienne si la base a
   * été ramenée en arrière sous l'application.
   */
  battre(options?: { force?: boolean }): Promise<boolean>;
  /** Raison pour laquelle cette base ne peut pas servir avec ce témoin, ou null. N'écrit rien. `enCoursAccepte` : un seul
   * lot en trop, non confirmé, ne compte pas ; à n'employer qu'après `resoudre`, quand une autre instance écrit. */
  controler(options?: { enCoursAccepte?: boolean }): Promise<string | null>;
  /** Le même contrôle, avec l'heure jusqu'à laquelle les retraits sont prouvés. */
  examiner(options?: { enCoursAccepte?: boolean }): Promise<Examen>;
  /**
   * Après un arrêt plus long que l'âge permis de l'ancre. Une personne atteste que plus rien n'a écrit depuis `arret` ; l'ancre et la
   * dernière entrée sont jugées à cette heure-là, puis le journal est daté : la nouvelle ancre part au journal du serveur. Rend la
   * raison du refus, ou null. N'ouvre jamais un journal : la première activation est un autre geste.
   */
  daterApresArret(arret: Date): Promise<string | null>;
  /** Reprend un retrait interrompu entre le témoin et la base. Vrai si quelque chose a été appliqué. */
  resoudre(): Promise<boolean>;
  /** Réécrit au témoin les entrées que la base possède et qu'il a perdues. Ne remplace rien. */
  reparer(): Promise<number>;
}

interface AInscrire {
  type: TypeRevocation;
  compteId: string;
  objetId: string;
}

type Etat = 'calme' | 'panne' | 'ancienne';
type Orphelines = 'calme' | 'ancienne' | EntreeRevocation[];

const sansRemise = ({ temoinLe: _, ...entree }: RevocationStockee): EntreeRevocation => entree;
const memeEntree = (a: EntreeRevocation, b: EntreeRevocation) =>
  a.numero === b.numero && a.empreinte === b.empreinte && a.id === b.id;
const anonyme = (type: 'ouverture' | 'battement'): AInscrire => ({
  type,
  compteId: randomUUID(),
  objetId: randomUUID(),
});

/** Le témoin a échoué ou dépassé son délai. Le détail du support n'est pas gardé : il citerait un chemin. */
class TemoinInjoignable extends Error {}

export function creerStockageJournalise(base: Stockage, contexte: ContexteRevocations): StockageJournalise {
  const { cles, temoin } = contexte;
  const delai = contexte.delaiTemoinMs ?? DELAI_TEMOIN_MS;
  const repos = contexte.reposTemoinMs ?? REPOS_TEMOIN_MS;
  const console_ = contexte.journal ?? console;
  const horloge = contexte.horloge ?? (() => new Date());
  // Une ancre connue : un journal a déjà existé, il ne s'en ouvre pas un second.
  const activable = !contexte.ancre && (contexte.premiereActivation ?? true);
  let enReposJusqua = 0;
  let enFile = 0;
  let file: Promise<void> = Promise.resolve();

  /** Une place dans la file des écritures de ce processus. `rendre` est à appeler dans tous les cas. */
  function prendreTour() {
    const pret = file;
    let finir = () => {};
    file = new Promise<void>((fini) => (finir = fini));
    enFile += 1;
    const rendre = () => {
      enFile -= 1;
      finir();
    };
    return { pret, rendre };
  }

  /**
   * Accès au témoin borné dans le temps : la limite vaut pour toutes les opérations de la séance ensemble. Seul le témoin est
   * compté : une base lente ne le fait pas passer pour muet.
   */
  function seance({ insister = false, facteur = 1 } = {}) {
    let restant = delai * facteur;
    return async <T>(operation: (t: Temoin) => Promise<T>): Promise<T> => {
      if (restant <= 0 || (!insister && performance.now() < enReposJusqua)) throw new TemoinInjoignable();
      const debut = performance.now();
      let minuterie: NodeJS.Timeout | undefined;
      const trop = new Promise<never>((_, refuser) => {
        minuterie = setTimeout(
          () => {
            enReposJusqua = performance.now() + repos;
            refuser(new TemoinInjoignable());
          },
          Math.max(0, restant),
        );
      });
      try {
        return await Promise.race([operation(temoin), trop]);
      } catch {
        throw new TemoinInjoignable();
      } finally {
        clearTimeout(minuterie);
        restant -= performance.now() - debut;
      }
    };
  }
  type Seance = ReturnType<typeof seance>;

  const signalerPanne = () =>
    // Ni numéro de compte ni détail du support dans le journal du serveur.
    console_.error('[révocations] témoin injoignable ou en désaccord : la preuve attend dans la base.');
  const signalerAncienne = () =>
    console_.error('[révocations] base plus ancienne que son témoin : elle ne doit plus servir.');

  const derniereDe = async (d: Depots) => (await d.revocations.liste({}, { recentes: true, limite: 1 }))[0] ?? null;

  /** Une écriture du journal à la fois : la première ligne, permanente, sert de verrou jusqu'à la fin de la transaction. */
  const verrouiller = (d: Depots) => d.revocations.liste({}, { limite: 1, verrouiller: true });

  function chainer(
    precedente: EntreeRevocation | null,
    brutes: readonly Omit<EntreeRevocation, 'numero' | 'precedente' | 'empreinte'>[],
  ): EntreeRevocation[] {
    const suite: EntreeRevocation[] = [];
    let avant = precedente;
    for (const brute of brutes) {
      const sansEmpreinte = {
        ...brute,
        numero: (avant?.numero ?? 0) + 1,
        // Une horloge qui recule ne met pas le journal en désordre.
        le: avant && avant.le > brute.le ? avant.le : brute.le,
        precedente: avant?.empreinte ?? '',
      };
      avant = { ...sansEmpreinte, empreinte: empreinteEntree(cles, sansEmpreinte) };
      suite.push(avant);
    }
    return suite;
  }

  /**
   * Avant d'écrire à la suite : le témoin a-t-il la dernière entrée que la base dit lui avoir remise ? Un disque démonté
   * laisse voir un dossier vide, et une base ramenée en arrière ne connaît pas la dernière entrée confirmée.
   */
  async function memeHistoire(
    derniere: EntreeRevocation | null,
    remise: EntreeRevocation | null,
    voir: Seance,
  ): Promise<boolean> {
    const confirme = await voir((t) => t.dernierConfirme());
    if (confirme > (derniere?.numero ?? 0)) return false;
    // Confirmée au témoin, encore en attente ici : seule une base ramenée en arrière donne cela.
    if (confirme > (remise?.numero ?? 0) && (await voir((t) => t.lire(confirme))) === null) return false;
    if (remise === null) return true;
    const presente = await voir((t) => t.lire(remise.numero));
    if (presente === null) throw new TemoinInjoignable();
    return memeEntree(presente, remise);
  }

  /** Ce que le témoin a de plus que cette base, dont `derniere` est la fin : rien, un lot interrompu, ou un retard. */
  async function orphelinesApres(derniere: EntreeRevocation | null, voir: Seance): Promise<Orphelines> {
    const debut = (derniere?.numero ?? 0) + 1;
    const fin = await voir((t) => t.dernier());
    if (fin < debut) return 'calme';
    const premiere = await voir((t) => t.lire(debut));
    if (premiere === null || fin > premiere.finLot || (await voir((t) => t.dernierConfirme())) >= debut)
      return 'ancienne';
    const lot = [premiere];
    for (let numero = debut + 1; numero <= fin; numero += 1) {
      const suivante = await voir((t) => t.lire(numero));
      if (suivante === null) return 'ancienne';
      lot.push(suivante);
    }
    let avant = derniere;
    for (const e of lot) {
      if (!suiteSignee(cles, avant, e) || e.precedente !== (avant?.empreinte ?? '')) return 'ancienne';
      avant = e;
    }
    return lot;
  }

  const estLaMeme = (e: EntreeRevocation, a: AInscrire) =>
    e.type === a.type &&
    designe(cles, 'compte', a.compteId, e.id, e.compte) &&
    designe(cles, a.type, a.objetId, e.id, e.objet);

  /** Le même geste, recommencé après une coupure : ce que le témoin a déjà est exactement ce qui est demandé. */
  const memeLot = (lot: readonly EntreeRevocation[], demandes: readonly AInscrire[]) =>
    lot.length === demandes.length && demandes.every((a) => lot.some((e) => estLaMeme(e, a)));

  /** Inscrit un lot. Rend sa dernière entrée si le témoin l'a tout entier, sinon null : la preuve attend dans la base. */
  async function inscrire(
    d: Depots,
    demandes: readonly AInscrire[],
    sansTemoin: boolean,
    voir: Seance,
  ): Promise<EntreeRevocation | null> {
    await verrouiller(d);
    const derniere = await derniereDe(d);
    let joignable = !sansTemoin;
    if (joignable) {
      try {
        if (derniere?.temoinLe === null || derniere === null) {
          // Témoin d'accord pour répondre : la reprise vaut la peine.
          await voir((t) => t.lire(1));
          throw new ReprendreDAbord();
        }
        const orphelines = (await memeHistoire(derniere, sansRemise(derniere), voir))
          ? await orphelinesApres(derniere, voir)
          : 'ancienne';
        if (orphelines === 'ancienne') {
          signalerAncienne();
          joignable = false;
        } else if (orphelines !== 'calme') {
          if (!memeLot(orphelines, demandes)) throw new ReprendreDAbord();
          const temoinLe = horloge().toISOString();
          for (const e of orphelines) await d.revocations.inserer({ ...e, temoinLe });
          return orphelines.at(-1) ?? null;
        }
      } catch (erreur) {
        if (!(erreur instanceof TemoinInjoignable)) throw erreur;
        joignable = false;
      }
    }
    const lot = derniere === null ? [anonyme('ouverture'), ...demandes] : demandes;
    const finLot = (derniere?.numero ?? 0) + lot.length;
    const le = horloge().toISOString();
    const entrees = chainer(
      derniere,
      lot.map(({ type, compteId, objetId }) => {
        const id = randomUUID();
        return {
          id,
          type,
          compte: pseudonyme(cles, 'compte', compteId, id),
          objet: pseudonyme(cles, type, objetId, id),
          le,
          finLot,
        };
      }),
    );
    for (const e of entrees) await d.revocations.inserer({ ...e, temoinLe: null });
    for (const e of entrees) {
      joignable &&= await voir((t) => t.ajouter(e)).catch(() => false);
      if (!joignable) {
        signalerPanne();
        return null;
      }
      await d.revocations.modifier({ id: e.id }, { temoinLe: horloge().toISOString() });
    }
    return entrees.at(-1) ?? null;
  }

  /** Après la validation seulement. Un échec ne change rien au retrait : le prochain tour de tâches confirmera. */
  async function confirmer(entree: EntreeRevocation | null, voir: Seance): Promise<void> {
    if (entree) await voir((t) => t.confirmer(entree)).catch(() => undefined);
  }

  async function executer<T>(
    action: (d: Depots) => Promise<{ resultat: T; demandes: readonly AInscrire[] }>,
    { exigerTemoin = false } = {},
  ): Promise<{ resultat: T; entree: EntreeRevocation | null }> {
    let reprises = 0;
    let sansTemoin = false;
    // Une seule séance pour tout le geste, reprise d'un autre retrait comprise : la personne n'attend pas plus.
    const voir = seance();
    let place: ReturnType<typeof prendreTour> | null = null;
    const quitterLaFile = () => {
      place?.rendre();
      place = null;
    };
    for (let tour = 1; ; tour += 1) {
      try {
        const fait = await base.transaction(async (d) => {
          const { resultat, demandes } = await action(d);
          if (demandes.length > 0 && place === null) {
            if (enFile > 0) throw new AttendreSonTour();
            place = prendreTour();
          }
          const entree = demandes.length === 0 ? null : await inscrire(d, demandes, sansTemoin, voir);
          if (exigerTemoin && demandes.length > 0 && entree === null) throw new TemoinInjoignable();
          return { resultat, entree };
        });
        quitterLaFile();
        await confirmer(fait.entree, voir);
        return fait;
      } catch (erreur) {
        if (erreur instanceof AttendreSonTour) {
          const debut = performance.now();
          place = prendreTour();
          await place.pret;
          sansTemoin ||= performance.now() - debut > ATTENTE_FILE_MS;
          tour -= 1;
          continue;
        }
        if (tour >= TOURS_MAX) {
          quitterLaFile();
          throw erreur;
        }
        if (erreur instanceof ReprendreDAbord) {
          reprises += 1;
          // Une reprise impossible ne retient pas le retrait d'une autre personne : il a lieu, sa preuve attend.
          sansTemoin = reprises > REPRISES_MAX || (await reprendre({ voir }).catch(() => null))?.etat !== 'calme';
          continue;
        }
        if (erreur instanceof ErreurConflit && erreur.contrainte.startsWith('revocations_')) continue;
        quitterLaFile();
        throw erreur;
      }
    }
  }

  interface Passe {
    etat: Etat | 'encore';
    appliquees: number;
    ouverte: boolean;
    fin: EntreeRevocation | null;
  }

  /** Reçoit un lot interrompu : ses effets sont appliqués, et ce qui attendait derrière prend les numéros suivants. */
  async function adopter(d: Depots, lot: EntreeRevocation[], attente: RevocationStockee[]): Promise<number> {
    const { appliquerOrpheline } = await import('./effets');
    for (const ligne of attente) await d.revocations.supprimer({ id: ligne.id });
    const temoinLe = horloge().toISOString();
    for (const e of lot) await d.revocations.inserer({ ...e, temoinLe });
    // Jamais sorties de la base : elles peuvent changer de numéro. Une seconde ouverture n'a plus d'objet.
    // Déjà dans le lot : re-signée ici après un changement de clé, pendant que l'ancienne écriture arrivait au témoin.
    const recues = new Set(lot.map((e) => e.id));
    const gardees = attente.filter((l) => l.type !== 'ouverture' && !recues.has(l.id));
    let decalage = lot.at(-1)!.numero - (gardees[0]?.numero ?? 0) + 1;
    if (gardees.length === 0) decalage = 0;
    const suite = chainer(
      lot.at(-1)!,
      gardees.map((l) => ({ ...sansRemise(l), finLot: l.finLot + decalage })),
    );
    for (const e of suite) await d.revocations.inserer({ ...e, temoinLe: null });
    for (const e of lot) await appliquerOrpheline(d, cles, e, horloge());
    return lot.filter((e) => e.type !== 'ouverture' && e.type !== 'battement').length;
  }

  /**
   * Un pas vers l'accord de la base et du témoin. Chaque pas est validé avant le suivant : le témoin ne reçoit ici que des
   * lignes déjà validées, il ne peut donc pas prendre d'avance.
   */
  async function passe(d: Depots, voir: Seance): Promise<Passe> {
    const rendre = (etat: Passe['etat'], reste: Partial<Passe> = {}): Passe => ({
      etat,
      appliquees: 0,
      ouverte: false,
      fin: null,
      ...reste,
    });
    await verrouiller(d);
    const attente = await d.revocations.liste({ temoinLe: null });
    const derniere = await derniereDe(d);
    const premiere = attente[0];
    const remise = premiere ? ((await d.revocations.liste({ numero: premiere.numero - 1 }))[0] ?? null) : derniere;
    // Sans première ligne, rien ne verrouille : une autre instance a pu ouvrir le journal depuis la lecture.
    const ancienne = async () => rendre(derniere === null && (await derniereDe(d)) !== null ? 'encore' : 'ancienne');
    if (!(await memeHistoire(derniere, remise && sansRemise(remise), voir))) return ancienne();
    if (attente.length === 0) {
      const orphelines = await orphelinesApres(derniere, voir);
      if (orphelines === 'ancienne') return ancienne();
      if (orphelines !== 'calme') return rendre('encore', { appliquees: await adopter(d, orphelines, []) });
      if (derniere !== null) return rendre('calme', { fin: sansRemise(derniere) });
      if (!activable) return rendre('panne');
      const id = randomUUID();
      const [ouverture] = chainer(null, [
        {
          id,
          type: 'ouverture',
          compte: pseudonyme(cles, 'compte', randomUUID(), id),
          objet: pseudonyme(cles, 'ouverture', randomUUID(), id),
          le: horloge().toISOString(),
          finLot: 1,
        },
      ]);
      await d.revocations.inserer({ ...ouverture!, temoinLe: null });
      return rendre('encore', { ouverte: true });
    }
    // Une instance restée sur l'ancienne clé a pu écrire ici, sans rien remettre au témoin : même contenu, signature courante.
    if (
      premiere &&
      attente.every((l) => rangDeCle(cles, sansRemise(l)) >= 0) &&
      attente.some((l) => rangDeCle(cles, sansRemise(l)) > 0) &&
      (await voir((t) => t.dernier())) < premiere.numero
    ) {
      for (const ligne of attente) await d.revocations.supprimer({ id: ligne.id });
      const suite = chainer(remise && sansRemise(remise), attente.map(sansRemise));
      for (const e of suite) await d.revocations.inserer({ ...e, temoinLe: null });
      return rendre('encore');
    }
    let remises = 0;
    for (const ligne of attente) {
      const entree = sansRemise(ligne);
      let presente: EntreeRevocation | null;
      try {
        presente = (await voir((t) => t.ajouter(entree))) ? entree : await voir((t) => t.lire(entree.numero));
      } catch (erreur) {
        // Ce qui est déjà remis est validé : une longue attente se vide en plusieurs fois.
        if (remises > 0 && erreur instanceof TemoinInjoignable) return rendre('encore');
        throw erreur;
      }
      if (!presente || !memeEntree(presente, entree)) {
        // Les remises de ce pas sont d'abord validées ; le lot interrompu sera reçu au suivant.
        if (remises > 0) return rendre('encore');
        const avant = (await d.revocations.liste({ numero: entree.numero - 1 }))[0] ?? null;
        const orphelines = await orphelinesApres(avant, voir);
        if (typeof orphelines === 'string') return rendre(orphelines === 'calme' ? 'encore' : 'ancienne');
        return rendre('encore', { appliquees: await adopter(d, orphelines, attente) });
      }
      await d.revocations.modifier({ id: ligne.id }, { temoinLe: horloge().toISOString() });
      remises += 1;
    }
    return rendre('encore');
  }

  async function reprendre({ insister = false, voir: commune }: { insister?: boolean; voir?: Seance } = {}): Promise<
    Passe & { etat: Etat }
  > {
    let appliquees = 0;
    let ouverte = false;
    for (let tour = 1; tour <= TOURS_MAX; tour += 1) {
      const voir = commune ?? seance({ insister });
      let fait: Passe;
      try {
        fait = await base.transaction((d) => passe(d, voir));
      } catch (erreur) {
        if (erreur instanceof ErreurConflit && erreur.contrainte.startsWith('revocations_')) continue;
        if (!(erreur instanceof TemoinInjoignable)) throw erreur;
        signalerPanne();
        return { etat: 'panne', appliquees, ouverte, fin: null };
      }
      appliquees += fait.appliquees;
      ouverte ||= fait.ouverte;
      if (fait.etat === 'encore') continue;
      if (fait.etat === 'ancienne') signalerAncienne();
      if (fait.fin) {
        const { fin } = fait;
        const confirme = await voir((t) => t.dernierConfirme()).catch(() => fin.numero);
        if (confirme < fin.numero) await confirmer(fin, voir);
        // La première ancre part dès l'ouverture, quel que soit l'appelant : le démarrage du serveur en est un.
        if (ouverte) console_.info(ligneAncre(fin));
      }
      return { ...fait, etat: fait.etat, appliquees, ouverte };
    }
    return { etat: 'panne', appliquees, ouverte, fin: null };
  }

  const lignes = () => base.lire((d) => d.revocations.liste());

  const refuser = (refus: string): Examen => ({ refus, prouveJusquA: null, demarrageJusquA: null });

  /**
   * La base et son témoin concordent : sont-ils à jour ? Ramenés en arrière ensemble, ils concordent aussi. Une ancre récente,
   * gardée ailleurs, borne ce qui a pu disparaître ; elle ne dit rien de ce qui l'a suivie. Une horloge reculée est un doute : fermé.
   */
  function fraicheur(locales: readonly EntreeRevocation[], arret: Date | null): Examen {
    const reference = (arret ?? horloge()).getTime();
    const ageDe = (entree: EntreeRevocation) => reference - Date.parse(entree.le);
    // La suite signée ne recule jamais (defautsDeSuite) : la dernière entrée porte la date la plus tardive.
    const derniere = locales.at(-1);
    if (derniere && !(ageDe(derniere) >= 0)) {
      return refuser(
        arret
          ? `une entrée est datée du ${derniere.le}, après l’arrêt déclaré.`
          : `une entrée est datée du ${derniere.le}, dans le futur : horloge reculée, âge de l’ancre inconnu.`,
      );
    }
    // Un service qui tournait jusqu'à cet arrêt battait encore : une base plus ancienne se voit à sa dernière entrée.
    if (arret && derniere && ageDe(derniere) > SILENCE_MAX_MS) {
      return refuser(
        `la dernière entrée date du ${derniere.le}, plus de deux heures avant l’arrêt déclaré : base plus ancienne, ou journal déjà interrompu.`,
      );
    }
    const { ancre } = contexte;
    // Datée par l'entrée signée que l'ancre désigne, jamais par le texte des réglages. Sans ancre, l'ouverture en tient lieu.
    const repere = ancre ? locales.find((l) => l.numero === ancre.numero) : locales[0];
    const ageMax = contexte.ageMaxAncreMs ?? AGE_MAX_ANCRE_MS;
    const recente = repere && fraicheurAncre(ageDe(repere), ageMax) === 'fraiche';
    if (ancre) {
      if (repere && recente) {
        const demarrageJusquA = new Date(Date.parse(repere.le) + ageMax).toISOString();
        return { refus: null, prouveJusquA: repere.le, demarrageJusquA };
      }
      return refuser(`ancre périmée : les retraits faits après ${repere?.le ?? ancre.le} sont inconnus.`);
    }
    if (contexte.ancreExigee && repere && !(recente && activable)) {
      return refuser('aucune ancre dans les réglages : rien ne prouve que ce journal est à jour.');
    }
    return { refus: null, prouveJusquA: null, demarrageJusquA: null };
  }

  async function examiner({ enCoursAccepte = false, arret = null as Date | null } = {}): Promise<Examen> {
    const voir = seance({ insister: true, facteur: FACTEUR_LECTURE });
    try {
      // Le témoin d'abord, la base ensuite : ce qui est confirmé au témoin doit déjà être dans la base.
      const lecture = await voir((t) => t.toutLire());
      const fin = lecture.entrees.at(-1)?.numero ?? 0;
      const locales = await lignes();
      if (defautsDeSuite(cles, locales.map(sansRemise)).length > 0) {
        return refuser('journal des révocations altéré dans la base.');
      }
      // Avant l'autorisation d'activation : une ancre connue dit qu'un journal existait.
      const { ancre } = contexte;
      if (ancre) {
        const atteinte = locales.find((l) => l.numero === ancre.numero);
        if (atteinte?.empreinte !== ancre.empreinte || atteinte.le !== ancre.le) {
          return refuser(`l’ancre ${ancre.numero} des réglages manque à la base : base ancienne, ou journal perdu.`);
        }
      }
      if (
        !activable &&
        locales.length === 0 &&
        fin === 0 &&
        lecture.confirme === 0 &&
        lecture.illisibles.length === 0
      ) {
        return refuser('ni la base ni le témoin ne portent de journal, et la première activation n’est pas autorisée.');
      }
      if (lecture.illisibles.length > 0) return refuser(`témoin illisible à l’entrée ${lecture.illisibles[0]}.`);
      const parNumero = new Map(lecture.entrees.map((e) => [e.numero, e]));
      for (const ligne of locales) {
        // Écrite pendant ce contrôle par une autre instance : elle est relue une à une.
        const presente =
          parNumero.get(ligne.numero) ?? (ligne.numero > fin ? await voir((t) => t.lire(ligne.numero)) : null);
        if (presente ? !memeEntree(presente, sansRemise(ligne)) : ligne.temoinLe !== null) {
          return refuser(`témoin incomplet ou différent de la base à l’entrée ${ligne.numero}.`);
        }
      }
      if (defautsDeSuite(cles, lecture.entrees).length > 0) return refuser('témoin des révocations altéré.');
      const tete = locales.at(-1)?.numero ?? 0;
      const enPlus = Math.max(fin, lecture.confirme) - tete;
      const premiereEnPlus = parNumero.get(tete + 1);
      const enCours = enCoursAccepte && premiereEnPlus && lecture.confirme <= tete && fin <= premiereEnPlus.finLot;
      if (enPlus > 0 && !enCours) {
        return refuser(`base plus ancienne que son témoin (${enPlus} entrée(s) de retard) : ouverture interdite.`);
      }
      return fraicheur(locales, arret);
    } catch (erreur) {
      if (erreur instanceof TemoinInjoignable) return refuser(INJOIGNABLE);
      throw erreur;
    }
  }

  async function battre({ force = false } = {}): Promise<boolean> {
    const { etat, ouverte } = await reprendre();
    if (etat === 'ancienne') throw new ErreurBaseAncienne();
    if (etat === 'panne') return false;
    if (ouverte) return true;
    const fait = await executer(
      async (d) => {
        await verrouiller(d);
        // Depuis la dernière ancre, pas depuis la dernière entrée : des retraits fréquents repousseraient la preuve sans fin.
        const filtre = { type: ['ouverture', 'battement'] as const };
        const [datee] = await d.revocations.liste(filtre, { recentes: true, limite: 1 });
        const age = datee ? horloge().getTime() - Date.parse(datee.le) : Infinity;
        return { resultat: null, demandes: force || age >= BATTEMENT_MS ? [anonyme('battement')] : [] };
      },
      // Un battement non remis ne daterait rien : il est annulé, le prochain tour recommencera.
      { exigerTemoin: true },
    );
    if (fait.entree) console_.info(ligneAncre(fait.entree));
    return fait.entree !== null;
  }

  return {
    type: base.type,
    lire: (action) => base.lire(action),
    fermer: () => base.fermer(),
    examiner,
    controler: async (options) => (await examiner(options)).refus,
    async transaction(action) {
      const { resultat } = await executer(async (d) => ({
        resultat: await action(d),
        demandes: revocationsNotees(d),
      }));
      return resultat;
    },
    battre,
    async daterApresArret(arret) {
      if (!contexte.ancre) return 'aucune ancre dans les réglages : un arrêt ne se déclare que sur une ancre connue.';
      if (!(arret.getTime() <= horloge().getTime())) return 'l’heure d’arrêt est illisible ou future.';
      await reprendre({ insister: true });
      const { refus } = await examiner({ arret });
      if (refus !== null) return refus;
      return (await battre({ force: true })) ? null : INJOIGNABLE;
    },
    resoudre: async () => (await reprendre({ insister: true })).appliquees > 0,
    async reparer() {
      const locales = await lignes();
      if (defautsDeSuite(cles, locales.map(sansRemise)).length > 0) {
        throw new Error('Journal altéré dans la base : rien n’est écrit.');
      }
      const { entrees } = await seance({ insister: true, facteur: FACTEUR_LECTURE })((t) => t.toutLire());
      const presentes = new Set(entrees.map((e) => e.numero));
      let nombre = 0;
      // Ce qui attend encore n'est pas une perte : la reprise s'en charge, dans l'ordre.
      for (const ligne of locales) {
        if (ligne.temoinLe === null || presentes.has(ligne.numero)) continue;
        if (await seance({ insister: true })((t) => t.ajouter(sansRemise(ligne)))) nombre += 1;
      }
      return nombre;
    },
  };
}

export const estJournalise = (stockage: Stockage): stockage is StockageJournalise => 'battre' in stockage;

/**
 * Tâche planifiée : sans effet quand le journal n'est pas configuré. Une base ramenée en arrière pendant que l'application
 * tourne rouvrirait des accès retirés : le serveur s'arrête, et le contrôle du démarrage refusera cette base.
 */
export async function battreJournal(
  stockage: Stockage,
  arreter: (code: number) => void = (code) => process.exit(code),
): Promise<void> {
  if (!estJournalise(stockage)) return;
  try {
    await stockage.battre();
  } catch (erreur) {
    if (!(erreur instanceof ErreurBaseAncienne)) throw erreur;
    arreter(1);
  }
}
