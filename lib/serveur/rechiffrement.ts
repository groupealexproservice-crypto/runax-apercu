/**
 * Changement de la clé des données (npm run donnees:rechiffrer, docs/sauvegardes.md) : relit chaque valeur écrite avec
 * une ancienne clé et l'écrit avec la clé courante. Un compte par transaction : interrompu, il reprend où il en était.
 */
import {
  chiffrer,
  clesInconnues,
  dechiffrer,
  ErreurCoffre,
  estJeton,
  identifiantDuJeton,
  lireClesDonnees,
} from './coffre';
import { stockageDe, type Depots, type OptionsStockage } from './depots';
import { TABLES_DECRITES, type DepotTable } from './depots/decrites';
import type { NomDecrit } from './modele-decrit';
import { chiffrerSecret, secretDuCompte } from './second-facteur';

/** Champ chiffré de chaque table, et champ du compte à qui sont ses lignes. Le contexte de ses jetons est « table:id ». */
export const COLONNES_CHIFFREES = {
  testsSportifs: { champ: 'contenu', compte: 'usagerId' },
  mesures: { champ: 'contenu', compte: 'usagerId' },
  comparaisons: { champ: 'note', compte: 'usagerId' },
  rapports: { champ: 'contenu', compte: 'usagerId' },
  revues: { champ: 'commentaire', compte: 'athleteId' },
  referencesAllure: { champ: 'raison', compte: 'usagerId' },
} as const satisfies Partial<Record<NomDecrit, { champ: string; compte: string }>>;

/** Empreintes des clés qui ont écrit ce que garde une base PostgreSQL. Les noms viennent du code, jamais d'une saisie. */
export const REQUETE_CLES_ECRITES = [
  ...Object.entries(COLONNES_CHIFFREES).map(
    ([nom, { champ }]) =>
      `SELECT split_part(${champ}, '.', 2) AS cle FROM ${TABLES_DECRITES[nom as NomDecrit].table} WHERE ${champ} IS NOT NULL`,
  ),
  "SELECT split_part(second_facteur_secret, '.', 2) FROM usagers WHERE second_facteur_secret LIKE 'c1.%'",
].join(' UNION ');

export interface BilanRechiffrement {
  /** Empreinte de la clé courante. */
  cle: string;
  lues: number;
  reecrites: number;
}

export async function renouvelerChiffrement(options?: OptionsStockage): Promise<BilanRechiffrement> {
  const cles = lireClesDonnees();
  if (cles.developpement) {
    throw new ErreurCoffre('RUNAX_CLE_DONNEES manque : la clé publique du développement ne protège rien.');
  }
  const stockage = stockageDe(options);
  const bilan: BilanRechiffrement = { cle: cles.courante.id, lues: 0, reecrites: 0 };
  const aJour = (valeur: string) => estEcritAvec(cles.courante.id, valeur);
  for (const usagerId of await stockage.lire((d) => d.usagers.identifiants())) {
    // Compté après l'écriture : une transaction rejouée ne compte pas deux fois.
    const { lues, reecrites } = await stockage.transaction((d) => rechiffrerCompte(d, usagerId, aJour));
    bilan.lues += lues;
    bilan.reecrites += reecrites;
  }
  return bilan;
}

async function rechiffrerCompte(
  d: Depots,
  usagerId: string,
  aJour: (valeur: string) => boolean,
): Promise<{ lues: number; reecrites: number }> {
  let lues = 0;
  let reecrites = 0;
  const usager = await d.usagers.parId(usagerId, { verrouiller: true });
  if (usager?.secondFacteurSecret) {
    lues += 1;
    if (!aJour(usager.secondFacteurSecret)) {
      const { secondFacteurCodes, secondFacteurActiveLe, secondFacteurDernierPas } = usager;
      const secret = chiffrerSecret(usagerId, secretDuCompte(usager) ?? '');
      await d.usagers.definirSecondFacteur(
        usagerId,
        secret,
        secondFacteurCodes,
        secondFacteurActiveLe,
        secondFacteurDernierPas,
      );
      reecrites += 1;
    }
  }
  for (const [nom, { champ, compte }] of Object.entries(COLONNES_CHIFFREES)) {
    const depot = depotDe(d, nom);
    for (const { id = '', [champ]: valeur } of await depot.liste({ [compte]: usagerId }, { verrouiller: true })) {
      if (!valeur) continue;
      lues += 1;
      if (aJour(valeur)) continue;
      const contexte = `${nom}:${id}`;
      await depot.modifier({ id }, { [champ]: chiffrer(dechiffrer(valeur, contexte), contexte) });
      reecrites += 1;
    }
  }
  return { lues, reecrites };
}

/**
 * Clé perdue : efface ce qu'elle seule lisait, et retire les seconds facteurs qu'elle gardait, pour que le serveur
 * redémarre. `cle` est l'identifiant donné par le refus de démarrer ; une clé encore présente est refusée.
 */
export async function effacerIllisibles(
  cle: string,
  options?: OptionsStockage,
): Promise<{ valeurs: number; secondsFacteurs: number }> {
  if (!/^[0-9a-f]{8}$/.test(cle)) throw new ErreurCoffre('Donnez l’identifiant de la clé perdue : 8 caractères.');
  if (clesInconnues([cle]).length === 0) {
    throw new ErreurCoffre(`La clé ${cle} est dans cet environnement : rien n’est effacé.`);
  }
  const stockage = stockageDe(options);
  const bilan = { valeurs: 0, secondsFacteurs: 0 };
  for (const usagerId of await stockage.lire((d) => d.usagers.identifiants())) {
    const { valeurs, facteur } = await stockage.transaction(async (d) => {
      const usager = await d.usagers.parId(usagerId, { verrouiller: true });
      const illisible = estEcritAvec(cle, usager?.secondFacteurSecret ?? '');
      if (illisible) {
        await d.usagers.definirSecondFacteur(usagerId, null, null, null, null);
        await d.jetons.supprimerNonUtilises(usagerId, 'second-facteur');
      }
      let effacees = 0;
      for (const [nom, { champ, compte }] of Object.entries(COLONNES_CHIFFREES)) {
        const depot = depotDe(d, nom);
        for (const { id = '', [champ]: valeur } of await depot.liste({ [compte]: usagerId }, { verrouiller: true })) {
          if (estEcritAvec(cle, valeur ?? '')) effacees += await depot.supprimer({ id });
        }
      }
      return { valeurs: effacees, facteur: illisible };
    });
    bilan.valeurs += valeurs;
    if (facteur) bilan.secondsFacteurs += 1;
  }
  return bilan;
}

const estEcritAvec = (cle: string, valeur: string) => estJeton(valeur) && identifiantDuJeton(valeur) === cle;

const depotDe = (d: Depots, nom: string) =>
  d[nom as keyof typeof COLONNES_CHIFFREES] as unknown as DepotTable<Record<string, string | null>>;
