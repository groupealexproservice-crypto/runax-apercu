/** Vrai pilote PostgreSQL verrouillé, transport TCP fictif loopback. Aucune base, aucune requête SQL ni secret réel.
 * Les actions, la résolution de session et l'adaptateur restent réels ; seul le contexte HTTP Next est simulé.
 */
import { afterAll, afterEach, expect, it, vi } from 'vitest';
import { getT } from '@/lib/i18n/messages';
import { ENTETE_LANGUE } from '@/lib/i18n/locales';
import { NOM_COOKIE } from '@/lib/serveur/sessions';
import { stockageIndisponible } from '@/lib/actions/panne-stockage';

const { serveur, sockets, etat, port } = await vi.hoisted(async () => {
  const { createServer } = await import('node:net');
  const sockets = new Set<import('node:net').Socket>();
  const etat = {
    mode: 'querydrop' as 'querydrop' | 'sqlerror' | 'commitdrop' | 'healthy' | 'rollbackdrop',
    mutations: 0,
    codeMutation: null as null | '40001' | '40P01',
    commits: 0,
    rollbacks: 0,
    commandes: 0,
    langue: 'fr' as 'fr' | 'en',
    acceptes: 0,
  };
  const cadre = (type: string, donnees = Buffer.alloc(0)) => {
    const n = Buffer.alloc(4);
    n.writeInt32BE(donnees.length + 4);
    return Buffer.concat([Buffer.from(type), n, donnees]);
  };
  const pret = (etat = 'I') => cadre('Z', Buffer.from(etat));
  const termine = (commande: string) => cadre('C', Buffer.from(commande + '\0'));
  const ligne = (colonnes: readonly [string, number, number][], valeurs: readonly (string | null)[]) => {
    const n = Buffer.alloc(2);
    n.writeInt16BE(colonnes.length);
    const champs = colonnes.map(([nom, oid, taille]) => {
      const meta = Buffer.alloc(18);
      meta.writeUInt32BE(oid, 6);
      meta.writeInt16BE(taille, 10);
      meta.writeInt32BE(-1, 12);
      return Buffer.concat([Buffer.from(nom + '\0'), meta]);
    });
    const cellules = valeurs.map((v) => {
      const taille = Buffer.alloc(4);
      const brut = v === null ? Buffer.alloc(0) : Buffer.from(v);
      taille.writeInt32BE(v === null ? -1 : brut.length);
      return Buffer.concat([taille, brut]);
    });
    return [cadre('T', Buffer.concat([n, ...champs])), cadre('D', Buffer.concat([n, ...cellules]))];
  };
  const serveur = createServer((socket) => {
    sockets.add(socket);
    etat.acceptes++;
    socket.on('error', () => {});
    socket.on('close', () => sockets.delete(socket));
    let tampon = Buffer.alloc(0);
    let demarre = false;
    let commandeEtendue = '';
    // Émulateur minimal du protocole, aucun accès à une base ni traitement/persistance SQL.
    socket.on('data', (donnees) => {
      tampon = Buffer.concat([tampon, donnees]);
      if (!demarre) {
        if (tampon.length < 4 || tampon.length < tampon.readUInt32BE(0)) return;
        tampon = tampon.subarray(tampon.readUInt32BE(0));
        demarre = true;
        socket.write(Buffer.concat([cadre('R', Buffer.alloc(4)), pret()]));
      }
      while (tampon.length >= 5 && tampon.length >= 1 + tampon.readUInt32BE(1)) {
        const fin = 1 + tampon.readUInt32BE(1);
        const type = String.fromCharCode(tampon[0]!);
        const corps = tampon.subarray(5, fin);
        tampon = tampon.subarray(fin);
        if (type === 'X') return;
        if (type === 'Q') {
          etat.commandes++;
          const sql = corps.toString('utf8', 0, corps.length - 1);
          if (etat.mode === 'querydrop') {
            socket.end();
            return;
          }
          if (etat.mode === 'sqlerror') {
            socket.write(
              Buffer.concat([cadre('E', Buffer.from('SERROR\0C42601\0MSyntaxe fictive refusee\0\0')), pret()]),
            );
            continue;
          }
          if (sql === 'COMMIT') {
            etat.commits++;
            if (etat.mode === 'commitdrop') {
              // Commande effectivement reçue ; la réponse n'arrive jamais. Aucune confirmation de commit.
              socket.end();
              return;
            }
          } else if (sql === 'ROLLBACK') {
            etat.rollbacks++;
            if (etat.mode === 'rollbackdrop') {
              socket.end();
              return;
            }
          }
          socket.write(
            Buffer.concat([
              termine(sql.startsWith('BEGIN') ? 'BEGIN' : sql),
              pret(sql.startsWith('BEGIN') ? 'T' : 'I'),
            ]),
          );
        } else if (type === 'P') {
          const debut = corps.indexOf(0) + 1;
          commandeEtendue = corps.toString('utf8', debut, corps.indexOf(0, debut));
        } else if (type === 'S') {
          etat.commandes++;
          const reponses = [cadre('1'), cadre('2')];
          if (commandeEtendue.includes('pg_try_advisory_xact_lock_shared')) {
            reponses.push(...ligne([['acquis', 16, 1]], ['t']), termine('SELECT 1'));
          } else if (commandeEtendue.includes('pg_db_role_setting')) {
            reponses.push(
              ...ligne(
                [
                  ['valeur', 25, -1],
                  ['commentaire', 25, -1],
                  ['schema_public', 25, -1],
                ],
                [null, null, null],
              ),
              termine('SELECT 1'),
            );
          } else if (commandeEtendue.startsWith('UPDATE usagers SET pseudo')) {
            etat.mutations++;
            if (etat.codeMutation) {
              reponses.push(
                cadre('n'),
                cadre('E', Buffer.from('SERROR\0C' + etat.codeMutation + '\0MConflit fictif\0\0')),
                pret('E'),
              );
              etat.codeMutation = null;
              socket.write(Buffer.concat(reponses));
              continue;
            }
            reponses.push(cadre('n'), termine('UPDATE 1'));
          } else {
            socket.destroy();
            return;
          }
          reponses.push(pret('T'));
          socket.write(Buffer.concat(reponses));
        }
      }
    });
  });
  await new Promise<void>((resolve, reject) => {
    serveur.once('error', reject);
    serveur.listen(0, '127.0.0.1', resolve);
  });
  const port = (serveur.address() as import('node:net').AddressInfo).port;
  vi.stubEnv('RUNAX_STOCKAGE', 'postgres');
  vi.stubEnv('RUNAX_DATABASE_URL', `postgres://test-driver@127.0.0.1:${port}/runax_diag_test`);
  vi.stubEnv('RUNAX_LANGUES', 'fr,en');
  vi.stubEnv('RUNAX_REVOCATIONS_CLE', undefined);
  vi.stubEnv('RUNAX_REVOCATIONS_DOSSIER', undefined);
  return { serveur, sockets, etat, port };
});
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (nom: string) => (nom === NOM_COOKIE ? { name: nom, value: 'fictif-jeton-diagnostic' } : undefined),
  }),
  headers: async () => ({ get: (nom: string) => (nom === ENTETE_LANGUE ? etat.langue : null) }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));

