/**
 * Vérification des messages Amazon SNS (rebonds et plaintes SES).
 * Le certificat n’est lu que depuis un hôte sns.<région>.amazonaws.com, en HTTPS.
 * Documentation : https://docs.aws.amazon.com/sns/latest/dg/sns-verify-signature-of-message.html
 */
import { createVerify } from 'node:crypto';

export interface MessageSns {
  Type: string;
  MessageId: string;
  TopicArn: string;
  Message: string;
  Timestamp: string;
  SignatureVersion: string;
  Signature: string;
  SigningCertURL: string;
  Subject?: string;
  SubscribeURL?: string;
  Token?: string;
}

const HOTES_SNS = /^sns\.[a-z0-9-]+\.amazonaws\.com$/;

export function urlCertificatSnsValide(url: string): boolean {
  try {
    const lu = new URL(url);
    return lu.protocol === 'https:' && HOTES_SNS.test(lu.hostname) && lu.pathname.endsWith('.pem');
  } catch {
    return false;
  }
}

export function urlAbonnementSnsValide(url: string): boolean {
  try {
    const lu = new URL(url);
    return lu.protocol === 'https:' && HOTES_SNS.test(lu.hostname);
  } catch {
    return false;
  }
}

function texteASigner(message: MessageSns): string {
  const lignes: string[] = [];
  const ajouter = (cle: string, valeur: string | undefined) => {
    if (valeur === undefined) return;
    lignes.push(cle, valeur);
  };
  if (message.Type === 'Notification') {
    ajouter('Message', message.Message);
    ajouter('MessageId', message.MessageId);
    if (message.Subject !== undefined) ajouter('Subject', message.Subject);
    ajouter('Timestamp', message.Timestamp);
    ajouter('TopicArn', message.TopicArn);
    ajouter('Type', message.Type);
  } else {
    ajouter('Message', message.Message);
    ajouter('MessageId', message.MessageId);
    ajouter('SubscribeURL', message.SubscribeURL);
    ajouter('Timestamp', message.Timestamp);
    ajouter('Token', message.Token);
    ajouter('TopicArn', message.TopicArn);
    ajouter('Type', message.Type);
  }
  return `${lignes.join('\n')}\n`;
}

export function lireMessageSns(brut: unknown): MessageSns | null {
  if (brut === null || typeof brut !== 'object') return null;
  const m = brut as Record<string, unknown>;
  const texte = (cle: string) => (typeof m[cle] === 'string' ? m[cle] : undefined);
  const Type = texte('Type');
  const MessageId = texte('MessageId');
  const TopicArn = texte('TopicArn');
  const Message = texte('Message');
  const Timestamp = texte('Timestamp');
  const SignatureVersion = texte('SignatureVersion');
  const Signature = texte('Signature');
  const SigningCertURL = texte('SigningCertURL');
  if (
    !Type ||
    !MessageId ||
    !TopicArn ||
    !Message ||
    !Timestamp ||
    !SignatureVersion ||
    !Signature ||
    !SigningCertURL
  ) {
    return null;
  }
  return {
    Type,
    MessageId,
    TopicArn,
    Message,
    Timestamp,
    SignatureVersion,
    Signature,
    SigningCertURL,
    Subject: texte('Subject'),
    SubscribeURL: texte('SubscribeURL'),
    Token: texte('Token'),
  };
}

export type LireCertificat = (url: string) => Promise<string>;

async function certificatParDefaut(url: string): Promise<string> {
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error('certificat');
  return reponse.text();
}

/** Vérifie la signature SNS. Faux si le certificat, l’hôte ou la signature ne conviennent pas. */
export async function signatureSnsValide(
  message: MessageSns,
  lireCertificat: LireCertificat = certificatParDefaut,
): Promise<boolean> {
  if (!urlCertificatSnsValide(message.SigningCertURL)) return false;
  if (message.SignatureVersion !== '1' && message.SignatureVersion !== '2') return false;
  let pem: string;
  try {
    pem = await lireCertificat(message.SigningCertURL);
  } catch {
    return false;
  }
  const algo = message.SignatureVersion === '2' ? 'RSA-SHA256' : 'RSA-SHA1';
  try {
    const verificateur = createVerify(algo);
    verificateur.update(texteASigner(message), 'utf8');
    return verificateur.verify(pem, message.Signature, 'base64');
  } catch {
    return false;
  }
}
