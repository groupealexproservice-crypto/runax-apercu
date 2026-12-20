import { intlLocale, type Locale } from './locales';

/**
 * Remplace chaque marque « {nom} » d'un texte par sa valeur. Une marque sans valeur reste telle quelle : un oubli se
 * voit sur la page et dans les tests. Module pur, utilisable par le serveur et le navigateur.
 */
export function remplir(texte: string, valeurs: Readonly<Record<string, string | number>>): string {
  return texte.replace(/\{(\w+)\}/g, (marque, nom: string) => {
    const valeur = valeurs[nom];
    return valeur === undefined ? marque : String(valeur);
  });
}

/** Formes d'un texte selon un nombre, avec la marque « {n} » : `un` au singulier, `plusieurs` sinon. */
export interface Formes {
  un: string;
  plusieurs: string;
}

/**
 * Texte accordé au nombre `n`, selon la règle de la langue : en français, 0 et 1 prennent le singulier
 * (« 0 commentaire ») ; en anglais, 1 seulement (« 0 comments »). Le nombre s'écrit à la manière de la langue.
 */
export function accorder(formes: Formes, n: number, langue: Locale): string {
  const forme = new Intl.PluralRules(intlLocale[langue]).select(n) === 'one' ? formes.un : formes.plusieurs;
  return remplir(forme, { n: new Intl.NumberFormat(intlLocale[langue]).format(n) });
}
