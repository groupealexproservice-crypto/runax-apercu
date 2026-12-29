import { randomBytes } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { ENTETE_LANGUE, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { stockageDeInstance } from '@/lib/serveur/depots';
import { magasin } from '@/lib/serveur/magasin';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { bilansDe } from '@/lib/serveur/recuperation';
import { empreinteJeton, NOM_COOKIE } from '@/lib/serveur/sessions';
import { ErreurQuarantaineFichier } from '@/lib/serveur/stockage';
import { insererUsagers, usagerDeTest } from '../partages/stockages';

const { dossier } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dossier = mkdtempSync(join(tmpdir(), 'runax-panne-bilan-'));
  vi.stubEnv('RUNAX_DATA_DIR', dossier);
  vi.stubEnv('RUNAX_STOCKAGE', 'json');
  vi.stubEnv('RUNAX_LANGUES', 'fr,en');
  return { dossier };
});
afterAll(async () => {
  vi.unstubAllEnvs();
  // Nettoyage exclusif du dossier créé par cette suite.
  await rm(dossier, { recursive: true, force: true });
});

const requete = { jeton: '', langue: 'fr' as Locale };
// Seuls la requête et la redirection HTTP sont simulés : les sessions et les services de récupération sont réels.
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (nom: string) => (nom === NOM_COOKIE ? { name: nom, value: requete.jeton } : undefined),
  }),
  headers: async () => ({ get: (nom: string) => (nom === ENTETE_LANGUE ? requete.langue : null) }),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error('redirect:' + url);
  },
}));

const { enregistrerBilan } = await import('@/lib/actions/recuperation');
const { usagerCourant } = await import('@/lib/serveur/vue');
const stockage = stockageDeInstance();
const erreurCode = (code: string) => Object.assign(new Error('Détail technique fictif non affichable'), { code });

async function ouvrirMembre(langue: Locale): Promise<string> {
  const id = 'panne-br-' + langue + '-' + randomBytes(3).toString('hex');
  requete.langue = langue;
  requete.jeton = 'jeton-fictif-' + id;
  await insererUsagers(stockage, { ...usagerDeTest(id), politiqueVersion: POLITIQUE_VERSION });
  await stockage.transaction((d) =>
    d.sessions.inserer({
      empreinte: empreinteJeton(requete.jeton),
      usagerId: id,
      creeLe: new Date().toISOString(),
      expireLe: '2099-01-01T00:00:00.000Z',
    }),
  );
  expect(await usagerCourant()).toMatchObject({ id });
  return id;
}

const VALEURS = { fatigue: '3', qualite: '', sommeil: '7:30', note: 'Bilan fictif de test' };
const BILAN = { fatigue: 3, qualiteSommeil: null, sommeilMin: 450, note: VALEURS.note };

function formulaire(extra: Record<string, string> = {}): FormData {
  const form = new FormData();
  for (const [nom, valeur] of Object.entries({ ...VALEURS, ...extra })) form.set(nom, valeur);
  // Injections fictives hors de la liste lue : ni réexpédiées, ni interprétées.
  form.set('motDePasse', 'secret-fictif');
  form.set('jeton', 'jeton-fictif');
  form.set('accord', 'on');
  return form;
}

async function ouvrirAvecAccord(langue: Locale) {
  const id = await ouvrirMembre(langue);
  await accorderConsentement(id, 'recuperation', langue);
  return id;
}

/** Rend uniquement le fichier synthétique de cette suite illisible et le restaure à l'octet. */
async function fichierEnPanne<T>(geste: () => Promise<T>): Promise<T> {
  const fichier = magasin.chemin;
  expect(fichier.startsWith(dossier + '/')).toBe(true);
  const avant = await readFile(fichier);
  try {
    await writeFile(fichier, '{:');
    return await geste();
  } finally {
    expect(await readFile(fichier, 'utf8')).toBe('{:');
    await writeFile(fichier, avant);
    expect(await readFile(fichier)).toEqual(avant);
  }
}

function verifierPanne(resultat: PromiseSettledResult<unknown>, langue: Locale, tentative: boolean) {
  if (resultat.status === 'rejected') expect(String(resultat.reason)).toContain('est illisible');
  expect(resultat).toEqual({
    status: 'fulfilled',
    value: {
      message: getT(langue)(tentative ? 'recovery.storageOutcomeUnknown' : 'forms.storageUnavailable'),
      valeurs: VALEURS,
    },
  });
}

afterEach(() => {
  requete.jeton = '';
  vi.restoreAllMocks();
});

