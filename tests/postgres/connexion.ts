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

/**
 * Dans l'intégration continue, PostgreSQL n'attend pas le disque pendant les tests : son conteneur est jeté à la fin, et une
 * coupure de courant n'y perdrait que des données fictives. Requêtes, contraintes, verrous et erreurs restent les mêmes.
 *
 * Ailleurs, rien ne change : ce réglage vaut pour tout le serveur, qui peut contenir d'autres bases. La fonction rendue le
 * remet : l'exercice de restauration, dans la même tâche, se chronomètre avec un vrai disque.
 */
export async function sansAttendreLeDisque(url: string): Promise<() => Promise<void>> {
  const conteneurJetable = process.env.GITHUB_ACTIONS === 'true' && /@localhost(:\d+)?\//.test(url);
  if (!conteneurJetable) return async () => undefined;
  const regler = async (valeur: 'off' | 'DEFAULT') => {
    for (const reglage of ['fsync', 'full_page_writes']) await executer(url, `ALTER SYSTEM SET ${reglage} = ${valeur}`);
    await executer(url, 'SELECT pg_reload_conf()');
    console.log(`[postgres] Conteneur jetable : fsync et full_page_writes = ${valeur}.`);
  };
  await regler('off');
  return () => regler('DEFAULT');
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