const { enregistrerSortie } = await import('@/lib/actions/journal');
const { enregistrerPlan } = await import('@/lib/actions/plans');
const { sauverProfil } = await import('@/lib/actions/compte');
const { enregistrerBilan } = await import('@/lib/actions/recuperation');
const { stockageDeInstance } = await import('@/lib/serveur/depots');
const { creerPoolPostgres, creerStockagePostgres } = await import('@/lib/serveur/depots/postgres');
const { dateDuJour } = await import('@/lib/domain/validation');
vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
const vue = await import('@/lib/serveur/vue');
const { revalidatePath } = await import('next/cache');
const { redirect } = await import('next/navigation');
const stockage = stockageDeInstance();
const url = `postgres://test-driver@127.0.0.1:${port}/runax_diag_test`;

function form(champs: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(champs)) f.set(k, v);
  f.set('motDePasse', 'secret-fictif-hors-formulaire');
  f.set('jeton', 'fictif-hors-formulaire');
  return f;
}

const cas = [
  [
    'journal',
    enregistrerSortie,
    form({
      date: dateDuJour(new Date()),
      type: 'facile',
      sport: 'course',
      titre: 'Sortie fictive',
      distance: '2.5',
      duree: '12:30',
    }),
    'run.save.storageUnavailable',
    'titre',
  ],
  [
    'plan',
    enregistrerPlan,
    form({ discipline: 'route', objectif: '10km', niveau: 'intermediaire', semaines: '8', dureeDepartMin: '60' }),
    'forms.storageUnavailable',
    'objectif',
  ],
  [
    'profil',
    sauverProfil,
    form({ prenom: 'Fictif', pseudo: 'test-fictif', biographie: 'Texte fictif' }),
    'forms.storageUnavailable',
    'prenom',
  ],
  [
    'bilan',
    enregistrerBilan,
    form({ fatigue: '3', qualite: '4', sommeil: '7:30', note: 'Note fictive' }),
    'forms.storageUnavailable',
    'note',
  ],
] as const;

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
afterAll(async () => {
  vi.useRealTimers();
  await stockage.fermer();
  await couper();
  vi.unstubAllEnvs();
});
async function couper() {
  for (const s of sockets) s.destroy();
  if (serveur.listening) await new Promise<void>((r) => serveur.close(() => r()));
}
async function ouvrir(mode: typeof etat.mode) {
  etat.mode = mode;
  if (!serveur.listening) {
    await new Promise<void>((resolve, reject) => {
      serveur.once('error', reject);
      serveur.listen(port, '127.0.0.1', resolve);
    });
  }
}

