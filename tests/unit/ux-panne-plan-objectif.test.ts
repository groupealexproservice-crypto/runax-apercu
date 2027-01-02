import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import type { ParametresPlan } from '@/lib/domain/plan';
import { dateDuJour } from '@/lib/domain/validation';
import { ENTETE_LANGUE, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { textesObjectifs } from '@/lib/i18n/textes/objectifs';
import { stockageDeInstance } from '@/lib/serveur/depots';
import { magasin } from '@/lib/serveur/magasin';
import { ajouterObjectif, objectifDe, objectifsDe } from '@/lib/serveur/objectifs';
import { enregistrerPlanPour, planDe, plansDe } from '@/lib/serveur/plans-enregistres';
import { empreinteJeton, NOM_COOKIE } from '@/lib/serveur/sessions';
import { ErreurQuarantaineFichier } from '@/lib/serveur/stockage';
import { insererUsagers, usagerDeTest } from '../partages/stockages';

vi.hoisted(() => {
  vi.stubEnv('RUNAX_LANGUES', 'fr,en');
});
vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const requete = { jeton: '', langue: 'fr' as Locale };
// Seuls la requête et la redirection HTTP sont simulés : les sessions et les services de plan/objectif sont réels.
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

const { enregistrerPlan, modifierMonPlan, ajouterSeanceAuPlan } = await import('@/lib/actions/plans');
const { enregistrerMonObjectif, noterMonResultat } = await import('@/lib/actions/objectifs');
const { usagerCourant } = await import('@/lib/serveur/vue');
const stockage = stockageDeInstance();
const erreurCode = (code: string) => Object.assign(new Error('Détail technique fictif non affichable'), { code });

async function ouvrirMembre(langue: Locale): Promise<string> {
  const id = 'panne-po-' + langue + '-' + randomBytes(3).toString('hex');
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

const PARAMETRES: ParametresPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: 8,
  joursDisponibles: [0, 3],
  sortieLongueJour: 0,
  dureeDepartMin: 60,
};
const jour = () => dateDuJour(new Date());
const creePlan = (id: string) => enregistrerPlanPour(id, PARAMETRES);

function formulaire(champs: Record<string, string>, jours: readonly string[] = []): FormData {
  const form = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) form.set(nom, valeur);
  for (const j of jours) form.append('jours', j);
  return form;
}

function saisiePlan(planId?: string) {
  const champs = {
    discipline: 'route',
    objectif: '10km',
    niveau: 'intermediaire',
    semaines: '10',
    sortieLongueJour: '0',
    dureeDepartMin: '60',
  };
  return {
    form: formulaire({ ...champs, ...(planId ? { planId, validationAthlete: 'oui' } : {}) }, ['0', '3']),
    valeurs: { ...champs, jours: JSON.stringify(['0', '3']) },
  };
}

function saisieSeance(planId: string) {
  const valeurs = { localDay: jour(), count: '3', metres: '800', recoverySeconds: '120', target: '4:30' };
  return { form: formulaire({ planId, ...valeurs }), valeurs };
}

function saisieObjectif() {
  const valeurs = {
    nature: 'course',
    titre: 'Objectif de test fictif',
    date: jour(),
    fuseau: 'America/Montreal',
    distance: '10000',
    autreDistance: '',
    priorite: 'A',
    temps: '45:00',
    terrain: '',
    note: 'Saisie fictive à conserver',
  };
  return { form: formulaire(valeurs), valeurs };
}

async function creeObjectif(usagerId: string) {
  const id = await ajouterObjectif(usagerId, {
    nature: 'course',
    titre: 'Objectif fictif de test initial',
    date: jour(),
    fuseau: 'America/Montreal',
    distanceM: 10000,
    priorite: 'A',
    objectifS: 2700,
    terrain: null,
    note: '',
  });
  const fiche = await objectifDe(usagerId, id);
  if (!fiche) throw new Error('Fixture objectif absente');
  return fiche.objectif;
}

function saisieResultat(id: string, version: string) {
  const valeurs = { temps: '44:00', sortieId: '' };
  return { form: formulaire({ id, version, ...valeurs }), valeurs };
}

type Action = (etat: object, data: FormData) => Promise<unknown>;

