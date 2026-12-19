import 'server-only';
import { headers } from 'next/headers';
import { config } from '@/lib/config';
import { ENTETE_LANGUE, defaultLocale, isLocale, type Locale } from './locales';
import { cibleDuLien } from './pages';

/**
 * Langue de la requête en cours. Le proxy (proxy.ts) la déduit de l'adresse et écrase toute valeur envoyée par le
 * navigateur. Le français si l'en-tête manque ou si la langue n'est pas servie (RUNAX_LANGUES).
 */
export async function langueDeLaRequete(): Promise<Locale> {
  const valeur = (await headers()).get(ENTETE_LANGUE) ?? '';
  return isLocale(valeur) && config.langues.includes(valeur) ? valeur : defaultLocale;
}

/** Adresse d'une page (chemin français) vue depuis la requête en cours : dans sa langue si la page y est traduite. */
export async function adresseDansLaLangue(href: string): Promise<string> {
  return cibleDuLien(await langueDeLaRequete(), href).href;
}