async function verifierSaisie(langue: 'fr' | 'en', socketsAttendus: number) {
  etat.langue = langue;
  const avant = etat.acceptes;
  const retours = await Promise.allSettled(cas.map(([, action, data]) => action({}, data)));
  // Chaque action a une unique tentative de connexion, aucun SQL n'a été exécuté par le serveur de test.
  expect(etat.acceptes - avant).toBe(socketsAttendus);
  for (const [i, retour] of retours.entries()) {
    const [nom, , donnees, cle, champ] = cas[i]!;
    if (retour.status === 'rejected') {
      // Erreur volontairement non affichée : seulement sa catégorie, jamais les champs/DSN.
      throw new Error(
        `${nom}: ${retour.reason?.name ?? 'erreur'}, code ${retour.reason?.code ?? 'absent'}, EtatForm absent`,
      );
    }
    expect(retour.value).toMatchObject({
      message: getT(langue)(cle),
      valeurs: { [champ]: donnees.get(champ) },
    });
    expect(retour.value.valeurs).not.toHaveProperty('motDePasse');
    expect(retour.value.valeurs).not.toHaveProperty('jeton');
    expect(retour.value.reussi).not.toBe(true);
  }
  expect(revalidatePath).not.toHaveBeenCalled();
  expect(redirect).not.toHaveBeenCalled();
}

