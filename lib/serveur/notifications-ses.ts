/**
 * Réception des avis SNS de SES. Appelée seulement par la route signée. Aucune adresse n’est rendue ni journalisée.
 */
import { lireConfigurationSes } from './courriel/configuration-ses';
import { appliquerAvisSes, type AvisSes } from './courriel/rebonds';
import {
  lireMessageSns,
  signatureSnsValide,
  urlAbonnementSnsValide,
  type LireCertificat,
  type MessageSns,
} from './courriel/sns';

export type FetchSns = (url: string) => Promise<Response>;

export interface OptionsNotificationSes {
  lireCertificat?: LireCertificat;
  fetchSns?: FetchSns;
  journal?: Pick<Console, 'info' | 'warn'>;
}

export type IssueNotification = 'ok' | 'ferme' | 'refuse' | 'illisible';

async function confirmerAbonnement(message: MessageSns, fetchSns: FetchSns): Promise<boolean> {
  if (!message.SubscribeURL || !urlAbonnementSnsValide(message.SubscribeURL)) return false;
  const reponse = await fetchSns(message.SubscribeURL);
  return reponse.ok;
}

/** Traite un corps SNS déjà lu. */
export async function traiterNotificationSes(
  brut: unknown,
  options: OptionsNotificationSes = {},
): Promise<IssueNotification> {
  const ses = lireConfigurationSes();
  if (!ses.actif) return 'ferme';
  const message = lireMessageSns(brut);
  if (!message) return 'illisible';
  if (ses.topicSns && message.TopicArn !== ses.topicSns) return 'refuse';
  if (!(await signatureSnsValide(message, options.lireCertificat))) return 'refuse';

  const journal = options.journal ?? console;
  if (message.Type === 'SubscriptionConfirmation') {
    const ok = await confirmerAbonnement(message, options.fetchSns ?? fetch);
    journal.info(ok ? '[courriels] abonnement SNS confirmé.' : '[courriels] abonnement SNS refusé.');
    return ok ? 'ok' : 'refuse';
  }
  if (message.Type !== 'Notification') return 'ok';

  let avis: AvisSes;
  try {
    avis = JSON.parse(message.Message) as AvisSes;
  } catch {
    return 'illisible';
  }
  const bilan = appliquerAvisSes(avis);
  const nombre = bilan.ajoutes;
  if (nombre > 0) journal.info(`[courriels] ${nombre} destinataire(s) retiré(s).`);
  return 'ok';
}
