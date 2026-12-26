import { headers } from 'next/headers';

const IPV4 = /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
/** Forme compacte ou complète ; assez stricte pour écarter un texte libre glissé dans l'en-tête. */
const IPV6 = /^[0-9a-fA-F:]{2,45}$/;

/** Dernier maillon de X-Forwarded-For s'il est une adresse IP ; sinon « inconnue ». */
export function adresseDepuisEntete(entete: string | null): string {
  const dernier = entete?.split(',').pop()?.trim() ?? '';
  if (dernier === '' || dernier.length > 64) return 'inconnue';
  if (IPV4.test(dernier)) return dernier;
  if (dernier.includes(':') && IPV6.test(dernier) && !dernier.includes(':::')) return dernier;
  return 'inconnue';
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
