/**
 * Typographie française des contenus. Leurs textes s'écrivent avec des espaces ordinaires ; à l'affichage, celles qui
 * précèdent « : ; ? ! », bordent les guillemets ou suivent un nombre deviennent insécables. Une ligne ne commence donc
 * jamais par un signe, et « 3 000 m » ne se coupe pas. L'anglais n'a pas ces espaces. Un texte enregistré ou comparé
 * (le titre d'un plan) et les données structurées gardent des espaces ordinaires.
 */
export function typographier<T>(valeur: T): T {
  if (typeof valeur === 'string') {
    return valeur
      .replace(/ (?=[:;?!»])/g, '\u00a0')
      .replace(/(?<=«) /g, '\u00a0')
      .replace(/(?<=\d) (?=\d{3}(?!\d)|(?:k?m|min|h|s)\b|[%$])/g, '\u00a0') as T;
  }
  if (Array.isArray(valeur)) return valeur.map((element: unknown) => typographier(element)) as T;
  if (valeur && typeof valeur === 'object') {
    return Object.fromEntries(Object.entries(valeur).map(([cle, element]) => [cle, typographier(element)])) as T;
  }
  return valeur;
}