it.each(['fr', 'en'] as const)('%s : vraie fin TCP pendant BEGIN après acquisition', async (langue) => {
  await ouvrir('querydrop');
  const avant = etat.commandes;
  await verifierSaisie(langue, 4);
  expect(etat.commandes - avant).toBe(4);
});
it('une connexion empruntée cassée est écartée une seule fois et sa cause conservée', async () => {
  await ouvrir('querydrop');
  const pool = creerPoolPostgres(url);
  const empruntes: import('pg').PoolClient[] = [];
  pool.on('acquire', (c) => empruntes.push(c));
  const releases = vi.fn();
  pool.on('release', releases);
  try {
    const adapter = creerStockagePostgres(pool);
    const geste = vi.fn();
    const [retour] = await Promise.allSettled([adapter.transaction(geste)]);
    expect(retour?.status).toBe('rejected');
    if (retour?.status === 'rejected') {
      expect(stockageIndisponible(retour.reason)).toBe(true);
      expect(retour.reason.cause).toMatchObject({ message: 'Connection terminated unexpectedly' });
    }
    expect(geste).not.toHaveBeenCalled();
    expect(releases).toHaveBeenCalledTimes(1);
    expect(releases).toHaveBeenCalledWith(true, empruntes[0]);
    expect(pool.totalCount).toBe(0);
    // pg-pool ajoute son seul listener inactif lors de release ; notre écoute temporaire est retirée.
    expect(empruntes[0]?.listenerCount('error')).toBeLessThanOrEqual(1);
  } finally {
    await pool.end();
  }
});
it('une panne de transport après tentative du service reste une issue inconnue, sans rejeu', async () => {
  await ouvrir('querydrop');
  etat.langue = 'en';
  vi.spyOn(vue, 'usagerCourant').mockResolvedValue({
    id: 'athlete-fictif',
    pseudo: 'test-fictif',
    pseudoNormalise: 'test-fictif',
    courriel: 'test@example.test',
    estAdmin: false,
    politiqueAJour: true,
    adresseConfirmee: true,
  });
  const avant = etat.commandes;
  const retour = await enregistrerBilan({}, cas[3][2]);
  expect(retour).toMatchObject({
    message: getT('en')('recovery.storageOutcomeUnknown'),
    valeurs: { note: 'Note fictive' },
  });
  expect(retour.valeurs).not.toHaveProperty('jeton');
  expect(etat.commandes - avant).toBe(1);
  expect(revalidatePath).not.toHaveBeenCalled();
});
it('une erreur SQL native pendant BEGIN garde son code et n’est pas classée comme panne', async () => {
  await ouvrir('sqlerror');
  const pool = creerPoolPostgres(url);
  try {
    const adapter = creerStockagePostgres(pool);
    const geste = vi.fn();
    const [retour] = await Promise.allSettled([adapter.transaction(geste)]);
    expect(retour?.status).toBe('rejected');
    if (retour?.status === 'rejected') {
      expect(retour.reason).toMatchObject({ code: '42601' });
      expect(stockageIndisponible(retour.reason)).toBe(false);
    }
    expect(geste).not.toHaveBeenCalled();
  } finally {
    await pool.end();
  }
});

