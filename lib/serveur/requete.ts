import { isIP } from 'node:net';
import { headers } from 'next/headers';

/** Dernier maillon de X-Forwarded-For s'il est une adresse IP ; sinon « inconnue ». */
export function adresseDepuisEntete(entete: string | null): string {
  const dernier = entete?.split(',').pop()?.trim() ?? '';
  if (dernier === '' || dernier.length > 64) return 'inconnue';
  return isIP(dernier) === 0 ? 'inconnue' : dernier;
}

/**
 * Adresse du client pour limiter les tentatives. Derrière un proxy, on retient le dernier maillon de
 * X-Forwarded-For (ajouté par le proxy lui-même). Sans proxy qui transmet l'adresse, toutes les requêtes
 * partagent la même case : voir docs/deploiement.md. Un maillon qui n'est pas une adresse IP est ignoré :
 * un client ne doit pas choisir lui-même la case de limitation.
 */
export async function adresseClient(): Promise<string> {
  return adresseDepuisEntete((await headers()).get('x-forwarded-for'));
}