describe('Panne JSON réelle sur le bilan de récupération', () => {
  it.each(['fr', 'en'] as const)('%s : panne avant lecture de session, puis enregistrement unique', async (langue) => {
    const id = await ouvrirAvecAccord(langue);
    const transaction = vi.spyOn(stockage, 'transaction');
    const [resultat] = await fichierEnPanne(() => Promise.allSettled([enregistrerBilan({}, formulaire())]));
    expect(transaction).not.toHaveBeenCalled();
    expect(await bilansDe(id)).toEqual([]);
    expect(await enregistrerBilan({}, formulaire())).toMatchObject({ reussi: true });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(await bilansDe(id)).toEqual([expect.objectContaining(BILAN)]);
    verifierPanne(resultat!, langue, false);
  });

  it.each(['fr', 'en'] as const)(
    '%s : panne après session et pendant la tentative réelle de stockage',
    async (langue) => {
      const id = await ouvrirAvecAccord(langue);
      const transaction = stockage.transaction.bind(stockage);
      const espion = vi
        .spyOn(stockage, 'transaction')
        .mockImplementationOnce((geste) => fichierEnPanne(() => transaction(geste)));
      const [resultat] = await Promise.allSettled([enregistrerBilan({}, formulaire())]);
      expect(espion).toHaveBeenCalledTimes(1);
      expect(await bilansDe(id)).toEqual([]);
      expect(await enregistrerBilan({}, formulaire())).toMatchObject({ reussi: true });
      expect(espion).toHaveBeenCalledTimes(2);
      expect(await bilansDe(id)).toEqual([expect.objectContaining(BILAN)]);
      verifierPanne(resultat!, langue, true);
    },
  );
});

describe('Incertitude, confidentialité et consentement', () => {
  const contenuAccords = (id: string) => stockage.lire((d) => d.consentements.de(id));

  it.each(['fr', 'en'] as const)('%s : réponse perdue après commit réel, aucune autre écriture', async (langue) => {
    const id = await ouvrirAvecAccord(langue);
    const avant = await contenuAccords(id);
    const transaction = stockage.transaction.bind(stockage);
    const espion = vi.spyOn(stockage, 'transaction').mockImplementationOnce(async (geste) => {
      await transaction(geste);
      throw erreurCode('ECONNRESET');
    });
    const resultat = await enregistrerBilan({}, formulaire());
    expect(resultat).toEqual({ message: getT(langue)('recovery.storageOutcomeUnknown'), valeurs: VALEURS });
    expect(resultat.message).toContain(langue === 'fr' ? 'vérifiez votre bilan' : 'check your recovery check-in');
    expect(resultat.message).not.toContain('Détail technique');
    expect(espion).toHaveBeenCalledTimes(1);
    expect(await bilansDe(id)).toEqual([expect.objectContaining(BILAN)]);
    expect(await contenuAccords(id)).toEqual(avant);
  });

  it.each(['fr', 'en'] as const)(
    '%s : codes PG simulés avant/après tentative et aucune transaction réelle',
    async (langue) => {
      const id = await ouvrirAvecAccord(langue);
      const lire = vi.spyOn(stockage, 'lire').mockRejectedValueOnce(erreurCode('57P03'));
      const ecrire = vi.spyOn(stockage, 'transaction').mockRejectedValueOnce(erreurCode('ECONNREFUSED'));
      expect(await enregistrerBilan({}, formulaire())).toEqual({
        message: getT(langue)('forms.storageUnavailable'),
        valeurs: VALEURS,
      });
      expect(ecrire).not.toHaveBeenCalled();
      expect(await enregistrerBilan({}, formulaire())).toEqual({
        message: getT(langue)('recovery.storageOutcomeUnknown'),
        valeurs: VALEURS,
      });
      expect(ecrire).toHaveBeenCalledTimes(1);
      lire.mockRestore();
      ecrire.mockRestore();
      expect(await bilansDe(id)).toEqual([]);
    },
  );

  it.each([
    erreurCode('28P01'),
    erreurCode('42703'),
    new TypeError('Erreur imprévue fictive'),
    new ErreurQuarantaineFichier('Copie fictive en quarantaine'),
  ])('erreur non reconnue avant et pendant tentative : %s', async (erreur) => {
    const id = await ouvrirAvecAccord('fr');
    vi.spyOn(stockage, 'lire').mockRejectedValueOnce(erreur);
    await expect(enregistrerBilan({}, formulaire())).rejects.toBe(erreur);
    vi.spyOn(stockage, 'transaction').mockRejectedValueOnce(erreur);
    await expect(enregistrerBilan({}, formulaire())).rejects.toBe(erreur);
    expect(await bilansDe(id)).toEqual([]);
  });

  it.each(['fr', 'en'] as const)('%s : aucune session, aucune lecture ni écriture', async (langue) => {
    requete.langue = langue;
    requete.jeton = '';
    const lire = vi.spyOn(stockage, 'lire');
    const ecrire = vi.spyOn(stockage, 'transaction');
    expect(await enregistrerBilan({}, formulaire())).toEqual({
      message: getT(langue)('recovery.signIn'),
      valeurs: VALEURS,
    });
    expect(lire).not.toHaveBeenCalled();
    expect(ecrire).not.toHaveBeenCalled();
  });

  it.each(['fr', 'en'] as const)(
    '%s : un accord absent refuse le bilan, cible et accord injectés sans effet',
    async (langue) => {
      const tiers = await ouvrirAvecAccord(langue);
      const id = await ouvrirMembre(langue);
      const avantTiers = await contenuAccords(tiers);
      expect(await enregistrerBilan({}, formulaire({ usagerId: tiers, consentementId: avantTiers[0]!.id }))).toEqual({
        message: getT(langue)('recovery.consentRequired'),
        valeurs: VALEURS,
      });
      expect(await contenuAccords(id)).toEqual([]);
      expect(await contenuAccords(tiers)).toEqual(avantTiers);
      expect(await bilansDe(id)).toEqual([]);
      expect(await bilansDe(tiers)).toEqual([]);
    },
  );

  it.each(['fr', 'en'] as const)(
    '%s : après panne puis retrait exprès de test, réessai refusé et accord non recréé',
    async (langue) => {
      const id = await ouvrirAvecAccord(langue);
      const [resultat] = await fichierEnPanne(() => Promise.allSettled([enregistrerBilan({}, formulaire())]));
      verifierPanne(resultat!, langue, false);
      // Seul l'accord du compte fictif de cette suite est retiré. Aucune donnée réelle.
      expect(await retirerConsentement(id, 'recuperation')).toBe(true);
      const avant = await contenuAccords(id);
      expect(avant).toHaveLength(1);
      expect(avant[0]?.retireLe).not.toBeNull();
      expect(await enregistrerBilan({}, formulaire())).toEqual({
        message: getT(langue)('recovery.consentRequired'),
        valeurs: VALEURS,
      });
      expect(await contenuAccords(id)).toEqual(avant);
      expect(await bilansDe(id)).toEqual([]);
    },
  );

  it.each(['fr', 'en'] as const)(
    '%s : compte avec accord, cible tierce ignorée et aucun droit créé',
    async (langue) => {
      const tiers = await ouvrirAvecAccord(langue);
      const id = await ouvrirAvecAccord(langue);
      const avant = await contenuAccords(id);
      const avantTiers = await contenuAccords(tiers);
      expect(
        await enregistrerBilan({}, formulaire({ usagerId: tiers, consentementId: avantTiers[0]!.id })),
      ).toMatchObject({
        reussi: true,
      });
      expect(await bilansDe(tiers)).toEqual([]);
      expect(await contenuAccords(tiers)).toEqual(avantTiers);
      expect(await contenuAccords(id)).toEqual(avant);
      expect(await stockage.lire((d) => d.bilansRecuperation.deAthlete(id))).toEqual([
        expect.objectContaining({ consentementId: avant[0]!.id }),
      ]);
    },
  );

  it('absence de consentement à la politique en vigueur : aucune tentative et aucune réactivation', async () => {
    const id = await ouvrirAvecAccord('fr');
    await stockage.transaction((d) => d.usagers.accepterPolitique(id, '2000-01-01', '2000-01-01T00:00:00.000Z'));
    const avant = await contenuAccords(id);
    const transaction = vi.spyOn(stockage, 'transaction');
    expect(await enregistrerBilan({}, formulaire())).toEqual({
      message: getT('fr')('recovery.signIn'),
      valeurs: VALEURS,
    });
    expect(transaction).not.toHaveBeenCalled();
    expect(await bilansDe(id)).toEqual([]);
    expect(await contenuAccords(id)).toEqual(avant);
  });
});

