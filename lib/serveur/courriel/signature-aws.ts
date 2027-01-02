/**
 * Signature AWS Signature Version 4, pour l’API SES. Aucune clé n’est journalisée.
 */
import { createHash, createHmac } from 'node:crypto';

export interface IdentifiantsAws {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
}

function hmac(cle: Buffer | string, texte: string): Buffer {
  return createHmac('sha256', cle).update(texte, 'utf8').digest();
}

function sha256Hex(texte: string): string {
  return createHash('sha256').update(texte, 'utf8').digest('hex');
}

function horodatage(instant: Date): { amzDate: string; jour: string } {
  const iso = instant
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
  return { amzDate: iso, jour: iso.slice(0, 8) };
}

/** En-têtes signés pour une requête POST JSON. */
export function signerRequeteAws(options: {
  methode: string;
  hote: string;
  chemin: string;
  corps: string;
  region: string;
  service: string;
  identifiants: IdentifiantsAws;
  instant?: Date;
}): Record<string, string> {
  const instant = options.instant ?? new Date();
  const { amzDate, jour } = horodatage(instant);
  const empreinteCorps = sha256Hex(options.corps);
  const entetes: Record<string, string> = {
    'content-type': 'application/json',
    host: options.hote,
    'x-amz-content-sha256': empreinteCorps,
    'x-amz-date': amzDate,
  };
  if (options.identifiants.sessionToken) entetes['x-amz-security-token'] = options.identifiants.sessionToken;

  const noms = Object.keys(entetes).sort();
  const entetesCanoniques = noms.map((nom) => `${nom}:${entetes[nom]}\n`).join('');
  const signes = noms.join(';');
  const requeteCanonique = [options.methode, options.chemin, '', entetesCanoniques, signes, empreinteCorps].join('\n');
  const portee = `${jour}/${options.region}/${options.service}/aws4_request`;
  const aSigner = ['AWS4-HMAC-SHA256', amzDate, portee, sha256Hex(requeteCanonique)].join('\n');
  const kDate = hmac(`AWS4${options.identifiants.secretAccessKey}`, jour);
  const kRegion = hmac(kDate, options.region);
  const kService = hmac(kRegion, options.service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(aSigner, 'utf8').digest('hex');
  return {
    ...entetes,
    authorization: `AWS4-HMAC-SHA256 Credential=${options.identifiants.accessKeyId}/${portee}, SignedHeaders=${signes}, Signature=${signature}`,
  };
}