it('réponse COMMIT perdue après une mutation reçue : une seule transaction, cause et issue inconnue', async () => {
  await ouvrir('commitdrop');
  const pool = creerPoolPostgres(url);
  const adapter = creerStockagePostgres(pool);
  const mutations = etat.mutations;
  const commits = etat.commits;
  const rollbacks = etat.rollbacks;
  const geste = vi.fn(async (d: import('@/lib/serveur/depots/types').Depots) => {
    await d.usagers.modifierProfil('fictif', {
      pseudo: 'fictif',
      pseudoNormalise: 'fictif',
      biographie: '',
      profilPublic: false,
    });
    return 'résultat non confirmé';
  });
  try {
    const [retour] = await Promise.allSettled([adapter.transaction(geste)]);
    expect(retour?.status).toBe('rejected');
    if (retour?.status === 'rejected') {
      expect(stockageIndisponible(retour.reason)).toBe(true);
      expect(retour.reason.cause).toMatchObject({ message: 'Connection terminated unexpectedly' });
    }
    expect(geste).toHaveBeenCalledTimes(1);
    expect(etat.mutations - mutations).toBe(1);
    expect(etat.commits - commits).toBe(1);
    expect(etat.rollbacks - rollbacks).toBe(0);
    expect(pool.totalCount).toBe(0);
  } finally {
    await pool.end();
  }
});
it('libellé identique dans un geste métier : erreur intacte, rollback sain et listener retiré', async () => {
  await ouvrir('healthy');
  const pool = creerPoolPostgres(url);
  const empruntes: import('pg').PoolClient[] = [];
  pool.on('acquire', (c) => empruntes.push(c));
  const erreur = new Error('Connection terminated unexpectedly');
  const rollbacks = etat.rollbacks;
  try {
    await expect(
      creerStockagePostgres(pool).transaction(async () => {
        throw erreur;
      }),
    ).rejects.toBe(erreur);
    expect(stockageIndisponible(erreur)).toBe(false);
    expect(etat.rollbacks - rollbacks).toBe(1);
    expect(pool.idleCount).toBe(1);
    expect(empruntes[0]?.listenerCount('error')).toBe(1);
    await expect(creerStockagePostgres(pool).transaction(async () => 42)).resolves.toBe(42);
    expect(empruntes[1]).toBe(empruntes[0]);
    expect(empruntes[0]?.listenerCount('error')).toBe(1);
  } finally {
    await pool.end();
  }
});
it('rupture pendant rollback : erreur originale intacte, connexion détruite sans rejeu', async () => {
  await ouvrir('rollbackdrop');
  const pool = creerPoolPostgres(url);
  const erreur = new Error('erreur métier fictive');
  const geste = vi.fn(async () => {
    throw erreur;
  });
  const rollbacks = etat.rollbacks;
  try {
    await expect(creerStockagePostgres(pool).transaction(geste)).rejects.toBe(erreur);
    expect(geste).toHaveBeenCalledTimes(1);
    expect(etat.rollbacks - rollbacks).toBe(1);
    expect(pool.totalCount).toBe(0);
  } finally {
    await pool.end();
  }
});
it('perte entre deux requêtes : la callback termine avant release, pas de COMMIT ni de rejeu', async () => {
  await ouvrir('healthy');
  const pool = creerPoolPostgres(url);
  let client: import('pg').PoolClient | undefined;
  pool.on('acquire', (c) => {
    client = c;
  });
  const releases = vi.fn();
  pool.on('release', releases);
  const avantCommits = etat.commits;
  const avantMutations = etat.mutations;
  const avantRollbacks = etat.rollbacks;
  const geste = vi.fn(async (d: import('@/lib/serveur/depots/types').Depots) => {
    await d.usagers.modifierProfil('fictif', {
      pseudo: 'fictif',
      pseudoNormalise: 'fictif',
      biographie: '',
      profilPublic: false,
    });
    const perdu = new Promise<void>((resolve) => client!.once('error', () => resolve()));
    // Toutes les autres connexions de ce banc sont fermées à ce stade ; celle-ci est exclusivement fictive.
    expect(sockets.size).toBe(1);
    for (const s of sockets) s.end();
    await perdu;
    expect(releases).not.toHaveBeenCalled();
    return 42;
  });
  try {
    const [retour] = await Promise.allSettled([creerStockagePostgres(pool).transaction(geste)]);
    expect(retour?.status).toBe('rejected');
    if (retour?.status === 'rejected') expect(stockageIndisponible(retour.reason)).toBe(true);
    expect(geste).toHaveBeenCalledTimes(1);
    expect(releases).toHaveBeenCalledTimes(1);
    expect(etat.mutations - avantMutations).toBe(1);
    expect(etat.commits - avantCommits).toBe(0);
    expect(etat.rollbacks - avantRollbacks).toBe(0);
    expect(pool.totalCount).toBe(0);
  } finally {
    await pool.end();
  }
});
it('formulaire bilan : mutation envoyée et COMMIT reçu sans réponse, saisies et résultat inconnu', async () => {
  await ouvrir('commitdrop');
  etat.langue = 'en';
  vi.spyOn(vue, 'usagerCourant').mockResolvedValue({
    id: 'athlete-fictif',
    pseudo: 'test-fictif',
    pseudoNormalise: 'test-fictif',
    courriel: 'test@example.test',
    estAdmin: false,
    politiqueAJour: true,
    adresseConfirmee: true,
  });
  // Le service est substitué par une transaction synthétique : l'action réelle traite la perte de réponse.
  // La mutation de profil est une commande test inoffensive, pas une persistance de bilan ou une preuve de commit réel.
  const service = await import('@/lib/serveur/recuperation');
  const pool = creerPoolPostgres(url);
  const adapter = creerStockagePostgres(pool);
  const gestes = vi.fn(async () => {
    await adapter.transaction(async (d) => {
      await d.usagers.modifierProfil('athlete-fictif', {
        pseudo: 'fictif',
        pseudoNormalise: 'fictif',
        biographie: '',
        profilPublic: false,
      });
    });
  });
  vi.spyOn(service, 'enregistrerBilanDuJour').mockImplementation(gestes);
  const mutations = etat.mutations;
  const commits = etat.commits;
  try {
    const retour = await enregistrerBilan({}, cas[3][2]);
    expect(retour).toMatchObject({
      message: getT('en')('recovery.storageOutcomeUnknown'),
      valeurs: { fatigue: '3', qualite: '4', sommeil: '7:30', note: 'Note fictive' },
    });
    expect(retour.valeurs).not.toHaveProperty('jeton');
    expect(retour.valeurs).not.toHaveProperty('motDePasse');
    expect(gestes).toHaveBeenCalledTimes(1);
    expect(etat.mutations - mutations).toBe(1);
    expect(etat.commits - commits).toBe(1);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(pool.totalCount).toBe(0);
  } finally {
    await pool.end();
  }
});

