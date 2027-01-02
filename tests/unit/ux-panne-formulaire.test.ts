import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { dateDuJour } from '@/lib/domain/validation';
import { ENTETE_LANGUE, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { stockageDeInstance } from '@/lib/serveur/depots';
import { magasin } from '@/lib/serveur/magasin';
import { empreinteJeton, NOM_COOKIE } from '@/lib/serveur/sessions';
import { ErreurQuarantaineFichier } from '@/lib/serveur/stockage';
import { insererUsagers, usagerDeTest } from '../partages/stockages';

// La configuration des langues est lue à l’import : cette suite bilingue doit être indépendante de l’environnement CI.
vi.hoisted(() => {
  vi.stubEnv('RUNAX_LANGUES', 'fr,en');
});
vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const requete = { jeton: '', langue: 'fr' as Locale };
// Seuls le contexte de requête HTTP et la redirection Next sont simulés. Authentification, autorisation, stockage et
// écriture restent ceux de l'application, avec des comptes, sessions et sorties exclusivement fictifs.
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

const { enregistrerSortie } = await import('@/lib/actions/journal');
const { usagerCourant } = await import('@/lib/serveur/vue');
const stockage = stockageDeInstance();

async function ouvrirMembre(langue: Locale): Promise<string> {
  const id = 'panne-' + langue + '-' + randomBytes(3).toString('hex');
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

function saisie(sortieId?: string) {
  const valeurs = {
    date: dateDuJour(new Date()),
    type: 'facile',
    sport: 'course',
    terrain: '',
    titre: 'Sortie fictive à conserver',
    distance: '5.0',
    duree: '30:00',
    notes: 'Notes fictives à conserver',
    ressenti: '',
  };
  const form = new FormData();
  for (const [nom, valeur] of Object.entries(valeurs)) form.set(nom, valeur);
  if (sortieId) form.set('sortieId', sortieId);
  return { form, valeurs };
}

const erreurCode = (code: string) => Object.assign(new Error('Détail technique fictif non affichable'), { code });
afterEach(() => {
  requete.jeton = '';
  vi.restoreAllMocks();
});

describe('UX panne du stockage pendant l’envoi d’une sortie', () => {
  it.each(['fr', 'en'] as const)(
    '%s : stockage JSON illisible, saisie conservée puis un seul enregistrement',
    async (langue) => {
      const id = await ouvrirMembre(langue);
      const { form, valeurs } = saisie();
      const fichier = magasin.chemin;
      const original = await readFile(fichier);
      try {
        // Panne du vrai stockage isolé : la lecture de session échoue, avant toute écriture de la sortie.
        await writeFile(fichier, '{:');
        const resultat = await enregistrerSortie({}, form);
        expect(resultat).toMatchObject({ message: getT(langue)('run.save.storageUnavailable'), valeurs });
        expect(resultat.message).not.toContain(fichier);
        expect(await readFile(fichier, 'utf8')).toBe('{:');
      } finally {
        await writeFile(fichier, original);
        expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([]);
      }
      // Après remise exacte du fichier, les mêmes données non sensibles sont utilisables sans ressaisie.
      await expect(enregistrerSortie({}, form)).rejects.toThrow(/redirect:.*mon-espace\/sorties\//);
      expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toHaveLength(1);
    },
  );

  it.each(['fr', 'en'] as const)(
    '%s : refus d’établissement de connexion (code transport), aucune écriture',
    async (langue) => {
      const id = await ouvrirMembre(langue);
      const { form, valeurs } = saisie();
      // Cette épreuve simule le code du pilote PostgreSQL ; aucune base PostgreSQL n'est démarrée par ce test unitaire.
      vi.spyOn(stockage, 'lire').mockRejectedValueOnce(erreurCode('ECONNREFUSED'));
      const resultat = await enregistrerSortie({}, form);
      expect(resultat).toMatchObject({ message: getT(langue)('run.save.storageUnavailable'), valeurs });
      expect(resultat.message).not.toContain('Détail technique');
      expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([]);
    },
  );

  it('une réponse de transaction perdue après commit ne promet pas que la sortie n’existe pas', async () => {
    const id = await ouvrirMembre('fr');
    const { form, valeurs } = saisie();
    const transaction = stockage.transaction.bind(stockage);
    const espion = vi
      .spyOn(stockage, 'transaction')
      .mockImplementationOnce(transaction) // Limitation de tentatives : aucune sortie.
      .mockImplementationOnce(async (action) => {
        await transaction(action); // La sortie a pu être enregistrée, mais la réponse s'est perdue.
        throw erreurCode('ECONNRESET');
      });
    const resultat = await enregistrerSortie({}, form);
    expect(resultat).toMatchObject({ message: getT('fr')('run.save.storageOutcomeUnknown'), valeurs });
    expect(espion).toHaveBeenCalledTimes(2); // Aucun retry automatique de la création.
    expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toHaveLength(1);
  });

  it.each([
    erreurCode('28P01'), // Authentification du pilote.
    erreurCode('42703'), // Requête SQL / schéma invalide.
    new TypeError('Défaut de programmation fictif'),
    new ErreurQuarantaineFichier('Quarantaine fictive'),
  ])('ne masque pas une erreur hors indisponibilité : %s', async (erreur) => {
    const id = await ouvrirMembre('fr');
    const { form } = saisie();
    vi.spyOn(stockage, 'lire').mockRejectedValueOnce(erreur);
    await expect(enregistrerSortie({}, form)).rejects.toBe(erreur);
    expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([]);
  });

  it('sans session, refuse la saisie sans même ouvrir le stockage', async () => {
    requete.jeton = '';
    requete.langue = 'fr';
    const { form } = saisie();
    const lire = vi.spyOn(stockage, 'lire');
    const transaction = vi.spyOn(stockage, 'transaction');
    expect(await enregistrerSortie({}, form)).toEqual({ message: getT('fr')('run.save.signIn') });
    expect(lire).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it('garde la règle de propriété : une sortie appartenant à un autre compte reste introuvable', async () => {
    const proprietaire = await ouvrirMembre('fr');
    await expect(enregistrerSortie({}, saisie().form)).rejects.toThrow(/redirect:/);
    const avant = await stockage.lire((d) => d.sorties.deAuteur(proprietaire));
    expect(avant).toHaveLength(1);
    const autre = await ouvrirMembre('en');
    const { form, valeurs } = saisie(avant[0]!.id);
    form.set('titre', 'Modification interdite');
    const resultat = await enregistrerSortie({}, form);
    expect(resultat).toMatchObject({
      message: getT('en')('run.save.notFound'),
      valeurs: { ...valeurs, titre: 'Modification interdite' },
    });
    expect(await stockage.lire((d) => d.sorties.deAuteur(proprietaire))).toEqual(avant);
    expect(await stockage.lire((d) => d.sorties.deAuteur(autre))).toEqual([]);
  });
});
