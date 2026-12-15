// L'attribut « type: json » est exigé par Node pour les modules qui le chargent sans Next.js ni Vitest : scripts
// (scripts/chargeur-ts.mjs) et parcours navigateur, qui importent des modules du domaine.
import fr from '@/messages/fr.json' with { type: 'json' };
import en from '@/messages/en.json' with { type: 'json' };
import type { Locale } from './locales';

export type Messages = typeof fr;

const dictionaries: Record<Locale, Messages> = { fr, en: en as Messages };

type Join<K, P> = K extends string ? (P extends string ? `${K}.${P}` : never) : never;
type Paths<T> = T extends string
  ? never
  : { [K in keyof T]: K extends string ? (T[K] extends string ? K : Join<K, Paths<T[K]>>) : never }[keyof T];
export type MessageKey = Paths<Messages>;

function lookup(dict: Messages, key: string): string | undefined {
  let node: unknown = dict;
  for (const part of key.split('.')) {
    if (node && typeof node === 'object' && part in node) node = (node as Record<string, unknown>)[part];
    else return undefined;
  }
  return typeof node === 'string' && node.length > 0 ? node : undefined;
}

/**
 * Retourne une fonction de traduction. Une clé absente ou vide dans la langue demandée
 * retombe sur le français, pour qu'aucune page n'affiche une clé brute.
 */
export function getT(locale: Locale) {
  const dict = dictionaries[locale];
  return (key: MessageKey, vars?: Record<string, string | number>): string => {
    const raw = lookup(dict, key) ?? lookup(fr, key) ?? key;
    return vars ? raw.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`)) : raw;
  };
}

export type T = ReturnType<typeof getT>;
