/**
 * Purge d’essai du journal des révocations (SEC-P0-B, décision D7). Durée provisoire : 35 jours au total (30 + 5).
 * Aucune durée n’est validée. Cette commande n’efface que dans un dossier de données synthétiques, hors production,
 * sous double contrôle. Le serveur en service continue d’exiger un journal entier : un journal raccourci n’est pas activé.
 */
import { access, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Stockage } from '../depots/types';
import { DUREE_HYPOTHESE_JOURS, MARGE_HYPOTHESE_JOURS } from './conservation';
import {
  calculerEcheance,
  departValide,
  simulerEcheance,
  type CopieRestaurable,
  type Depart,
  type SituationJournal,
} from './echeance';
import { defautsDeSuite, type ClesRevocations } from './journal';
import {
  CONTENU_MARQUE_ESSAI,
  MARQUE_ESSAI,
  ErreurGestionCles,
  exigerDoubleControle,
  exigerHorsDepot,
} from './cles-gestion';
import { noterAcces } from './journal-acces';
import { creerTemoinDossier, nomDeConfirmation, nomDEntree } from './temoin';
import type { Ancre } from './ancres';

export type { CopieRestaurable } from './echeance';

export const MENTION_VALIDATION = 'validation professionnelle requise avant activation';

export interface OptionsPurge {
  dossier: string;
  cles: ClesRevocations;
  copies: readonly CopieRestaurable[];
  ancre: Ancre | null;
  maintenant: Date;
  gardienA: string;
  gardienB: string;
  essai: boolean;
  appliquer: boolean;
  inventaireAtteste: boolean;
  sauvegardesInterrompues: boolean;
  finaliteJuridiqueLevee: boolean;
  gel: string | null;
  stockage?: Stockage;
  journalAcces?: string;
  env?: Record<string, string | undefined>;
}

export interface BilanPurge {
  jusqua: number;
  motifs: string[];
  appliquee: boolean;
  retirees: number;
  depart: Depart | null;
  mention: string;
}

const absent = (erreur: unknown) => (erreur as NodeJS.ErrnoException).code === 'ENOENT';

async function exigerMarqueEssai(dossier: string): Promise<void> {
  try {
    await access(path.join(dossier, MARQUE_ESSAI));
  } catch (erreur) {
    if (absent(erreur)) throw new ErreurGestionCles('Purge refusée : le dossier n’est pas marqué comme essai.');
    throw erreur;
  }
  const contenu = (await readFile(path.join(dossier, MARQUE_ESSAI), 'utf8')).trim();
  if (contenu !== CONTENU_MARQUE_ESSAI) {
    throw new ErreurGestionCles('Purge refusée : le dossier d’essai doit être marqué synthetique.');
  }
}

function dansDossier(parent: string, enfant: string): boolean {
  const relatif = path.relative(path.resolve(parent), path.resolve(enfant));
  return relatif === '' || (!relatif.startsWith('..') && !path.isAbsolute(relatif));
}

/** Refuse le dépôt, les données de l’application, et le témoin de service s’il n’est pas le dossier d’essai. */
export function exigerDossierSynthetique(dossier: string, env: Record<string, string | undefined> = process.env): void {
  exigerHorsDepot(dossier);
  const donnees = env.RUNAX_DATA_DIR?.trim();
  if (donnees && dansDossier(donnees, dossier)) {
    throw new ErreurGestionCles('Purge refusée : le dossier est dans les données de l’application.');
  }
  const temoin = env.RUNAX_REVOCATIONS_DOSSIER?.trim();
  if (temoin && path.resolve(temoin) === path.resolve(dossier)) {
    throw new ErreurGestionCles('Purge refusée : ce chemin est le témoin de service.');
  }
}

function environnementDe(env: Record<string, string | undefined> | undefined) {
  return env ?? process.env;
}

