/** Tables décrites sur PostgreSQL. Le texte des requêtes ne contient que des noms du registre ; les valeurs passent à part. */
import type { NomDecrit } from '../modele-decrit';
import {
  colonneDe,
  descriptionDe,
  exigerFiltre,
  NOMS_DECRITS,
  type DepotsDecrits,
  type DepotTable,
  type DescriptionLibre,
  type Filtre,
  type OptionsListe,
} from './decrites';

type Ligne = Record<string, unknown>;

/** Exécute une requête sur la connexion de la transaction ; traduit un conflit d'unicité en ErreurConflit. */
export type Executer = <T extends object>(
  texte: string,
  valeurs: unknown[],
) => Promise<{ rows: T[]; rowCount: number | null }>;

/** Colonnes relues sous le nom de leur champ : les nombres en nombres, les dates telles que « AAAA-MM-JJ ». */
function colonnesLues({ champs }: DescriptionLibre): string {
  return Object.entries(champs)
    .map(([champ, nature]) => {
      const colonne = colonneDe(champ);
      const lue =
        nature.type === 'nombre' ? `${colonne}::float8` : nature.type === 'date' ? `${colonne}::text` : colonne;
      return `${lue} AS "${champ}"`;
    })
    .join(', ');
}

function versSql({ champs }: DescriptionLibre, champ: string, valeur: unknown): unknown {
  return champs[champ]?.type === 'objet' && valeur !== null ? JSON.stringify(valeur) : valeur;
}

/** Condition d'un filtre et ses valeurs, numérotées à partir de `rang`. */
function condition(filtre: Filtre<Ligne>, rang: number): { texte: string; valeurs: unknown[] } {
  const valeurs: unknown[] = [];
  const suivant = (valeur: unknown) => `$${rang + valeurs.push(valeur) - 1}`;
  const morceaux: string[] = [];
  for (const [champ, critere] of Object.entries(filtre)) {
    if (critere === undefined) continue;
    const colonne = colonneDe(champ);
    if (critere === null) morceaux.push(`${colonne} IS NULL`);
    else if (Array.isArray(critere)) morceaux.push(`${colonne} = ANY(${suivant(critere)})`);
    else if (typeof critere === 'object') {
      const { min, max } = critere as { min?: unknown; max?: unknown };
      if (min !== undefined) morceaux.push(`${colonne} >= ${suivant(min)}`);
      if (max !== undefined) morceaux.push(`${colonne} <= ${suivant(max)}`);
    } else morceaux.push(`${colonne} = ${suivant(critere)}`);
  }
  return { texte: morceaux.length === 0 ? '' : ` WHERE ${morceaux.join(' AND ')}`, valeurs };
}

function depotTablePostgres(executer: Executer, nom: NomDecrit): DepotTable<Ligne> {
  const description = descriptionDe(nom);
  const { table, cle } = description;
  const champs = Object.keys(description.champs);
  const lues = colonnesLues(description);
  const insertion = `INSERT INTO ${table} (${champs.map(colonneDe).join(', ')})
    VALUES (${champs.map((_, rang) => `$${rang + 1}`).join(', ')})`;
  const valeursDe = (ligne: Ligne) => champs.map((champ) => versSql(description, champ, ligne[champ]));

  async function lire(filtre: Filtre<Ligne> = {}, options: OptionsListe = {}): Promise<Ligne[]> {
    const { texte, valeurs } = condition(filtre, 1);
    const limite = options.limite === undefined ? '' : ` LIMIT ${Math.trunc(options.limite)}`;
    const resultat = await executer<Ligne>(
      `SELECT ${lues} FROM ${table}${texte} ORDER BY ordre${options.recentes ? ' DESC' : ''}${limite}${
        options.verrouiller ? ' FOR UPDATE' : ''
      }`,
      valeurs,
    );
    return resultat.rows;
  }

  return {
    async inserer(ligne) {
      await executer(insertion, valeursDe(ligne));
    },
    async insererSiNouveau(ligne) {
      return (await executer(`${insertion} ON CONFLICT DO NOTHING`, valeursDe(ligne))).rowCount === 1;
    },
    async enregistrer(ligne) {
      const autres = champs.filter((champ) => !cle.includes(champ)).map(colonneDe);
      const suite =
        autres.length === 0 ? 'NOTHING' : `UPDATE SET ${autres.map((c) => `${c} = EXCLUDED.${c}`).join(', ')}`;
      await executer(`${insertion} ON CONFLICT (${cle.map(colonneDe).join(', ')}) DO ${suite}`, valeursDe(ligne));
    },
    async trouver(filtre, options) {
      return (await lire(filtre, { ...options, limite: 1 }))[0] ?? null;
    },
    liste: lire,
    async modifier(filtre, changes) {
      exigerFiltre(filtre, 'modifier');
      const noms = Object.keys(changes).filter((champ) => changes[champ] !== undefined);
      if (noms.length === 0) return 0;
      const { texte, valeurs } = condition(filtre, noms.length + 1);
      const resultat = await executer(
        `UPDATE ${table} SET ${noms.map((champ, rang) => `${colonneDe(champ)} = $${rang + 1}`).join(', ')}${texte}`,
        [...noms.map((champ) => versSql(description, champ, changes[champ])), ...valeurs],
      );
      return resultat.rowCount ?? 0;
    },
    async supprimer(filtre) {
      exigerFiltre(filtre, 'supprimer');
      const { texte, valeurs } = condition(filtre, 1);
      return (await executer(`DELETE FROM ${table}${texte}`, valeurs)).rowCount ?? 0;
    },
    async compter(filtre = {}) {
      const { texte, valeurs } = condition(filtre, 1);
      return (
        (await executer<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}${texte}`, valeurs)).rows[0]?.n ?? 0
      );
    },
    async sommer(champ, filtre = {}) {
      const { texte, valeurs } = condition(filtre, 1);
      const resultat = await executer<{ somme: number }>(
        `SELECT coalesce(sum(${colonneDe(champ)}), 0)::float8 AS somme FROM ${table}${texte}`,
        valeurs,
      );
      return resultat.rows[0]?.somme ?? 0;
    },
    async grouper(par, champ, filtre = {}) {
      const { texte, valeurs } = condition(filtre, 1);
      const resultat = await executer<{ cle: string; lignes: number; somme: number }>(
        `SELECT ${colonneDe(par)}::text AS cle, count(*)::int AS lignes, coalesce(sum(${colonneDe(champ)}), 0)::float8 AS somme
         FROM ${table}${texte} GROUP BY 1 ORDER BY ${colonneDe(par)}::text COLLATE "C"`,
        valeurs,
      );
      return resultat.rows;
    },
  };
}

export function depotsDecritsPostgres(executer: Executer): DepotsDecrits {
  return Object.fromEntries(
    NOMS_DECRITS.map((nom) => [nom, depotTablePostgres(executer, nom)]),
  ) as unknown as DepotsDecrits;
}

/** Lecture complète des tables décrites, dans l'ordre d'écriture (outil de migration des données). */
export async function lireTablesDecrites(executer: Executer): Promise<Record<string, Ligne[]>> {
  const collections: Record<string, Ligne[]> = {};
  for (const nom of NOMS_DECRITS) collections[nom] = await depotTablePostgres(executer, nom).liste();
  return collections;
}
