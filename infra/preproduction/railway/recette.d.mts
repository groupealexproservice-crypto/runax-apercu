import type { Server } from 'node:http';

export function commandeNext(port?: number): string[];
export function creerPortail(reglages: {
  domaine: string;
  alias?: string;
  /** Empreinte SHA-256 de « nom:mot de passe ». */
  digest: Buffer;
  backendPort?: number;
  publicApercu?: boolean;
  actifsPublics?: Set<string>;
}): Server;
