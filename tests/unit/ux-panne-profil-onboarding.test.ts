import { randomBytes } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { ENTETE_LANGUE, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { stockageDeInstance } from '@/lib/serveur/depots';
import { magasin } from '@/lib/serveur/magasin';
import { profilDe } from '@/lib/serveur/comptes';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { empreinteJeton, NOM_COOKIE } from '@/lib/serveur/sessions';
import { ErreurQuarantaineFichier } from '@/lib/serveur/stockage';
import { insererUsagers, usagerDeTest } from '../partages/stockages';

const { dossier } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dossier = mkdtempSync(join(tmpdir(), 'runax-panne-profil-'));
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
// Seuls la requête et la redirection HTTP sont simulés : les sessions et les services de profil sont réels.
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

const { sauverProfil } = await import('@/lib/actions/compte');
const { enregistrerProfilCoureur } = await import('@/lib/actions/onboarding');
const { usagerCourant } = await import('@/lib/serveur/vue');
const stockage = stockageDeInstance();
const erreurCode = (code: string) => Object.assign(new Error('Détail technique fictif non affichable'), { code });

async function ouvrirMembre(langue: Locale): Promise<string> {
  const id = 'panne-pr-' + langue + '-' + randomBytes(3).toString('hex');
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

function formulaire(valeurs: Record<string, string>): FormData {
  const form = new FormData();
  for (const [nom, valeur] of Object.entries(valeurs)) form.set(nom, valeur);
  // Les champs non autorisés ne doivent jamais être renvoyés, ni lus comme cible.
  form.set('motDePasse', 'secret-fictif-a-ne-pas-renvoyer');
  form.set('jeton', 'jeton-fictif-a-ne-pas-renvoyer');
  return form;
}

function saisieProfil(langue: Locale) {
  const valeurs = {
    prenom: 'Athlète fictif',
    pseudo: 'test-pr-' + randomBytes(4).toString('hex'),
    biographie: 'Biographie synthétique',
    profilPublic: langue === 'fr' ? 'on' : '',
  };
  return { form: formulaire(valeurs), valeurs };
}

function saisieCoureur() {
  const valeurs = {
    discipline: 'route',
    objectif: 'Objectif fictif',
    niveau: 'regulier',
    volumeHebdoMin: '0',
    disponibilites: 'Mardi, jeudi',
    historique: 'Historique entièrement fictif',
  };
  return { form: formulaire(valeurs), valeurs };
}

type Action = (etat: object, data: FormData) => Promise<unknown>;

async function enPanne(action: Action, form: FormData) {
  const fichier = magasin.chemin;
  expect(fichier.startsWith(dossier + '/')).toBe(true);
  const avant = await readFile(fichier);
  try {
    await writeFile(fichier, '{:');
    const [resultat] = await Promise.allSettled([action({}, form)]);
    expect(await readFile(fichier, 'utf8')).toBe('{:');
    return resultat!;
  } finally {
    await writeFile(fichier, avant);
    expect(await readFile(fichier)).toEqual(avant);
  }
}

function verifierPanneAvant(resultat: PromiseSettledResult<unknown>, valeurs: Record<string, string>, langue: Locale) {
  if (resultat.status === 'rejected') expect(String(resultat.reason)).toContain('est illisible');
  expect(resultat).toEqual({
    status: 'fulfilled',
    value: { message: getT(langue)('forms.storageUnavailable'), valeurs },
  });
  if (resultat.status === 'fulfilled') {
    const message = (resultat.value as { message: string }).message;
    expect(message).toContain(langue === 'fr' ? 'Aucun enregistrement' : 'No attempt');
    expect(message).not.toContain(magasin.chemin);
  }
}

afterEach(() => {
  requete.jeton = '';
  vi.restoreAllMocks();
});

describe('Panne JSON réelle pendant une saisie de profil', () => {
  it.each(['fr', 'en'] as const)('%s : profil, aucun changement puis enregistrement unique', async (langue) => {
    const id = await ouvrirMembre(langue);
    const { form, valeurs } = saisieProfil(langue);
    const avant = await profilDe(id);
    const resultat = await enPanne(sauverProfil, form);
    expect(await profilDe(id)).toEqual(avant);
    const transaction = vi.spyOn(stockage, 'transaction');
    expect(await sauverProfil({}, form)).toMatchObject({ reussi: true });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(await profilDe(id)).toMatchObject({
      prenom: valeurs.prenom,
      pseudo: valeurs.pseudo,
      biographie: valeurs.biographie,
      profilPublic: langue === 'fr',
    });
    verifierPanneAvant(resultat, valeurs, langue);
  });

  it.each(['fr', 'en'] as const)('%s : profil coureur, aucun changement puis enregistrement unique', async (langue) => {
    const id = await ouvrirMembre(langue);
    const { form, valeurs } = saisieCoureur();
    const resultat = await enPanne(enregistrerProfilCoureur, form);
    expect(await profilCoureurDe(id)).toBeNull();
    const transaction = vi.spyOn(stockage, 'transaction');
    expect(await enregistrerProfilCoureur({}, form)).toMatchObject({ reussi: true });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(await profilCoureurDe(id)).toMatchObject({ ...valeurs, volumeHebdoMin: 0 });
    verifierPanneAvant(resultat, valeurs, langue);
  });
});

describe('Réponse perdue, erreurs non reconnues et isolation des comptes', () => {
  async function perdreReponse(action: Action, form: FormData, valeurs: Record<string, string>, langue: Locale) {
    const transaction = stockage.transaction.bind(stockage);
    const espion = vi.spyOn(stockage, 'transaction').mockImplementationOnce(async (geste) => {
      await transaction(geste);
      throw erreurCode('ECONNRESET');
    });
    try {
      const resultat = await action({}, form);
      expect(resultat).toEqual({
        message: getT(langue)('forms.profileStorageOutcomeUnknown'),
        valeurs,
      });
      const message = (resultat as { message: string }).message;
      expect(message).toContain(langue === 'fr' ? 'vérifiez votre profil' : 'check your profile');
      expect(message).not.toContain('Détail technique');
      expect(espion).toHaveBeenCalledTimes(1);
    } finally {
      espion.mockRestore();
    }
  }

  it.each(['fr', 'en'] as const)(
    '%s : profil enregistré malgré réponse perdue, pas de réessai automatique',
    async (langue) => {
      const id = await ouvrirMembre(langue);
      const { form, valeurs } = saisieProfil(langue);
      await perdreReponse(sauverProfil, form, valeurs, langue);
      expect(await profilDe(id)).toMatchObject({ pseudo: valeurs.pseudo, profilPublic: langue === 'fr' });
    },
  );

  it.each(['fr', 'en'] as const)(
    '%s : profil coureur enregistré malgré réponse perdue, pas de réessai',
    async (langue) => {
      const id = await ouvrirMembre(langue);
      const { form, valeurs } = saisieCoureur();
      await perdreReponse(enregistrerProfilCoureur, form, valeurs, langue);
      expect(await profilCoureurDe(id)).toMatchObject({ ...valeurs, volumeHebdoMin: 0 });
    },
  );

  it.each(['fr', 'en'] as const)('%s : connexion indisponible simulée avant écriture', async (langue) => {
    const id = await ouvrirMembre(langue);
    const avant = await profilDe(id);
    const profil = saisieProfil(langue);
    const coureur = saisieCoureur();
    vi.spyOn(stockage, 'lire')
      .mockRejectedValueOnce(erreurCode('ECONNREFUSED'))
      .mockRejectedValueOnce(erreurCode('57P03'));
    const transaction = vi.spyOn(stockage, 'transaction');
    expect(await sauverProfil({}, profil.form)).toEqual({
      message: getT(langue)('forms.storageUnavailable'),
      valeurs: profil.valeurs,
    });
    expect(await enregistrerProfilCoureur({}, coureur.form)).toEqual({
      message: getT(langue)('forms.storageUnavailable'),
      valeurs: coureur.valeurs,
    });
    expect(transaction).not.toHaveBeenCalled();
    expect(await profilDe(id)).toEqual(avant);
    expect(await profilCoureurDe(id)).toBeNull();
  });

  it.each([
    erreurCode('28P01'),
    erreurCode('42703'),
    new TypeError('Erreur de programmation fictive'),
    new ErreurQuarantaineFichier('Copie fictive en quarantaine'),
  ])('hors panne reconnue : lecture et écriture propagent %s', async (erreur) => {
    const id = await ouvrirMembre('fr');
    const avant = await profilDe(id);
    vi.spyOn(stockage, 'lire').mockRejectedValueOnce(erreur).mockRejectedValueOnce(erreur);
    await expect(sauverProfil({}, saisieProfil('fr').form)).rejects.toBe(erreur);
    await expect(enregistrerProfilCoureur({}, saisieCoureur().form)).rejects.toBe(erreur);
    vi.spyOn(stockage, 'transaction').mockRejectedValueOnce(erreur).mockRejectedValueOnce(erreur);
    await expect(sauverProfil({}, saisieProfil('fr').form)).rejects.toBe(erreur);
    await expect(enregistrerProfilCoureur({}, saisieCoureur().form)).rejects.toBe(erreur);
    expect(await profilDe(id)).toEqual(avant);
    expect(await profilCoureurDe(id)).toBeNull();
  });

  it.each(['fr', 'en'] as const)('%s : absence de session ne retourne aucune donnée ni écriture', async (langue) => {
    requete.jeton = '';
    requete.langue = langue;
    const lire = vi.spyOn(stockage, 'lire');
    const transaction = vi.spyOn(stockage, 'transaction');
    expect(await sauverProfil({}, saisieProfil(langue).form)).toEqual({
      message: getT(langue)('account.errors.signInToEditProfile'),
    });
    expect(await enregistrerProfilCoureur({}, saisieCoureur().form)).toEqual({
      message: getT(langue)('runnerProfile.signIn'),
    });
    expect(lire).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it.each(['fr', 'en'] as const)(
    '%s : cible injectée ignorée, compte tiers intact et pseudo pris refusé',
    async (langue) => {
      const tiers = await ouvrirMembre(langue);
      const avant = await profilDe(tiers);
      expect(avant).not.toBeNull();
      const id = await ouvrirMembre(langue);
      const profil = saisieProfil(langue);
      profil.form.set('usagerId', tiers);
      profil.form.set('pseudo', avant!.pseudo);
      expect(await sauverProfil({}, profil.form)).toMatchObject({
        erreurs: { pseudo: getT(langue)('account.errors.usernameTaken') },
        message: getT(langue)('account.errors.usernameTaken'),
      });
      profil.form.set('pseudo', profil.valeurs.pseudo);
      expect(await sauverProfil({}, profil.form)).toMatchObject({ reussi: true });
      const coureur = saisieCoureur();
      coureur.form.set('usagerId', tiers);
      expect(await enregistrerProfilCoureur({}, coureur.form)).toMatchObject({ reussi: true });
      expect(await profilDe(tiers)).toEqual(avant);
      expect(await profilCoureurDe(tiers)).toBeNull();
      expect(await profilDe(id)).toMatchObject({ pseudo: profil.valeurs.pseudo });
      expect(await profilCoureurDe(id)).toMatchObject({ objectif: coureur.valeurs.objectif });
    },
  );

  it('l’accord de confidentialité obsolète ne permet aucune écriture', async () => {
    const id = await ouvrirMembre('fr');
    await stockage.transaction((d) => d.usagers.accepterPolitique(id, '2000-01-01', '2000-01-01T00:00:00.000Z'));
    const avant = await profilDe(id);
    const transaction = vi.spyOn(stockage, 'transaction');
    expect(await sauverProfil({}, saisieProfil('fr').form)).toEqual({
      message: getT('fr')('account.errors.signInToEditProfile'),
    });
    expect(await enregistrerProfilCoureur({}, saisieCoureur().form)).toEqual({
      message: getT('fr')('runnerProfile.signIn'),
    });
    expect(transaction).not.toHaveBeenCalled();
    expect(await profilDe(id)).toEqual(avant);
    expect(await profilCoureurDe(id)).toBeNull();
  });
});
