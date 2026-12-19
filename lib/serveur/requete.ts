import { headers } from 'next/headers';

/**
 * Adresse du client pour limiter les tentatives. Derrière un proxy, on retient le dernier maillon de
 * X-Forwarded-For (ajouté par le proxy lui-même). Sans proxy qui transmet l'adresse, toutes les requêtes
 * partagent la même case : voir docs/deploiement.md.
 */
export async function adresseClient(): Promise<string> {
  const entete = (await headers()).get('x-forwarded-for');
  const dernier = entete?.split(',').pop()?.trim() ?? '';
  return dernier !== '' && dernier.length <= 64 ? dernier : 'inconnue';
}
