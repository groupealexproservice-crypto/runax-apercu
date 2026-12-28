/**
 * Stockage journalisé : chaque révocation reçoit un numéro dans sa propre transaction, et part au témoin AVANT la
 * validation. Quand la personne lit « c'est retiré », la preuve est déjà hors de la base.
 *
 * Le témoin en panne n'empêche jamais un retrait : l'entrée reste en attente dans la base, est remise plus tard, et
 * aucun battement n'est écrit entre-temps. Une restauration sait donc que cette période n'est pas prouvée.
 */
import { randomUUID } from 'node:crypto';
import { ErreurConflit } from '../depots/conflit';
import type { Depots, Stockage } from '../depots/types';
import type { RevocationStockee, TypeRevocation } from '../modele-decrit';
import {
  defautsDeSuite,
  empreinteEntree,
  empreinteValide,
  pseudonyme,
  type ClesRevocations,
  type EntreeRevocation,
} from './journal';
import { revocationsNotees, sansNoter } from './noter';
import type { Temoin } from './temoin';

/** Deux retraits simultanés prennent le même numéro : le second recommence. Un gagnant à chaque tour. */
const TOURS_MAX = 60;
/** Le témoin a reçu une entrée pendant l'attente du numéro : tout recommence, pour la reprendre. */
class Recommencer extends Error {}

export const BATTEMENT_MS = 60 * 60 * 1000;

export interface ContexteRevocations {
  temoin: Temoin;
  cles: ClesRevocations;
  horloge?: () => Date;
  /** Au-delà, le témoin est tenu pour injoignable : un support bloqué ne retient pas un retrait. */
  delaiTemoinMs?: number;
  journal?: Pick<Console, 'error' | 'info'>;
}

export interface StockageJournalise extends Stockage {
  /** Remet au témoin ce qui attend, puis date le journal si le dernier battement est ancien. */
  battre(options?: { force?: boolean }): Promise<boolean>;
  /** Raison pour laquelle cette base ne peut pas servir avec ce témoin, ou null. */
  controler(): Promise<string | null>;
  /** Reprend l'unique entrée que le témoin a de plus que la base, après un arrêt au milieu d'un retrait. */
  resoudre(): Promise<boolean>;
  /** Réécrit au témoin les entrées que la base possède et qu'il a perdues. Ne remplace rien. */
  reparer(): Promise<number>;
}

const sansRemise = ({ temoinLe: _, ...entree }: RevocationStockee): EntreeRevocation => entree;
const memeEntree = (a: EntreeRevocation, b: EntreeRevocation) =>
  a.numero === b.numero && a.empreinte === b.empreinte && a.id === b.id;

function avecDelai(temoin: Temoin, ms: number): Temoin {
  const borner = async <T>(promesse: Promise<T>): Promise<T> => {
    let minuterie: NodeJS.Timeout | undefined;
    const limite = new Promise<never>((_, refuser) => {
      minuterie = setTimeout(() => refuser(new Error('Témoin des révocations trop lent.')), ms);
    });
    try {
      return await Promise.race([promesse, limite]);
    } finally {
      clearTimeout(minuterie);
    }
  };
  return {
    ajouter: (entree) => borner(temoin.ajouter(entree)),
    lire: (numero) => borner(temoin.lire(numero)),
    dernier: () => borner(temoin.dernier()),
    // Lu seulement au démarrage et par les commandes : aucun retrait n'attend.
    toutLire: () => temoin.toutLire(),
  };
}