it.each([false, true])('fichier réellement marqué en quarantaine, marquage pendant tentative = %s', async (pendant) => {
  const id = await ouvrirAvecAccord('fr');
  const accordAvant = await stockage.lire((d) => d.consentements.de(id));
  const fichier = magasin.chemin;
  expect(fichier.startsWith(dossier + '/')).toBe(true);
  async function marque<T>(geste: () => Promise<T>): Promise<T> {
    const avant = await readFile(fichier);
    const marque = JSON.stringify({ ...JSON.parse(avant.toString()), reprise: { sha256: 'a'.repeat(64) } });
    try {
      await writeFile(fichier, marque);
      return await geste();
    } finally {
      const garde = await readFile(fichier, 'utf8');
      await writeFile(fichier, avant);
      expect(garde).toBe(marque);
      expect(await readFile(fichier)).toEqual(avant);
    }
  }
  if (pendant) {
    const transaction = stockage.transaction.bind(stockage);
    const espion = vi
      .spyOn(stockage, 'transaction')
      .mockImplementationOnce((geste) => marque(() => transaction(geste)));
    await expect(enregistrerBilan({}, formulaire())).rejects.toBeInstanceOf(ErreurQuarantaineFichier);
    expect(espion).toHaveBeenCalledTimes(1);
  } else {
    const espion = vi.spyOn(stockage, 'transaction');
    await expect(marque(() => enregistrerBilan({}, formulaire()))).rejects.toBeInstanceOf(ErreurQuarantaineFichier);
    expect(espion).not.toHaveBeenCalled();
  }
  expect(await bilansDe(id)).toEqual([]);
  expect(await stockage.lire((d) => d.consentements.de(id))).toEqual(accordAvant);
});
