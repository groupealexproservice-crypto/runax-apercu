/**
 * Les exemples de docs/api.md, lus par les tests des adresses : une réponse réelle porte les mêmes champs que l'exemple
 * écrit, de même nature. Un champ ajouté, retiré ou renommé sans le document fait échouer le test de son adresse.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const DOCUMENT_API = readFileSync(path.join(process.cwd(), 'docs/api.md'), 'utf8');

/** Exemple de réponse écrit sous le titre d'une adresse : « ### `GET /api/challenges` ». */
export function exempleDe(adresse: string): unknown {
  const apres = DOCUMENT_API.split(`\n### \`${adresse}\`\n`)[1]?.split(/\n#{2,3} /)[0];
  const exemple = /```json\n([\s\S]*?)\n```/.exec(apres ?? '')?.[1];
  if (exemple === undefined) throw new Error(`docs/api.md n'a pas d'exemple pour ${adresse}.`);
  return JSON.parse(exemple) as unknown;
}

/**
 * Ce qui sépare une réponse de son exemple. Une valeur `null` d'un côté ne dit pas la nature de l'autre : le document
 * l'explique en mots. Chaque élément d'une liste se compare au premier de l'exemple.
 */
export function ecartsAvec(exemple: unknown, reponse: unknown, ou = 'réponse'): string[] {
  if (exemple === null || reponse === null) return [];
  if (Array.isArray(exemple) && Array.isArray(reponse)) {
    const modele = exemple[0] as unknown;
    if (modele === undefined) return reponse.length === 0 ? [] : [`${ou} : l'exemple montre une liste vide`];
    return reponse.flatMap((element, i) => ecartsAvec(modele, element, `${ou}[${i}]`));
  }
  if (typeof exemple !== typeof reponse || Array.isArray(exemple) || Array.isArray(reponse)) {
    return [`${ou} : la nature diffère`];
  }
  if (typeof exemple !== 'object' || typeof reponse !== 'object') return [];
  const [ecrit, recu] = [exemple, reponse] as [Record<string, unknown>, Record<string, unknown>];
  return [...new Set([...Object.keys(ecrit), ...Object.keys(recu)])].flatMap((cle) => {
    if (!(cle in ecrit)) return [`${ou}.${cle} : absent de l'exemple`];
    if (!(cle in recu)) return [`${ou}.${cle} : absent de la réponse`];
    return ecartsAvec(ecrit[cle], recu[cle], `${ou}.${cle}`);
  });
}