export function creerStockageJournalise(base: Stockage, contexte: ContexteRevocations): StockageJournalise {
  const { cles } = contexte;
  const temoin = avecDelai(contexte.temoin, contexte.delaiTemoinMs ?? 5000);
  const console_ = contexte.journal ?? console;
  const horloge = contexte.horloge ?? (() => new Date());

  const derniereDe = async (d: Depots) => (await d.revocations.liste({}, { recentes: true, limite: 1 }))[0] ?? null;

  /** Chargé au besoin : les règles métier importent les dépôts, qui importent ce fichier. */
  async function appliquer(d: Depots, orpheline: EntreeRevocation): Promise<void> {
    const { appliquerOrpheline } = await import('./effets');
    await sansNoter(d, () => appliquerOrpheline(d, cles, orpheline, horloge()));
  }

  /** Remet dans l'ordre ce qui attend. Faux dès qu'une remise échoue : la suite attendra aussi. */
  async function remettre(d: Depots): Promise<boolean> {
    for (const ligne of await d.revocations.liste({ temoinLe: null })) {
      try {
        const entree = sansRemise(ligne);
        if (!(await temoin.ajouter(entree))) {
          const presente = await temoin.lire(entree.numero);
          if (!presente || !memeEntree(presente, entree)) throw new Error('désaccord');
        }
      } catch {
        // Ni numéro de compte ni détail du support dans le journal du serveur.
        console_.error('[révocations] témoin injoignable ou en désaccord : la preuve attend dans la base.');
        return false;
      }
      await d.revocations.modifier({ id: ligne.id }, { temoinLe: horloge().toISOString() });
    }
    return true;
  }

  /** Entrée que le témoin a reçue d'une transaction qui n'a jamais abouti, si elle suit exactement la base. */
  async function orphelineApres(derniere: RevocationStockee | null): Promise<EntreeRevocation | null> {
    const numero = (derniere?.numero ?? 0) + 1;
    if (derniere?.temoinLe === null) return null;
    const presente = await temoin.lire(numero).catch(() => null);
    if (!presente || !empreinteValide(cles, presente)) return null;
    if (presente.numero !== numero || presente.precedente !== (derniere?.empreinte ?? '')) return null;
    // Deux de plus : ce n'est pas un retrait interrompu, c'est une base plus ancienne que son témoin.
    if ((await temoin.dernier().catch(() => numero + 1)) > numero) return null;
    return presente;
  }

  async function inscrire(d: Depots, type: TypeRevocation, compteId: string, objetId: string): Promise<void> {
    const derniere = await derniereDe(d);
    if (derniere === null && type !== 'ouverture') {
      const orpheline = await orphelineApres(null);
      if (orpheline) await d.revocations.inserer({ ...orpheline, temoinLe: horloge().toISOString() });
      else await inscrire(d, 'ouverture', randomUUID(), randomUUID());
      return inscrire(d, type, compteId, objetId);
    }
    const compte = pseudonyme(cles, 'compte', compteId);
    const objet = pseudonyme(cles, type, objetId);
    const orpheline = await orphelineApres(derniere);
    if (orpheline) {
      // L'insertion passe d'abord : si la transaction de l'autre est encore ouverte, l'unicité fait attendre son issue.
      await d.revocations.inserer({ ...orpheline, temoinLe: horloge().toISOString() });
      if (orpheline.type === type && orpheline.compte === compte && orpheline.objet === objet) return;
      await appliquer(d, orpheline);
      return inscrire(d, type, compteId, objetId);
    }
    const maintenant = horloge().toISOString();
    const sansEmpreinte = {
      id: randomUUID(),
      numero: (derniere?.numero ?? 0) + 1,
      type,
      compte,
      objet,
      // Une horloge qui recule ne met pas le journal en désordre.
      le: derniere && derniere.le > maintenant ? derniere.le : maintenant,
      precedente: derniere?.empreinte ?? '',
    };
    await d.revocations.inserer({
      ...sansEmpreinte,
      empreinte: empreinteEntree(cles, sansEmpreinte),
      temoinLe: null,
    });
    // Pendant l'attente du numéro, une transaction a pu écrire au témoin puis échouer.
    if (await orphelineApres(derniere)) throw new Recommencer();
  }

  async function transaction<T>(action: (d: Depots) => Promise<T>): Promise<T> {
    for (let tour = 1; ; tour += 1) {
      try {
        return await base.transaction(async (d) => {
          const resultat = await action(d);
          const notees = revocationsNotees(d);
          for (const r of notees) await inscrire(d, r.type, r.compteId, r.objetId);
          if (notees.length > 0) await remettre(d);
          return resultat;
        });
      } catch (erreur) {
        const numeroPris = erreur instanceof ErreurConflit && erreur.contrainte.startsWith('revocations_');
        if (tour < TOURS_MAX && (numeroPris || erreur instanceof Recommencer)) continue;
        throw erreur;
      }
    }
  }

  const lignes = () => base.lire((d) => d.revocations.liste());

  async function controler(): Promise<string | null> {
    let lecture;
    try {
      lecture = await temoin.toutLire();
    } catch {
      return 'témoin des révocations injoignable.';
    }
    const locales = await lignes();
    if (defautsDeSuite(cles, locales.map(sansRemise)).length > 0) return 'journal des révocations altéré dans la base.';
    const parNumero = new Map(lecture.entrees.map((e) => [e.numero, e]));
    for (const ligne of locales) {
      const presente = parNumero.get(ligne.numero);
      if (presente ? !memeEntree(presente, sansRemise(ligne)) : ligne.temoinLe !== null) {
        return `témoin incomplet ou différent de la base à l’entrée ${ligne.numero}.`;
      }
    }
    if (lecture.illisibles.length > 0) return `témoin illisible à l’entrée ${lecture.illisibles[0]}.`;
    if (defautsDeSuite(cles, lecture.entrees).length > 0) return 'témoin des révocations altéré.';
    const enPlus = (lecture.entrees.at(-1)?.numero ?? 0) - (locales.at(-1)?.numero ?? 0);
    if (enPlus > 0) return `base plus ancienne que son témoin (${enPlus} entrée(s) de retard) : ouverture interdite.`;
    return null;
  }

  return {
    type: base.type,
    lire: (action) => base.lire(action),
    fermer: () => base.fermer(),
    transaction,
    controler,
    async battre({ force = false } = {}) {
      const ancre = await transaction(async (d) => {
        if (!(await remettre(d))) return null;
        const derniere = await derniereDe(d);
        const age = derniere ? horloge().getTime() - Date.parse(derniere.le) : Infinity;
        if (!force && age < BATTEMENT_MS) return null;
        await inscrire(d, derniere ? 'battement' : 'ouverture', randomUUID(), randomUUID());
        // Un battement non remis ne daterait rien : tout est annulé, le prochain tour recommencera.
        if (!(await remettre(d))) throw new Error('Témoin des révocations injoignable.');
        return derniereDe(d);
      });
      if (ancre) console_.info(ligneAncre(ancre));
      return ancre !== null;
    },
    async resoudre() {
      return transaction(async (d) => {
        const orpheline = await orphelineApres(await derniereDe(d));
        if (!orpheline) return false;
        await d.revocations.inserer({ ...orpheline, temoinLe: horloge().toISOString() });
        await appliquer(d, orpheline);
        return true;
      });
    },
    async reparer() {
      const locales = (await lignes()).map(sansRemise);
      if (defautsDeSuite(cles, locales).length > 0) throw new Error('Journal altéré dans la base : rien n’est écrit.');
      let nombre = 0;
      for (const entree of locales) if (await temoin.ajouter(entree)) nombre += 1;
      return nombre;
    },
  };
}