/** La corruption temporaire se fait sur le seul fichier JSON synthétique de la suite, rétabli à l'octet en finally. */
async function enPanne(action: Action, form: FormData) {
  const fichier = magasin.chemin;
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
  expect(resultat).toMatchObject({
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

describe('Panne JSON réelle avant la tentative de saisie plan et objectif', () => {
  it.each(['fr', 'en'] as const)(
    '%s : enregistrement du plan puis un seul enregistrement après rétablissement',
    async (langue) => {
      const id = await ouvrirMembre(langue);
      const { form, valeurs } = saisiePlan();
      const resultat = await enPanne(enregistrerPlan, form);
      expect(await plansDe(id)).toEqual([]);
      expect(await enregistrerPlan({}, form)).toMatchObject({ reussi: true });
      const plans = await plansDe(id);
      expect(plans).toHaveLength(1);
      expect(plans[0]?.plan.parametres).toMatchObject({ semaines: 10, joursDisponibles: [0, 3] });
      verifierPanneAvant(resultat, valeurs, langue);
    },
  );

  it.each(['fr', 'en'] as const)(
    '%s : modification plan puis une seule nouvelle version après rétablissement',
    async (langue) => {
      const id = await ouvrirMembre(langue);
      const plan = await creePlan(id);
      const { form, valeurs } = saisiePlan(plan.id);
      const resultat = await enPanne(modifierMonPlan, form);
      expect(await plansDe(id)).toHaveLength(1);
      expect((await planDe(id, plan.id))?.plan.version).toBe(1);
      await expect(modifierMonPlan({}, form)).rejects.toThrow(/redirect:.*mon-espace\/plans\//);
      const apres = await planDe(id, plan.id);
      expect(apres?.plan.version).toBe(2);
      expect(apres?.plan.parametres.semaines).toBe(10);
      verifierPanneAvant(resultat, valeurs, langue);
    },
  );

  it.each(['fr', 'en'] as const)('%s : ajout séance puis une seule séance après rétablissement', async (langue) => {
    const id = await ouvrirMembre(langue);
    const plan = await creePlan(id);
    const { form, valeurs } = saisieSeance(plan.id);
    const resultat = await enPanne(ajouterSeanceAuPlan, form);
    expect((await planDe(id, plan.id))?.plan.seancesStructurees ?? []).toEqual([]);
    expect(await ajouterSeanceAuPlan({}, form)).toMatchObject({ reussi: true });
    const apres = await planDe(id, plan.id);
    expect(apres?.plan.seancesStructurees).toHaveLength(1);
    expect(apres?.plan.version).toBe(2);
    verifierPanneAvant(resultat, valeurs, langue);
  });

  it.each(['fr', 'en'] as const)('%s : objectif puis un seul objectif après rétablissement', async (langue) => {
    const id = await ouvrirMembre(langue);
    const { form, valeurs } = saisieObjectif();
    const resultat = await enPanne(enregistrerMonObjectif, form);
    expect((await objectifsDe(id)).objectifs).toEqual([]);
    await expect(enregistrerMonObjectif({}, form)).rejects.toThrow(/redirect:.*mon-espace\/objectifs\//);
    expect((await objectifsDe(id)).objectifs).toHaveLength(1);
    verifierPanneAvant(resultat, valeurs, langue);
  });

  it.each(['fr', 'en'] as const)('%s : résultat puis une seule finalisation après rétablissement', async (langue) => {
    const id = await ouvrirMembre(langue);
    const objectif = await creeObjectif(id);
    const { form, valeurs } = saisieResultat(objectif.id, objectif.version);
    const resultat = await enPanne(noterMonResultat, form);
    expect((await objectifDe(id, objectif.id))?.objectif.etat).toBe('prevu');
    expect(await noterMonResultat({}, form)).toMatchObject({ reussi: true });
    expect((await objectifDe(id, objectif.id))?.objectif).toMatchObject({ etat: 'couru', resultatS: 2640 });
    verifierPanneAvant(resultat, valeurs, langue);
  });
});

describe('Panne reconnue après le début de l’écriture et règles de sécurité', () => {
  /** Réalise la transaction une fois, puis perd sa réponse : ne pas interpréter cette panne comme une absence de commit. */
  async function perdreReponse(action: Action, form: FormData, valeurs: Record<string, string>, langue: Locale) {
    const transaction = stockage.transaction.bind(stockage);
    const espion = vi.spyOn(stockage, 'transaction').mockImplementationOnce(async (geste) => {
      await transaction(geste);
      throw erreurCode('ECONNRESET');
    });
    try {
      const resultat = await action({}, form);
      expect(resultat).toMatchObject({ message: getT(langue)('forms.storageOutcomeUnknown'), valeurs });
      expect(resultat).not.toMatchObject({ reussi: true });
      expect(espion).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(resultat)).not.toContain('Détail technique');
    } finally {
      espion.mockRestore();
    }
  }

  it.each(['fr', 'en'] as const)(
    '%s : création du plan confirmée en base, réponse perdue sans seconde écriture',
    async (langue) => {
      const id = await ouvrirMembre(langue);
      const { form, valeurs } = saisiePlan();
      await perdreReponse(enregistrerPlan, form, valeurs, langue);
      expect(await plansDe(id)).toHaveLength(1);
    },
  );

  it.each(['fr', 'en'] as const)(
    '%s : modification plan confirmée, une seule augmentation de version',
    async (langue) => {
      const id = await ouvrirMembre(langue);
      const plan = await creePlan(id);
      const { form, valeurs } = saisiePlan(plan.id);
      await perdreReponse(modifierMonPlan, form, valeurs, langue);
      expect(await plansDe(id)).toHaveLength(1);
      expect((await planDe(id, plan.id))?.plan.version).toBe(2);
    },
  );

  it.each(['fr', 'en'] as const)('%s : séance confirmée, réponse perdue sans séance dupliquée', async (langue) => {
    const id = await ouvrirMembre(langue);
    const plan = await creePlan(id);
    const { form, valeurs } = saisieSeance(plan.id);
    await perdreReponse(ajouterSeanceAuPlan, form, valeurs, langue);
    expect((await planDe(id, plan.id))?.plan.seancesStructurees).toHaveLength(1);
  });

  it.each(['fr', 'en'] as const)('%s : objectif confirmé, réponse perdue sans nouvelle création', async (langue) => {
    const id = await ouvrirMembre(langue);
    const { form, valeurs } = saisieObjectif();
    await perdreReponse(enregistrerMonObjectif, form, valeurs, langue);
    expect((await objectifsDe(id)).objectifs).toHaveLength(1);
  });

  it.each(['fr', 'en'] as const)('%s : résultat confirmé, réponse perdue sans seconde finalisation', async (langue) => {
    const id = await ouvrirMembre(langue);
    const objectif = await creeObjectif(id);
    const { form, valeurs } = saisieResultat(objectif.id, objectif.version);
    await perdreReponse(noterMonResultat, form, valeurs, langue);
    expect((await objectifDe(id, objectif.id))?.objectif).toMatchObject({ etat: 'couru', resultatS: 2640 });
  });

  it.each(['fr', 'en'] as const)(
    '%s : codes de connexion PostgreSQL simulés, aucune tentative d’écriture',
    async (langue) => {
      const id = await ouvrirMembre(langue);
      const plan = saisiePlan();
      const objectif = saisieObjectif();
      vi.spyOn(stockage, 'lire')
        .mockRejectedValueOnce(erreurCode('ECONNREFUSED'))
        .mockRejectedValueOnce(erreurCode('57P03'));
      const transaction = vi.spyOn(stockage, 'transaction');
      expect(await enregistrerPlan({}, plan.form)).toMatchObject({
        message: getT(langue)('forms.storageUnavailable'),
        valeurs: plan.valeurs,
      });
      expect(await enregistrerMonObjectif({}, objectif.form)).toMatchObject({
        message: getT(langue)('forms.storageUnavailable'),
        valeurs: objectif.valeurs,
      });
      expect(transaction).not.toHaveBeenCalled();
      expect(await plansDe(id)).toEqual([]);
      expect((await objectifsDe(id)).objectifs).toEqual([]);
    },
  );

  it.each(['fr', 'en'] as const)(
    '%s : panne lors de la lecture de l’objectif après contrôle de session',
    async (langue) => {
      const id = await ouvrirMembre(langue);
      const objectif = await creeObjectif(id);
      const { form, valeurs } = saisieResultat(objectif.id, objectif.version);
      const lire = stockage.lire.bind(stockage);
      vi.spyOn(stockage, 'lire').mockImplementationOnce(lire).mockRejectedValueOnce(erreurCode('ECONNREFUSED'));
      const transaction = vi.spyOn(stockage, 'transaction');
      expect(await noterMonResultat({}, form)).toMatchObject({
        message: getT(langue)('forms.storageUnavailable'),
        valeurs,
      });
      expect(transaction).not.toHaveBeenCalled();
      expect((await objectifDe(id, objectif.id))?.objectif.etat).toBe('prevu');
    },
  );

  it.each([
    erreurCode('28P01'), // Authentification PostgreSQL.
    erreurCode('42703'), // Schéma SQL invalide.
    new TypeError('Erreur de programmation fictive'),
    new ErreurQuarantaineFichier('Copie fictive en quarantaine'),
  ])('hors panne reconnue : les deux familles propagent %s', async (erreur) => {
    const id = await ouvrirMembre('fr');
    vi.spyOn(stockage, 'lire').mockRejectedValueOnce(erreur).mockRejectedValueOnce(erreur);
    await expect(enregistrerPlan({}, saisiePlan().form)).rejects.toBe(erreur);
    await expect(enregistrerMonObjectif({}, saisieObjectif().form)).rejects.toBe(erreur);
    expect(await plansDe(id)).toEqual([]);
    expect((await objectifsDe(id)).objectifs).toEqual([]);
  });

  it('sans session : aucune lecture ni transaction, refus ou redirection habituels pour les cinq actions', async () => {
    requete.jeton = '';
    requete.langue = 'fr';
    const lire = vi.spyOn(stockage, 'lire');
    const transaction = vi.spyOn(stockage, 'transaction');
    expect(await enregistrerPlan({}, saisiePlan().form)).toEqual({ message: getT('fr')('plan.save.signIn') });
    expect(await modifierMonPlan({}, saisiePlan('plan-fictif').form)).toEqual({
      message: getT('fr')('plan.edit.signIn'),
    });
    const seance = saisieSeance('plan-fictif');
    expect(await ajouterSeanceAuPlan({}, seance.form)).toEqual({
      message: getT('fr')('plan.sessions.signInAdd'),
      valeurs: seance.valeurs,
    });
    await expect(enregistrerMonObjectif({}, saisieObjectif().form)).rejects.toThrow(/redirect:.*compte\/connexion/);
    await expect(noterMonResultat({}, saisieResultat('objectif-fictif', 'v0').form)).rejects.toThrow(
      /redirect:.*compte\/connexion/,
    );
    expect(lire).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it.each(['fr', 'en'] as const)(
    '%s : les modifications plan/séance/objectif/résultat d’un tiers restent refusées',
    async (langue) => {
      const proprietaire = await ouvrirMembre(langue);
      const plan = await creePlan(proprietaire);
      const objectif = await creeObjectif(proprietaire);
      const avantPlans = await plansDe(proprietaire);
      const avantObjectifs = (await objectifsDe(proprietaire)).objectifs;
      const autre = await ouvrirMembre(langue);
      const t = getT(langue);
      expect(await modifierMonPlan({}, saisiePlan(plan.id).form)).toMatchObject({ message: t('plan.notFound') });
      expect(await ajouterSeanceAuPlan({}, saisieSeance(plan.id).form)).toMatchObject({ message: t('plan.notFound') });
      const modification = saisieObjectif();
      modification.form.set('id', objectif.id);
      modification.form.set('version', objectif.version);
      expect(await enregistrerMonObjectif({}, modification.form)).toMatchObject({
        message: textesObjectifs[langue].refus.introuvable,
        valeurs: modification.valeurs,
      });
      expect(await noterMonResultat({}, saisieResultat(objectif.id, objectif.version).form)).toMatchObject({
        message: textesObjectifs[langue].refus.introuvable,
      });
      expect(await plansDe(proprietaire)).toEqual(avantPlans);
      expect((await objectifsDe(proprietaire)).objectifs).toEqual(avantObjectifs);
      expect(await plansDe(autre)).toEqual([]);
      expect((await objectifsDe(autre)).objectifs).toEqual([]);
    },
  );

  it('sans confirmation volontaire, le plan ne change pas, même après une panne précédente', async () => {
    const id = await ouvrirMembre('fr');
    const plan = await creePlan(id);
    const { form, valeurs } = saisiePlan(plan.id);
    const resultat = await enPanne(modifierMonPlan, form);
    verifierPanneAvant(resultat, valeurs, 'fr');
    expect((resultat as PromiseFulfilledResult<{ valeurs: Record<string, string> }>).value.valeurs).not.toHaveProperty(
      'validationAthlete',
    );
    form.delete('validationAthlete');
    expect(await modifierMonPlan({}, form)).toEqual({ message: getT('fr')('plan.edit.confirm') });
    expect((await planDe(id, plan.id))?.plan.version).toBe(1);
  });
});
