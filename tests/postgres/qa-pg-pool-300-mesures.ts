/** Mesures du pool réel depuis le banc local, sans changement de configuration ni d’échéance. */
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { setTimeout as attendre } from 'node:timers/promises';
import type pg from 'pg';

function distribution(valeurs: number[]) {
  if (valeurs.length === 0) return null;
  const triees = [...valeurs].sort((a, b) => a - b);
  const centile = (p: number) => Math.round(triees[Math.ceil(p * triees.length) - 1]!);
  return { nombre: triees.length, p50: centile(0.5), p95: centile(0.95), max: centile(1) };
}

function chronometrerRequetes(client: pg.PoolClient, transactions: number[], verrous: number[]) {
  const verrouJournal = /\bFROM\s+"?revocations"?\s[\s\S]*\bFOR UPDATE\b/i;
  let debutTransaction: number | undefined;
  return new Proxy(client, {
    get(c, propriete) {
      if (propriete !== 'query') return Reflect.get(c, propriete);
      return async (requete: string | pg.QueryConfig, ...parametres: unknown[]) => {
        const sql = typeof requete === 'string' ? requete : requete.text;
        const debut = performance.now();
        if (sql.startsWith('BEGIN')) debutTransaction = debut;
        try {
          return await Reflect.apply(c.query, c, [requete, ...parametres]);
        } finally {
          if (verrouJournal.test(sql)) verrous.push(performance.now() - debut);
          if ((sql === 'COMMIT' || sql === 'ROLLBACK') && debutTransaction !== undefined) {
            transactions.push(performance.now() - debutTransaction);
            debutTransaction = undefined;
          }
        }
      };
    },
  });
}

export async function mesurerPool<T>(
  pool: pg.Pool,
  observateur: pg.Pool,
  nomApplication: string,
  operation: () => Promise<T>,
) {
  const connecter = pool.connect;
  const acquisitions: number[] = [];
  const acquisitionsRefusees: number[] = [];
  const transactions: number[] = [];
  const verrous: number[] = [];
  const picsPool = { total: 0, actives: 0, inactives: 0, enAttente: 0 };
  const picsSql = { actives: 0, attendentUnVerrou: 0, echantillons: 0 };
  const boucle = monitorEventLoopDelay({ resolution: 10 });
  const releverPool = () => {
    picsPool.total = Math.max(picsPool.total, pool.totalCount);
    picsPool.actives = Math.max(picsPool.actives, pool.totalCount - pool.idleCount);
    picsPool.inactives = Math.max(picsPool.inactives, pool.idleCount);
    picsPool.enAttente = Math.max(picsPool.enAttente, pool.waitingCount);
  };
  pool.connect = ((rappel?: Parameters<typeof pool.connect>[0]) => {
    const debut = performance.now();
    if (rappel) {
      connecter.call(pool, (erreur, client, rendre) => {
        if (erreur || !client) {
          acquisitionsRefusees.push(performance.now() - debut);
          rappel(erreur, client, rendre);
          return;
        }
        acquisitions.push(performance.now() - debut);
        releverPool();
        rappel(erreur, chronometrerRequetes(client, transactions, verrous), rendre);
      });
      releverPool();
      return;
    }
    const connexion = Reflect.apply(connecter, pool, []) as Promise<pg.PoolClient>;
    releverPool();
    return connexion.then(
      (client) => {
        acquisitions.push(performance.now() - debut);
        releverPool();
        return chronometrerRequetes(client, transactions, verrous);
      },
      (erreur: unknown) => {
        acquisitionsRefusees.push(performance.now() - debut);
        throw erreur;
      },
    );
  }) as typeof pool.connect;

  let termine = false;
  const observer = async () => {
    while (!termine) {
      const { rows } = await observateur.query<{ actives: number; verrous: number }>(
        `SELECT count(*) FILTER (WHERE state = 'active')::int AS actives,
                count(*) FILTER (WHERE wait_event_type = 'Lock')::int AS verrous
         FROM pg_stat_activity WHERE datname = current_database() AND application_name = $1`,
        [nomApplication],
      );
      picsSql.actives = Math.max(picsSql.actives, rows[0]!.actives);
      picsSql.attendentUnVerrou = Math.max(picsSql.attendentUnVerrou, rows[0]!.verrous);
      picsSql.echantillons += 1;
      releverPool();
      await attendre(25);
    }
  };
  const observation = observer().then(
    () => null,
    (erreur: unknown) => erreur,
  );
  boucle.enable();
  const debut = performance.now();
  const debutCpu = process.cpuUsage();
  try {
    const resultat = await operation();
    const cpu = process.cpuUsage(debutCpu);
    const dureeMs = Math.round(performance.now() - debut);
    termine = true;
    const erreur = await observation;
    if (erreur) throw erreur;
    releverPool();
    return {
      resultat,
      dureeMs,
      cpuProcessusMs: Math.round((cpu.user + cpu.system) / 1000),
      retardBoucleP95Ms: Math.round(boucle.percentile(95) / 1e6),
      taillePool: pool.options.max,
      echeanceConnexionMs: pool.options.connectionTimeoutMillis,
      picsPool,
      picsSql,
      acquisitionMs: distribution(acquisitions),
      acquisitionRefuseeMs: distribution(acquisitionsRefusees),
      transactionMs: distribution(transactions),
      requeteVerrouMs: distribution(verrous),
    };
  } finally {
    termine = true;
    pool.connect = connecter;
    boucle.disable();
    await observation;
  }
}