it('le banc 300 mesure les acquisitions par callback et promesse, sans perdre les transactions', async () => {
  await ouvrir('healthy');
  const { mesurerPool } = await import('../postgres/qa-pg-pool-300-mesures');
  const pool = creerPoolPostgres(url);
  // Observateur de métriques fictif ; le client mesuré utilise le vrai pilote et le protocole local.
  const observateur = { query: async () => ({ rows: [{ actives: 0, verrous: 0 }] }) } as unknown as import('pg').Pool;
  const original = pool.connect;
  try {
    const mesures = await mesurerPool(pool, observateur, 'test-fictif', async () => {
      await creerStockagePostgres(pool).transaction(async () => 42);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('COMMIT');
      } finally {
        client.release();
      }
    });
    expect(mesures.acquisitionMs?.nombre).toBe(2);
    expect(mesures.acquisitionRefuseeMs).toBeNull();
    expect(mesures.transactionMs?.nombre).toBe(2);
    expect(pool.connect).toBe(original);
    expect(pool.idleCount).toBe(1);
  } finally {
    await pool.end();
  }
});

it('le banc 300 mesure aussi les deux formes de refus d’acquisition', async () => {
  await couper();
  const { mesurerPool } = await import('../postgres/qa-pg-pool-300-mesures');
  const pool = creerPoolPostgres(url);
  const observateur = { query: async () => ({ rows: [{ actives: 0, verrous: 0 }] }) } as unknown as import('pg').Pool;
  try {
    const mesures = await mesurerPool(pool, observateur, 'test-fictif', async () => {
      await expect(creerStockagePostgres(pool).lire(async () => 42)).rejects.toMatchObject({ code: 'ECONNREFUSED' });
      await expect(pool.connect()).rejects.toMatchObject({ code: 'ECONNREFUSED' });
    });
    expect(mesures.acquisitionRefuseeMs?.nombre).toBe(2);
    expect(mesures.acquisitionMs).toBeNull();
  } finally {
    await pool.end();
  }
});

it.each(['40001', '40P01'] as const)('%s : le rejeu SQL existant exige toujours un rollback sain', async (code) => {
  const pool = creerPoolPostgres(url);
  const adapter = creerStockagePostgres(pool);
  const geste = vi.fn(async (d: import('@/lib/serveur/depots/types').Depots) => {
    await d.usagers.modifierProfil('fictif', {
      pseudo: 'fictif',
      pseudoNormalise: 'fictif',
      biographie: '',
      profilPublic: false,
    });
    return 42;
  });
  try {
    await ouvrir('healthy');
    etat.codeMutation = code;
    const avant = etat.rollbacks;
    await expect(adapter.transaction(geste)).resolves.toBe(42);
    expect(geste).toHaveBeenCalledTimes(2);
    expect(etat.rollbacks - avant).toBe(1);

    await ouvrir('rollbackdrop');
    etat.codeMutation = code;
    geste.mockClear();
    const commits = etat.commits;
    await expect(adapter.transaction(geste)).rejects.toMatchObject({ code });
    expect(geste).toHaveBeenCalledTimes(1);
    expect(etat.commits - commits).toBe(0);
    expect(pool.totalCount).toBe(0);
  } finally {
    etat.codeMutation = null;
    await pool.end();
  }
});
