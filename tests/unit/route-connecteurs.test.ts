/**
 * Adresse de réception des connecteurs, appelée comme un fournisseur l'appellerait. Fermée, elle n'existe pas ; ouverte,
 * elle n'écoute que des messages signés, courts et lisibles. Le stockage est simulé : ce qu'un message change est éprouvé
 * dans tests/partages/connecteurs-serveur.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EvenementRecu } from '@/lib/domain/connecteurs';
import { signer } from '@/lib/serveur/signature';

const etat = vi.hoisted(() => ({ recus: [] as unknown[], panne: false }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/serveur/receptions', () => ({
  recevoirEvenement: async (fournisseur: string, evenement: EvenementRecu) => {
    if (etat.panne) throw Object.assign(new Error('Ligne de Ana refusée.'), { code: '57P01' });
    etat.recus.push([fournisseur, evenement.id, evenement.geste]);
    return 'nouveau';
  },
}));

const { POST } = await import('@/app/api/integrations/[fournisseur]/webhook/route');

const SECRET = 'secret-de-test-0123456789-0123456789';
const ANCIEN = 'ancien-secret-0123456789-0123456789';
const CORPS = JSON.stringify({
  id: 'evt-1',
  compte: 'essai-1',
  type: 'activite.supprimee',
  emisLe: '2026-12-10T12:30:00Z',
  activite: { id: 'a-1' },
});

function envoyer(corps: BodyInit, entete: string | null, fournisseur = 'essai'): Promise<Response> {
  const requete = new Request(`http://localhost/api/integrations/${fournisseur}/webhook`, {
    method: 'POST',
    body: corps,
    headers: entete === null ? {} : { 'x-connecteur-signature': entete },
    duplex: 'half',
  } as RequestInit);
  return POST(requete, { params: Promise.resolve({ fournisseur }) });
}
const signe = (corps = CORPS, secret = SECRET, instant = Date.now()) => signer(secret, corps, instant);

beforeEach(() => {
  etat.recus = [];
  etat.panne = false;
  vi.stubEnv('RUNAX_CONNECTEUR_ESSAI_SECRET', SECRET);
  vi.stubEnv('RUNAX_ENVIRONNEMENT', 'developpement');
  vi.stubEnv('NEXT_PUBLIC_INDEXABLE', 'false');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('réception d’un message de connecteur', () => {
  it('signé et lisible : gardé, et la réponse ne dit rien d’autre', async () => {
    const reponse = await envoyer(CORPS, signe());
    expect([reponse.status, await reponse.json()]).toEqual([200, { recu: true }]);
    expect(etat.recus).toEqual([['essai', 'evt-1', 'suppression']]);
  });

  it.each([
    ['sans secret', { RUNAX_CONNECTEUR_ESSAI_SECRET: '' }, 'essai'],
    ['en production', { RUNAX_ENVIRONNEMENT: 'production' }, 'essai'],
    ['sur un site ouvert à l’indexation', { NEXT_PUBLIC_INDEXABLE: 'true' }, 'essai'],
    ['pour un fournisseur qui n’est pas branché', {}, 'strava'],
    ['pour un nom hérité d’un objet', {}, 'constructor'],
  ])('%s, l’adresse n’existe pas, même avec une bonne signature', async (_cas, variables, fournisseur) => {
    for (const [nom, valeur] of Object.entries(variables)) vi.stubEnv(nom, valeur);
    expect((await envoyer(CORPS, signe(), fournisseur)).status).toBe(404);
    expect(etat.recus).toEqual([]);
  });

  it('refuse une signature absente, d’un autre secret, d’un autre corps, trop ancienne ou en avance', async () => {
    const dixMinutes = 10 * 60_000;
    const refusees = [
      null,
      '',
      signe(CORPS, ANCIEN),
      signe(CORPS.replace('evt-1', 'evt-2')),
      signe(CORPS, SECRET, Date.now() - dixMinutes),
      signe(CORPS, SECRET, Date.now() + dixMinutes),
    ];
    for (const entete of refusees) expect((await envoyer(CORPS, entete)).status, String(entete)).toBe(401);
    expect(etat.recus).toEqual([]);
  });

  it('pendant un changement de secret, le nouveau et l’ancien signent', async () => {
    vi.stubEnv('RUNAX_CONNECTEUR_ESSAI_SECRET', `${SECRET}, ${ANCIEN}`);
    expect((await envoyer(CORPS, signe(CORPS, SECRET))).status).toBe(200);
    expect((await envoyer(CORPS, signe(CORPS, ANCIEN))).status).toBe(200);
  });

  it('refuse un corps signé mais illisible', async () => {
    for (const corps of ['', '{', '[]', '{"id":"evt-1"}']) {
      expect((await envoyer(corps, signe(corps))).status, corps).toBe(400);
    }
    expect(etat.recus).toEqual([]);
  });

  it('refuse un corps trop long sans le lire en entier', async () => {
    let envoyes = 0;
    const sansFin = new ReadableStream<Uint8Array>({
      pull(flux) {
        envoyes += 1;
        if (envoyes > 1000) flux.close();
        else flux.enqueue(new Uint8Array(16 * 1024));
      },
    });
    expect((await envoyer(sansFin, signe())).status).toBe(413);
    expect(envoyes).toBeLessThan(10);
  });

  it('une panne demande un nouvel envoi, et le journal n’en dit que la nature', async () => {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    etat.panne = true;
    const reponse = await envoyer(CORPS, signe());
    expect([reponse.status, reponse.headers.get('retry-after')]).toEqual([503, '60']);
    expect(journal.mock.calls).toEqual([['[connecteurs] message non gardé (Error 57P01).']]);
  });
});
