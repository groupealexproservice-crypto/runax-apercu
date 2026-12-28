/** Connexions des tests PostgreSQL, communes à la base modèle (base-modele.ts) et aux tests (aide.ts). */
import pg from 'pg';

/** Schéma où travaillent les tests. Chaque test a sa propre base : ce nom peut être le même partout. */
export const SCHEMA_DE_TEST = 'test_runax';

/**
 * La même connexion, vers une autre base du serveur. Remplacement textuel : une adresse de socket local
 * (postgresql://utilisateur@/base?host=/var/run/postgresql) n'est pas une URL valide pour le constructeur URL.
 */
export function urlDeBase(url: string, nom: string): string {
  const morceaux = /^(postgres(?:ql)?:\/\/[^/]*\/)([^?]*)(.*)$/.exec(url);
  if (!morceaux) throw new Error('Chaîne de connexion non reconnue.');
  return `${morceaux[1]}${nom}${morceaux[3]}`;
}

/** Une seule commande, dans sa propre connexion. */
export async function executer(url: string, sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}
