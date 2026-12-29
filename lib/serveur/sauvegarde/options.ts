/**
 * Options des commandes de sauvegarde et de reprise (scripts/sauvegarde.ts). Ce qui n'est pas déclaré ici arrête la
 * commande avant sa première lecture : une option ignorée ferait croire à une simulation, ou à un journal relu qui ne
 * l'a pas été. Un argument refusé n'est jamais affiché : il peut contenir un mot de passe.
 */
import { ErreurSauvegarde } from './types';

interface Declaration {
  /** Options suivies d'une valeur. */
  valeurs: readonly string[];
  /** Options écrites seules : leur présence vaut oui. */
  seules: readonly string[];
}

const COMMANDES = {
  creer: { valeurs: ['raison', 'source'], seules: ['alerter', 'sans-rotation'] },
  controler: { valeurs: [], seules: ['alerter', 'rapide'] },
  restaurer: { valeurs: ['fichier', 'base', 'vers-dossier'], seules: [] },
  lister: { valeurs: [], seules: [] },
  suppressions: { valeurs: ['base', 'dossier', 'journal'], seules: ['ancienne-base', 'essai', 'appliquer'] },
  'fermer-acces': {
    valeurs: ['base', 'dossier', 'temoin', 'journal', 'coupure'],
    seules: ['ancienne-base', 'effacer-sante', 'essai', 'appliquer'],
  },
  'mettre-en-quarantaine': { valeurs: ['base'], seules: ['essai', 'appliquer'] },
} as const satisfies Record<string, Declaration>;

export type CommandeSauvegarde = keyof typeof COMMANDES;

/** Deux réponses à la même question : la commande n'en choisit pas une. */
const OPPOSEES = [
  ['base', 'dossier'],
  ['base', 'vers-dossier'],
  ['essai', 'appliquer'],
] as const;

function refus(message: string): ErreurSauvegarde {
  return new ErreurSauvegarde(`${message} Rien n'a été fait.`, 'configuration');
}

function estCommande(nom: string): nom is CommandeSauvegarde {
  return Object.hasOwn(COMMANDES, nom);
}

/** La commande demandée et ses options, toutes connues, écrites une fois et bien employées. Refuse tout le reste. */
export function lireCommande(args: readonly string[]): { commande: CommandeSauvegarde; lues: Map<string, string> } {
  const [commande = '', ...reste] = args;
  if (!estCommande(commande)) {
    throw refus(`Commande attendue : ${Object.keys(COMMANDES).join(', ')} (docs/sauvegardes.md).`);
  }
  const { valeurs, seules }: Declaration = COMMANDES[commande];
  const lues = new Map<string, string>();
  for (let i = 0; i < reste.length; i += 1) {
    const [option = '', collee] = (reste[i] ?? '').split('=');
    if (!option.startsWith('--')) throw refus(`Argument ${i + 1} de trop : une valeur suit toujours son option.`);
    const nom = option.slice(2);
    if (!valeurs.includes(nom) && !seules.includes(nom)) {
      const connues = [...valeurs, ...seules].map((o) => `--${o}`).join(', ');
      const citee = /^[\p{L}\d-]{1,30}$/u.test(nom) ? ` : ${option}` : '';
      throw refus(`Option inconnue${citee}. Pour « ${commande} » : ${connues || 'aucune option'}.`);
    }
    if (collee !== undefined) throw refus(`Séparez ${option} et sa valeur par une espace, pas par « = ».`);
    if (lues.has(nom)) throw refus(`${option} est écrite deux fois : gardez-en une.`);
    const suivante = reste[i + 1];
    const valeur = suivante === undefined || suivante.startsWith('--') ? null : suivante;
    if (seules.includes(nom)) {
      if (valeur !== null) throw refus(`${option} s'écrit seule : la mettre vaut oui, l'enlever vaut non.`);
      lues.set(nom, '');
    } else {
      if (valeur === null || valeur.trim() === '') throw refus(`${option} attend une valeur.`);
      lues.set(nom, valeur);
      i += 1;
    }
  }
  for (const [une, autre] of OPPOSEES) {
    if (lues.has(une) && lues.has(autre)) throw refus(`Choisissez --${une} ou --${autre}, pas les deux.`);
  }
  return { commande, lues };
}