export async function purgerJournalEssai(options: OptionsPurge): Promise<BilanPurge> {
  const env = environnementDe(options.env);
  const maintenant = options.maintenant;
  const noter = async (resultat: 'accepte' | 'refuse', motif: string, gardiens: readonly string[] = []) => {
    if (!options.journalAcces) return;
    await noterAcces(options.journalAcces, {
      le: maintenant.toISOString(),
      action: 'purger',
      resultat,
      gardiens,
      motif,
    });
  };

  try {
    if (env.RUNAX_ENVIRONNEMENT === 'production') {
      throw new ErreurGestionCles('Purge refusée en production.');
    }
    if (!options.essai) throw new ErreurGestionCles('Purge refusée : --essai est exigé. Rien n’est activé.');
    const gardiens = exigerDoubleControle(options.gardienA, options.gardienB);
    exigerDossierSynthetique(options.dossier, env);
    await exigerMarqueEssai(options.dossier);

    const lecture = await creerTemoinDossier(options.dossier, options.cles).toutLire();
    if (lecture.illisibles.length > 0) throw new ErreurGestionCles('Purge refusée : témoin illisible.');
    const enAttente = options.stockage
      ? (await options.stockage.lire((d) => d.revocations.liste())).filter((l) => l.temoinLe === null).length
      : 0;
    const situation: SituationJournal = {
      entrees: lecture.entrees,
      enAttente,
      copies: options.copies,
      inventaireAtteste: options.inventaireAtteste,
      sauvegardesInterrompues: options.sauvegardesInterrompues,
      // D7 : sans validation professionnelle, la finalité n’est pas levée. Les essais peuvent la lever fictivement.
      finaliteJuridiqueLevee: options.finaliteJuridiqueLevee,
      gel: options.gel,
      ancre: options.ancre,
      maintenant,
      dureeJours: DUREE_HYPOTHESE_JOURS,
      margeJours: MARGE_HYPOTHESE_JOURS,
    };
    const echeance = calculerEcheance(options.cles, situation);
    const simulation = simulerEcheance(options.cles, lecture.entrees, echeance, maintenant);
    const bilan: BilanPurge = {
      jusqua: echeance.jusqua,
      motifs: echeance.motifs,
      appliquee: false,
      retirees: 0,
      depart: simulation.depart,
      mention: MENTION_VALIDATION,
    };

    if (!options.appliquer || echeance.jusqua === 0) {
      await noter('accepte', options.appliquer ? 'rien à retirer' : 'simulation seulement', gardiens);
      return bilan;
    }

    if (simulation.depart === null || !departValide(options.cles, simulation.depart)) {
      throw new ErreurGestionCles('Purge refusée : point de départ invalide.');
    }
    if (defautsDeSuite(options.cles, simulation.gardees, simulation.depart).length > 0) {
      throw new ErreurGestionCles('Purge refusée : la suite restante ne tient pas.');
    }

    await writeFile(path.join(options.dossier, 'depart.revocation.json'), `${JSON.stringify(simulation.depart)}\n`, {
      mode: 0o600,
    });
    for (const entree of lecture.entrees) {
      if (entree.numero > echeance.jusqua) continue;
      await rm(path.join(options.dossier, nomDEntree(entree.numero)), { force: true });
      await rm(path.join(options.dossier, nomDeConfirmation(entree.numero)), { force: true });
      bilan.retirees += 1;
    }
    if (options.stockage) {
      await options.stockage.transaction(async (d) => {
        for (const entree of lecture.entrees) {
          if (entree.numero <= echeance.jusqua) await d.revocations.supprimer({ numero: entree.numero });
        }
      });
    }
    const reste = await creerTemoinDossier(options.dossier, options.cles).toutLire();
    const departLu = JSON.parse(await readFile(path.join(options.dossier, 'depart.revocation.json'), 'utf8')) as Depart;
    if (!departValide(options.cles, departLu) || defautsDeSuite(options.cles, reste.entrees, departLu).length > 0) {
      throw new ErreurGestionCles('Purge interrompue : la suite restante n’est plus vérifiable.');
    }
    bilan.appliquee = true;
    await noter('accepte', `retirées jusqu’au numéro ${echeance.jusqua}`, gardiens);
    return bilan;
  } catch (erreur) {
    const motif = erreur instanceof ErreurGestionCles ? erreur.message : 'erreur inattendue';
    await noter('refuse', motif);
    throw erreur;
  }
}
