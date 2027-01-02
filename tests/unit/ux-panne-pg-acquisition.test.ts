/** Vrai pilote PostgreSQL verrouillé, transport TCP fictif loopback. Aucune base, aucune requête SQL ni secret réel.
 * Les actions, la résolution de session et l'adaptateur restent réels ; seul le contexte HTTP Next est simulé.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, expect, it, vi } from 'vitest';
import pg from 'pg';
import { getT } from '@/lib/i18n/messages';
import { ENTETE_LANGUE } from '@/lib/i18n/locales';
import { NOM_COOKIE } from '@/lib/serveur/sessions';
import { stockageIndisponible } from '@/lib/actions/panne-stockage';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerMagasin, ErreurQuarantaineFichier } from '@/lib/serveur/stockage';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { accorderConsentement } from '@/lib/serveur/consentements';
import { insererUsagers, usagerDeTest } from '../partages/stockages';

const { serveur, sockets, etat, port } = await vi.hoisted(async () => {
  const { createServer } = await import('node:net');
  const sockets = new Set<import('node:net').Socket>();
  const etat = {
    mode: 'drop' as 'drop' | 'stall' | 'auth' | 'handshake',
    langue: 'fr' as 'fr' | 'en',
    acceptes: 0,
  };
  const serveur = createServer((socket) => {
    sockets.add(socket);
    etat.acceptes++;
    socket.on('error', () => {});
    socket.on('close', () => sockets.delete(socket));
    if (etat.mode === 'stall') {
      // Consomme seulement le démarrage ; aucune réponse PostgreSQL, donc véritable délai d'acquisition du pilote.
      socket.on('data', () => {});
    } else {
      socket.once('data', () => {
        if (etat.mode === 'drop') {
          // Fin TCP après réception du startup : pas d'erreur inventée ni RST dû aux données non lues.
          socket.end();
        } else if (etat.mode === 'auth') {
          // Véritable décodage d'une réponse SQLSTATE par le pilote, message et statut entièrement fictifs.
          const champs = Buffer.from('SFATAL\0C28P01\0MAuthentification fictive refusee\0\0');
          const longueur = Buffer.alloc(4);
          longueur.writeInt32BE(champs.length + 4);
          socket.end(Buffer.concat([Buffer.from('E'), longueur, champs]));
        } else {
          // Accusé de démarrage synthétique pour retenir les dix admissions : aucune requête SQL n'est traitée.
          socket.write(Buffer.from([82, 0, 0, 0, 8, 0, 0, 0, 0, 90, 0, 0, 0, 5, 73]));
        }
      });
    }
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

it('contrôle positif : port fermé, codes natifs et saisies conservés', async () => {
  expect(stockage.type).toBe('postgres');
  await couper();
  await verifierSaisie('fr', 0);
});
it.each(['fr', 'en'] as const)('%s : vraie fin TCP pendant acquisition, EtatForm conservé', async (langue) => {
  await ouvrir('drop');
  await verifierSaisie(langue, 4);
});
it.each(['fr', 'en'] as const)(
  '%s : vrai délai pilote à acquisition, EtatForm conservé',
  async (langue) => {
    await ouvrir('stall');
    await verifierSaisie(langue, 4);
  },
  12000,
);

it('une authentification refusée par le pilote ne devient pas une indisponibilité de formulaire', async () => {
  await ouvrir('auth');
  const [retour] = await Promise.allSettled([enregistrerSortie({}, cas[0][2])]);
  expect(retour?.status).toBe('rejected');
  if (retour?.status === 'rejected') {
    expect(retour.reason).toBeInstanceOf(pg.DatabaseError);
    expect(retour.reason).toMatchObject({ code: '28P01' });
    expect(stockageIndisponible(retour.reason)).toBe(false);
  }
});

it('pool réel saturé : classe le délai d’admission sans appeler le geste ni rejouer', async () => {
  await ouvrir('handshake');
  const pool = creerPoolPostgres(url);
  const retenus: pg.PoolClient[] = [];
  try {
    for (let i = 0; i < 10; i++) retenus.push(await pool.connect());
    expect(pool.totalCount).toBe(10);
    expect(pool.idleCount).toBe(0);
    const adapter = creerStockagePostgres(pool);
    const geste = vi.fn();
    const [issue] = await Promise.allSettled([adapter.transaction(geste)]);
    expect(issue?.status).toBe('rejected');
    if (issue?.status === 'rejected') {
      expect(stockageIndisponible(issue.reason)).toBe(true);
      expect(issue.reason.message).toBe('timeout exceeded when trying to connect');
      expect(issue.reason.cause).toMatchObject({ message: 'timeout exceeded when trying to connect' });
      expect(issue.reason.cause).not.toHaveProperty('code');
    }
    expect(geste).not.toHaveBeenCalled();
    expect(pool.totalCount).toBe(10);
  } finally {
    for (const c of retenus) c.release();
    await pool.end();
  }
}, 12000);

it('un geste marqué comme tenté ne devient pas « aucune tentative » après perte d’acquisition', async () => {
  await ouvrir('drop');
  etat.langue = 'en';
  // La session est simulée dans ce seul cas : véritable tentative de connexion du service de récupération.
  vi.spyOn(vue, 'usagerCourant').mockResolvedValue({
    id: 'athlete-fictif',
    pseudo: 'test-fictif',
    pseudoNormalise: 'test-fictif',
    courriel: 'test@example.test',
    estAdmin: false,
    politiqueAJour: true,
    adresseConfirmee: true,
  });
  const avant = etat.acceptes;
  const resultat = await enregistrerBilan({}, cas[3][2]);
  expect(resultat).toMatchObject({
    message: getT('en')('recovery.storageOutcomeUnknown'),
    valeurs: { note: 'Note fictive' },
  });
  expect(resultat.reussi).not.toBe(true);
  expect(etat.acceptes - avant).toBe(1);
  expect(revalidatePath).not.toHaveBeenCalled();
});

it('bilan réellement écrit sur JSON fictif puis erreur réelle d’acquisition : résultat incertain, jamais de rejeu', async () => {
  await ouvrir('drop');
  etat.langue = 'fr';
  const dossier = await mkdtemp(join(tmpdir(), 'runax-acquisition-apres-commit-'));
  const json = creerStockageJson(creerMagasin(dossier));
  const id = 'athlete-fictif-commit';
  try {
    await insererUsagers(json, usagerDeTest(id));
    await accorderConsentement(id, 'recuperation', 'fr', { stockage: json });
    // Modèle volontaire de réponse perdue après un véritable commit JSON synthétique ; la perte d'acquisition
    // provient du pilote PG réel. On ne simule pas un commit PostgreSQL ni une vraie session dans ce cas.
    vi.spyOn(vue, 'usagerCourant').mockResolvedValue({
      id,
      pseudo: 'test-fictif',
      pseudoNormalise: 'test-fictif',
      courriel: 'test@example.test',
      estAdmin: false,
      politiqueAJour: true,
      adresseConfirmee: true,
    });
    const transaction = vi.spyOn(stockage, 'transaction').mockImplementationOnce(async (geste) => {
      const resultat = await json.transaction(geste);
      await stockage.lire(async () => null); // véritable erreur du pilote après la mutation déjà validée.
      return resultat;
    });
    const avant = etat.acceptes;
    const resultat = await enregistrerBilan({}, cas[3][2]);
    expect(resultat).toEqual({
      message: getT('fr')('recovery.storageOutcomeUnknown'),
      valeurs: { fatigue: '3', qualite: '4', sommeil: '7:30', note: 'Note fictive' },
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(etat.acceptes - avant).toBe(1);
    expect(await json.lire((d) => d.bilansRecuperation.deAthlete(id))).toEqual([
      expect.objectContaining({ fatigue: 3, qualiteSommeil: 4, sommeilMin: 450, note: 'Note fictive' }),
    ]);
    expect(revalidatePath).not.toHaveBeenCalled();
  } finally {
    await json.fermer();
    await rm(dossier, { recursive: true, force: true });
  }
});

it('le même libellé hors du pilote, erreur métier/SQL/quarantaine, restent non classés', () => {
  const erreurs = [
    new Error('Connection terminated unexpectedly'),
    new Error('Connection terminated due to connection timeout'),
    new Error('timeout exceeded when trying to connect'),
    new ErreurMetier('Connection terminated unexpectedly'),
    Object.assign(new Error('Connection terminated unexpectedly'), { code: '42703' }),
    new ErreurQuarantaineFichier('Connection terminated unexpectedly'),
  ];
  for (const erreur of erreurs) expect(stockageIndisponible(erreur)).toBe(false);
});
