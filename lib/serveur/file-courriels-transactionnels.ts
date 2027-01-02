/**
 * File d’envoi des modèles transactionnels : idempotente, avec reprises. Elle n’écrit ni adresse ni contenu
 * dans le journal. L’envoi réel exige une identité légale complète et un destinataire non supprimé.
 *
 * Cette file est en mémoire dans le processus : elle prépare SES sans migration PostgreSQL. La file des
 * comptes (table courriels) reste celle des liens de sécurité.
 */
import { delaiAvantEssai } from '@/lib/domain/essais';
import { creerEnvoiConsole } from './courriel/console';
import { lireConfigurationSes } from './courriel/configuration-ses';
import { identiteLegaleComplete } from './courriel/identite-legale';
import {
  composerModeleTransactionnel,
  type LangueTransactionnelle,
  type ModeleTransactionnel,
  type VariablesTransactionnelles,
} from './courriel/modeles-transactionnels';
import { destinataireSupprime } from './courriel/rebonds';
import { creerEnvoiSes } from './courriel/ses';
import { ErreurEnvoiCourriel, type EnvoiCourriel } from './courriel/types';

export interface DemandeTransactionnelle {
  cleIdempotence: string;
  modele: ModeleTransactionnel;
  langue: LangueTransactionnelle;
  destinataire: string;
  variables: VariablesTransactionnelles;
}

type Statut = 'en-attente' | 'envoye' | 'echec' | 'annule';

interface MessageFile extends DemandeTransactionnelle {
  statut: Statut;
  tentatives: number;
  aEnvoyerLe: number;
  erreur: string | null;
}

export interface OptionsFileTransactionnelle {
  envoi?: EnvoiCourriel;
  expediteur?: string;
  horloge?: () => Date;
  journal?: Pick<Console, 'info' | 'warn'>;
  /** Si vrai, l’envoi réel (SES) est exigé. Par défaut : lu dans RUNAX_SES_ACTIF. */
  envoiReel?: boolean;
}

const file = new Map<string, MessageFile>();

export function viderFileTransactionnelle(): void {
  file.clear();
}

export function etatFileTransactionnelle(cle: string): Statut | null {
  return file.get(cle)?.statut ?? null;
}

/** Met un message en file. Une clé déjà connue n’ajoute rien. */
export function mettreEnFileTransactionnelle(
  demande: DemandeTransactionnelle,
  maintenant = new Date(),
): 'ajoute' | 'deja' {
  if (file.has(demande.cleIdempotence)) return 'deja';
  file.set(demande.cleIdempotence, {
    ...demande,
    statut: 'en-attente',
    tentatives: 0,
    aEnvoyerLe: maintenant.getTime(),
    erreur: null,
  });
  return 'ajoute';
}

function envoiParDefaut(options: OptionsFileTransactionnelle): { envoi: EnvoiCourriel; reel: boolean } {
  if (options.envoi) return { envoi: options.envoi, reel: options.envoiReel ?? options.envoi.mode === 'ses' };
  const ses = lireConfigurationSes();
  if (!ses.actif) return { envoi: creerEnvoiConsole(), reel: false };
  const expediteur = options.expediteur ?? process.env.RUNAX_COURRIEL_EXPEDITEUR ?? '';
  return { envoi: creerEnvoiSes(ses, expediteur), reel: true };
}

export interface BilanFileTransactionnelle {
  envoyes: number;
  reportes: number;
  echecs: number;
  annules: number;
  ignores: number;
}

/** Traite les messages dus. */
export async function traiterFileTransactionnelle(
  options: OptionsFileTransactionnelle = {},
): Promise<BilanFileTransactionnelle> {
  const bilan: BilanFileTransactionnelle = { envoyes: 0, reportes: 0, echecs: 0, annules: 0, ignores: 0 };
  const maintenant = options.horloge?.() ?? new Date();
  const journal = options.journal ?? console;
  const { envoi, reel } = envoiParDefaut(options);

  for (const message of file.values()) {
    if (message.statut !== 'en-attente' || message.aEnvoyerLe > maintenant.getTime()) continue;
    if (destinataireSupprime(message.destinataire)) {
      message.statut = 'annule';
      message.erreur = 'supprime';
      bilan.annules += 1;
      journal.info('[courriels] message annulé (suppression).');
      continue;
    }
    if (reel && !identiteLegaleComplete()) {
      message.erreur = 'identite';
      bilan.ignores += 1;
      journal.warn('[courriels] envoi réel bloqué : identité légale incomplète.');
      continue;
    }
    message.tentatives += 1;
    try {
      const contenu = composerModeleTransactionnel(message.modele, message.langue, message.variables);
      await envoi.envoyer({ a: message.destinataire, sujet: contenu.sujet, texte: contenu.texte, html: contenu.html });
      message.statut = 'envoye';
      message.erreur = null;
      bilan.envoyes += 1;
    } catch (erreur) {
      const code = erreur instanceof ErreurEnvoiCourriel ? (erreur.code ?? 'refus') : 'inconnue';
      const tentatives = message.tentatives;
      const delai = delaiAvantEssai(tentatives);
      message.erreur = code;
      if (delai === null) {
        message.statut = 'echec';
        bilan.echecs += 1;
        journal.warn(`[courriels] abandon (${code}) après ${tentatives} essai(s).`);
      } else {
        message.aEnvoyerLe = maintenant.getTime() + delai;
        bilan.reportes += 1;
        journal.warn(`[courriels] reporté (${code}).`);
      }
    }
  }
  return bilan;
}
