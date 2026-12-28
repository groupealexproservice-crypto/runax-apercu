import type { IncomingMessage, ServerResponse } from 'node:http';

export interface CertificatDEssai {
  cle: string;
  certificat: string;
}
export type Repondre = (requete: IncomingMessage, reponse: ServerResponse, securise: boolean) => void;
export interface Facade {
  vers: { ip: string; https: number; http: number };
  recues: string[];
  fermer(): Promise<void>;
}
export function certificatDEssai(noms: string[], dates?: { debut?: Date; fin?: Date }): CertificatDEssai;
export function ouvrirFacade(certificat: CertificatDEssai, repondre: Repondre): Promise<Facade>;
export function relayerVers(port: number): Repondre;