export const estJournalise = (stockage: Stockage): stockage is StockageJournalise => 'battre' in stockage;

/** Tâche planifiée : sans effet quand le journal n'est pas configuré. */
export async function battreJournal(stockage: Stockage): Promise<void> {
  if (estJournalise(stockage)) await stockage.battre();
}

/**
 * Ancre écrite dans le journal du serveur à chaque battement : où en était le journal, et quand. Une fin effacée au
 * témoin se voit en la comparant. Elle ne désigne personne.
 */
export interface Ancre {
  numero: number;
  empreinte: string;
  le: string;
}

export const MARQUE_ANCRE = 'runax:revocations-ancre';
const LIGNE_ANCRE = new RegExp(
  `${MARQUE_ANCRE} numero=(\\d{1,10}) empreinte=([a-f0-9]{64}) le=(\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z)`,
);

export const ligneAncre = (a: Ancre) => `${MARQUE_ANCRE} numero=${a.numero} empreinte=${a.empreinte} le=${a.le}`;

export function lireAncres(texte: string): { ancres: Ancre[]; illisibles: number } {
  const ancres: Ancre[] = [];
  let illisibles = 0;
  for (const ligne of texte.split(/\r?\n/)) {
    if (!ligne.includes(MARQUE_ANCRE)) continue;
    const [, numero, empreinte, le] = LIGNE_ANCRE.exec(ligne) ?? [];
    if (numero && empreinte && le) ancres.push({ numero: Number(numero), empreinte, le });
    else illisibles += 1;
  }
  return { ancres, illisibles };
}
