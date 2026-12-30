/**
 * Preuve exhaustive : le stockage tombe à chaque appel de chaque action serveur, avant l'écriture puis après elle
 * (résultat inconnu). Aucune action ne lève d'erreur non traitée, ne ment sur ce qui a été gardé, ne perd une saisie, ne
 * rend un secret ni ne recommence d'elle-même.
 *
 * La liste vient du code : tout module « use server » du dépôt est relu. Une action neuve sans scénario, ou qui laisse
 * remonter la panne, fait échouer cette suite (tests/partages/ux-panne-scenarios.ts).
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sousPanne } from '@/lib/actions/panne-stockage';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { ENTETE_LANGUE, type Locale } from '@/lib/i18n/locales';
import { stockageDeInstance } from '@/lib/serveur/depots';
import { ErreurAcquisitionPostgres, ErreurConnexionPostgres } from '@/lib/serveur/erreurs';
import { magasin } from '@/lib/serveur/magasin';
import { hacherMotDePasse } from '@/lib/serveur/mots-de-passe';
import { empreinteJeton, NOM_COOKIE } from '@/lib/serveur/sessions';
import { ErreurFichierDonneesIllisible, ErreurQuarantaineFichier } from '@/lib/serveur/stockage';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import {
  COMPTE_ANCIEN,
  COMPTE_NEUF,
  COMPTES,
  MAINTENANT,
  MONDES,
  MOT_DE_PASSE,
  SCENARIOS,
  type Atelier,
  type Champs,
  type Etat,
  type Scenario,
} from '../partages/ux-panne-scenarios';

const { dossier, requete, traces, Redirection } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const chemins = await import('node:path');
  const dossier = mkdtempSync(chemins.join(tmpdir(), 'runax-panne-actions-'));
  const reglages = {
    RUNAX_DATA_DIR: dossier,
    RUNAX_STOCKAGE: 'json',
    RUNAX_LANGUES: 'fr,en',
    RUNAX_ADMIN_EMAILS: 'equipe@example.test',
    RUNAX_ORGANISATIONS: 'true',
    RUNAX_CONNECTEUR_ESSAI_SECRET: 'secret-fictif-du-connecteur-d-essai-0123456789',
    // Paiement simulé : aucune adresse de Stripe n'est jamais appelée (module remplacé plus bas).
    STRIPE_PAYMENTS_ENABLED: 'true',
    STRIPE_SECRET_KEY: 'sk_test_fictif',
    STRIPE_WEBHOOK_SECRET: 'whsec_fictif',
    STRIPE_PRICE_ID_MONTHLY: 'price_fictif',
  };
  for (const [nom, valeur] of Object.entries(reglages)) vi.stubEnv(nom, valeur);
  class Redirection extends Error {
    readonly adresse: string;
    constructor(adresse: string) {
      super(`redirect:${adresse}`);
      this.adresse = adresse;
    }
  }
  return {
    dossier,
    requete: { temoins: new Map<string, string>(), langue: 'fr' },
    /** Ce qu'une action demande à Next.js : pages à refaire et témoins changés. */
    traces: { pages: [] as string[], temoins: [] as string[] },
    Redirection,
  };
});

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (nom: string) => {
      const value = requete.temoins.get(nom);
      return value === undefined ? undefined : { name: nom, value };
    },
    set: (nom: string | { name: string; value: string }, valeur?: string) => {
      const [cle, contenu] = typeof nom === 'string' ? [nom, valeur ?? ''] : [nom.name, nom.value];
      traces.temoins.push(cle);
      requete.temoins.set(cle, contenu);
    },
    delete: (nom: string | { name: string }) => {
      const cle = typeof nom === 'string' ? nom : nom.name;
      traces.temoins.push(cle);
      requete.temoins.delete(cle);
    },
  }),
  headers: async () => ({ get: (nom: string) => (nom === ENTETE_LANGUE ? requete.langue : null) }),
}));
vi.mock('next/cache', () => ({ revalidatePath: (page: string) => void traces.pages.push(page) }));
vi.mock('next/navigation', () => ({
  redirect: (adresse: string) => {
    throw new Redirection(adresse);
  },
}));
vi.mock('@/lib/serveur/limitation', async (importer) => ({
  ...(await importer<typeof import('@/lib/serveur/limitation')>()),
  // La réponse d'une demande de lien dure au moins une seconde : sans objet ici.
  avecDureeMinimale: (_duree: number, travail: () => Promise<unknown>) => travail(),
}));
vi.mock('@/lib/serveur/stripe-http', () => ({
  urlCheckout: async () => 'https://paiement.example.test/caisse',
  urlPortail: async () => 'https://paiement.example.test/portail',
}));

const RACINE = process.cwd();

interface ActionTrouvee {
  cle: string;
  fichier: string;
  nom: string;
  /** Ce que l'action reçoit en premier : l'état du formulaire, le formulaire seul, ou rien. */
  forme: 'etat' | 'formulaire' | 'rien';
}

interface Lecture {
  actions: ActionTrouvee[];
  /** Exports d'une autre forme, qui échapperaient à la lecture. */
  autres: string[];
}

/** Actions serveur d'un fichier, lues dans son code. */
function actionsDuCode(code: string, fichier: string): Lecture {
  const actions: ActionTrouvee[] = [];
  const autres: string[] = [];
  if (!/^\s*'use server';/mu.test(code)) return { actions, autres };
  const origine = basename(fichier).replace(/\.tsx?$/u, '');
  // Une action définie dans une page ou un composant échapperait à la lecture des exports.
  if (/^\s+'use server';/mu.test(code)) return { actions, autres: [`${origine} : action définie dans une fonction`] };
  for (const [ligne] of code.matchAll(/^export .*$/gmu)) {
    const trouvee = /^export async function (\w+)/u.exec(ligne);
    if (!trouvee) {
      if (!/^export (?:type|interface) /u.test(ligne)) autres.push(`${origine} : ${ligne}`);
      continue;
    }
    const nom = trouvee[1] ?? '';
    const parametres = new RegExp(`export async function ${nom}\\(\\s*([^)]*)\\)`, 'u').exec(code)?.[1] ?? '';
    const forme = parametres === '' ? 'rien' : /^formData\b/u.test(parametres) ? 'formulaire' : 'etat';
    actions.push({ cle: `${origine}.${nom}`, fichier, nom, forme });
  }
  return { actions, autres };
}

function lireActions(): Lecture {
  const lues: Lecture[] = [];
  const parcourir = (chemin: string) => {
    for (const entree of readdirSync(chemin, { withFileTypes: true })) {
      const complet = join(chemin, entree.name);
      if (entree.isDirectory()) parcourir(complet);
      else if (/\.tsx?$/u.test(entree.name)) lues.push(actionsDuCode(readFileSync(complet, 'utf8'), complet));
    }
  };
  for (const partie of ['app', 'components', 'lib']) parcourir(join(RACINE, partie));
  return { actions: lues.flatMap(({ actions }) => actions), autres: lues.flatMap(({ autres }) => autres) };
}

const { actions: ACTIONS, autres: AUTRES_EXPORTS } = lireActions();
const PAR_CLE = new Map(ACTIONS.map((action) => [action.cle, action]));

const stockage = stockageDeInstance();
type Geste = 'lire' | 'transaction';
const vrais = { lire: stockage.lire.bind(stockage), transaction: stockage.transaction.bind(stockage) };

/** Coupure prévue : au n-ième appel, avant qu'il ait lieu, ou après, une fois son effet gardé. */
const coupure = {
  appels: 0,
  au: null as number | null,
  mode: 'avant' as 'avant' | 'apres',
  erreur: new Error('aucune') as Error,
  ensuite: 0,
};

async function appel(geste: Geste, action: never): Promise<unknown> {
  coupure.appels += 1;
  if (coupure.au !== null && coupure.appels >= coupure.au) {
    if (coupure.appels > coupure.au) coupure.ensuite += 1;
    else if (coupure.mode === 'apres') await vrais[geste](action);
    throw coupure.erreur;
  }
  return vrais[geste](action);
}

const SECRET_TECHNIQUE = 'Détail technique fictif à ne jamais montrer';
const code = (valeur: string) => Object.assign(new Error(SECRET_TECHNIQUE), { code: valeur });
const cause = new Error(SECRET_TECHNIQUE);
/** Pannes qui coupent avant l'écriture, puis celles qui coupent pendant : la connexion tombe une fois l'effet gardé. */
const PANNES = {
  avant: [
    code('ECONNREFUSED'),
    code('57P01'),
    code('53300'),
    new ErreurAcquisitionPostgres(cause),
    new ErreurFichierDonneesIllisible(SECRET_TECHNIQUE),
  ],
  apres: [code('ECONNRESET'), new ErreurConnexionPostgres(cause), code('08006')],
};
let tour = 0;
const panneSuivante = (mode: 'avant' | 'apres') => PANNES[mode][tour++ % PANNES[mode].length] as Error;

const fichierLu = () => readFileSync(magasin.chemin, 'utf8');

interface Reponse {
  etat?: Etat;
  adresse?: string;
  erreur?: unknown;
}

function formulaire(champs: Champs): FormData {
  const form = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) {
    for (const partie of typeof valeur === 'string' ? [valeur] : valeur) form.append(nom, partie);
  }
  return form;
}

type Fonction = (...parametres: unknown[]) => Promise<Etat | undefined>;

async function repondre(travail: () => Promise<Etat | undefined>): Promise<Reponse> {
  try {
    return { etat: await travail() };
  } catch (erreur) {
    return erreur instanceof Redirection ? { adresse: erreur.adresse } : { erreur };
  }
}

async function envoyer(cle: string, champs: Champs): Promise<Reponse> {
  const action = PAR_CLE.get(cle);
  if (!action) throw new Error(`Action introuvable dans le code : ${cle}`);
  const exportees = (await import(/* @vite-ignore */ action.fichier)) as Record<string, Fonction>;
  const fonction = exportees[action.nom] as Fonction;
  const parametres = { etat: [{}, formulaire(champs)], formulaire: [formulaire(champs)], rien: [] }[action.forme];
  return repondre(() => fonction(...parametres));
}

const jetonDe = (qui: string) => `session-fictive-${qui}`;
const NOM_DEFI = 'runax-second-facteur';

function preparerRequete(qui: string | null, langue: Locale, defi?: string): void {
  requete.langue = langue;
  requete.temoins = new Map();
  if (qui !== null) requete.temoins.set(NOM_COOKIE, jetonDe(qui));
  if (defi !== undefined) requete.temoins.set(NOM_DEFI, defi);
  traces.pages = [];
  traces.temoins = [];
  Object.assign(coupure, { appels: 0, au: null, ensuite: 0 });
  // Avec le fichier, les tentatives se comptent en mémoire : chaque essai repart de zéro.
  const compteurs = (globalThis as Record<symbol, Map<string, Map<string, unknown>> | undefined>)[
    Symbol.for('runax.limitation.tentatives')
  ];
  for (const tentatives of compteurs?.values() ?? []) tentatives.clear();
}

const dire = ({ etat, adresse, erreur }: Reponse) =>
  erreur !== undefined
    ? `erreur ${erreur instanceof Error ? `${erreur.name} « ${erreur.message} »` : String(erreur)}`
    : (adresse ?? JSON.stringify(etat));

/** Un geste aboutit s'il change de page, réussit, ou, sans rien écrire, rend ce qu'il a lu. */
const aboutit = ({ etat, adresse, erreur }: Reponse) =>
  erreur === undefined &&
  (adresse !== undefined || etat === undefined || etat.reussi === true || etat.message === undefined);

type Ligne = Record<string, unknown>;
const collection = (nom: string): Ligne[] => {
  const lignes = (JSON.parse(fichierLu()) as Record<string, Ligne[] | undefined>)[nom];
  if (!Array.isArray(lignes)) throw new Error(`Collection absente du fichier : ${nom}`);
  return lignes;
};

let empreinte = '';
const sessionDe = (qui: string) => ({
  empreinte: empreinteJeton(jetonDe(qui)),
  usagerId: qui,
  creeLe: '2026-12-01T00:00:00.000Z',
  expireLe: '2099-01-01T00:00:00.000Z',
});

interface MondePret {
  octets: string;
  notes: Record<string, string>;
}
const mondes = new Map<string, Promise<MondePret>>();

async function fabriquer(nom: string): Promise<MondePret> {
  const monde = MONDES[nom];
  if (!monde) throw new Error(`Monde inconnu : ${nom}`);
  const depart = nom === 'comptes' ? null : await mondePret(monde.sur ?? 'comptes');
  const notes = { ...depart?.notes };
  vi.setSystemTime(MAINTENANT);
  if (depart === null) {
    empreinte = await hacherMotDePasse(MOT_DE_PASSE);
    const compte = (id: string) => ({
      ...usagerDeTest(id),
      motDePasse: empreinte,
      politiqueVersion: id === COMPTE_ANCIEN ? '2026-12-12' : POLITIQUE_VERSION,
      ...(id === COMPTE_NEUF ? { courrielVerifieLe: null } : {}),
    });
    const tous = [...COMPTES, COMPTE_ANCIEN, COMPTE_NEUF];
    await insererUsagers(stockage, ...tous.map(compte));
    await stockage.transaction(async (d) => {
      for (const id of tous) await d.sessions.inserer(sessionDe(id));
    });
  } else {
    writeFileSync(magasin.chemin, depart.octets);
  }
  let avant = fichierLu();
  const note = (cle: string) => {
    const valeur = notes[cle];
    if (!valeur) throw new Error(`Note absente du monde ${nom} : ${cle}`);
    return valeur;
  };
  const atelier: Atelier = {
    stockage,
    async jouer(cle, qui, champs = {}) {
      avant = fichierLu();
      preparerRequete(qui, 'fr');
      const reponse = await envoyer(cle, champs);
      if (!aboutit(reponse)) throw new Error(`Monde ${nom}, ${cle} (${qui}) : ${dire(reponse)}`);
      return reponse.etat ?? {};
    },
    neuf(nomCollection, champ = 'id') {
      const connues = new Set(
        ((JSON.parse(avant) as Record<string, Ligne[] | undefined>)[nomCollection] ?? []).map((l) => String(l[champ])),
      );
      const neuves = collection(nomCollection).filter((ligne) => !connues.has(String(ligne[champ])));
      const [ligne] = neuves;
      if (!ligne) throw new Error(`Monde ${nom} : aucune ligne neuve dans ${nomCollection}`);
      return String(ligne[champ]);
    },
    ligne(nomCollection, id) {
      const ligne = collection(nomCollection).find((l) => l.id === id);
      if (!ligne) throw new Error(`Monde ${nom} : ${id} absent de ${nomCollection}`);
      return ligne;
    },
    premier(nomCollection, champs) {
      const ligne = collection(nomCollection).find((l) => Object.entries(champs).every(([c, v]) => l[c] === v));
      if (!ligne) throw new Error(`Monde ${nom} : rien dans ${nomCollection} pour ${JSON.stringify(champs)}`);
      return String(ligne.id);
    },
    async ouvrirSession(qui) {
      await stockage.transaction((d) => d.sessions.inserer(sessionDe(qui)));
    },
    async ecrire(action) {
      avant = fichierLu();
      await stockage.transaction(async (d) => void (await action(d)));
    },
    noter: (cle, valeur) => void (notes[cle] = valeur),
    note,
    heure: (iso) => void vi.setSystemTime(iso),
  };
  await monde.batir(atelier);
  return { octets: fichierLu(), notes };
}

function mondePret(nom: string): Promise<MondePret> {
  const pret = mondes.get(nom) ?? fabriquer(nom);
  mondes.set(nom, pret);
  return pret;
}

/** Phrases reconnues : ce qui n'a pas eu lieu, ce qui reste à vérifier, et une connexion qui n'a pas abouti. */
const PHRASES: Record<Locale, Record<'certain' | 'incertain' | 'connexion', RegExp>> = {
  fr: {
    certain: /n’a été tenté|Rien n’a (?:été|changé)/u,
    incertain: /ne pouvons pas confirmer.*[vV]érifi/su,
    connexion: /n’êtes pas connecté/u,
  },
  en: {
    certain: /No attempt was made|Nothing (?:was|has)/u,
    incertain: /cannot confirm.*[cC]heck/su,
    connexion: /are not signed in/u,
  },
};
const espacesSimples = (texte: string) => texte.replace(/[\u00a0\u202f]/gu, ' ');

const nomDe = ({ action, cas }: Scenario) => (cas === undefined ? action : `${action} (${cas})`);

/** Le journal du service pendant une coupure. */
const journal = vi.spyOn(console, 'error').mockImplementation(() => undefined);

/** Joue un scénario coupé et relève tout ce qu'une panne ne doit pas faire. */
async function jouerCoupe(
  scenario: Scenario,
  monde: MondePret,
  { au, mode, langue }: { au: number; mode: 'avant' | 'apres'; langue: Locale },
  envoi: (champs: Champs) => Promise<Reponse> = (champs) => envoyer(scenario.action, champs),
): Promise<string[]> {
  const note = (cle: string) => {
    const valeur = monde.notes[cle];
    if (!valeur) throw new Error(`Note absente : ${cle}`);
    return valeur;
  };
  const champs: Champs = {
    ...(scenario.champs?.(note) ?? {}),
    ...(langue === 'en' ? scenario.enAnglais : {}),
  };
  writeFileSync(magasin.chemin, monde.octets);
  vi.setSystemTime(scenario.heure ?? MAINTENANT);
  preparerRequete(scenario.qui, langue, scenario.defi);
  Object.assign(coupure, { au, mode, erreur: panneSuivante(mode) });
  journal.mockClear();
  const reponse = await envoi(champs);
  const ensuite = coupure.ensuite;
  const lignes = journal.mock.calls.map((ligne) => ligne.join(' ')).join('\n');
  Object.assign(coupure, { au: null });
  const change = fichierLu() !== monde.octets;

  const ou = `${nomDe(scenario)}, ${langue}, coupure ${mode === 'avant' ? 'avant' : 'après'} l’appel ${au}`;
  const defauts: string[] = [];
  const refuser = (quoi: string) => void defauts.push(`${ou} : ${quoi}`);
  const { etat, adresse, erreur } = reponse;

  if (ensuite > (scenario.suites ?? 0)) refuser(`${ensuite} appel(s) au stockage après la panne`);
  if (erreur !== undefined) {
    refuser(`la panne remonte (${erreur instanceof Error ? erreur.name : typeof erreur})`);
    return defauts;
  }
  // L'hébergement ne voit plus l'erreur rattrapée : le service en garde la nature, et rien de la personne.
  if (!lignes.includes('[stockage]')) refuser('ne laisse aucune trace au service');
  for (const [nom, valeur] of Object.entries(champs)) {
    if ([valeur].flat().some((v) => v.length > 3 && lignes.includes(v)))
      refuser(`écrit « ${nom} » au journal du service`);
  }
  if (scenario.reponse === 'deconnexion') {
    if (requete.temoins.size > 0) refuser('la session reste dans ce navigateur');
    if (adresse === undefined || !adresse.includes('deconnexion=')) refuser(`réponse inattendue : ${dire(reponse)}`);
    return defauts;
  }
  if (adresse !== undefined) {
    refuser(`change de page (${adresse}) sans rien dire`);
    return defauts;
  }
  if (traces.pages.length > 0) refuser(`refait des pages (${traces.pages.join(', ')}) : la réponse serait perdue`);
  if (traces.temoins.length > 0) refuser(`change des témoins (${traces.temoins.join(', ')})`);
  const message = espacesSimples(etat?.message ?? '');
  if (message === '') {
    refuser('ne dit rien');
    return defauts;
  }
  if (etat?.reussi) refuser('annonce une réussite');
  if (etat?.erreurs && Object.keys(etat.erreurs).length > 0) refuser('reproche la panne à un champ');

  const phrases = PHRASES[langue];
  const dit = (sens: keyof typeof phrases) => phrases[sens].test(message);
  if (scenario.reponse === 'connexion') {
    if (!dit('connexion')) refuser(`ne dit pas que la personne n’est pas connectée : ${message}`);
  } else if (dit('certain') === dit('incertain')) {
    refuser(`message ni sûr ni à vérifier : ${message}`);
  } else {
    if (dit('certain') && change) refuser(`affirme que rien n’a été gardé alors que tout l’a été : ${message}`);
    if (au === 1 && mode === 'avant' && !dit('certain')) refuser(`doute alors que rien n’a pu être écrit : ${message}`);
    const doute = scenario.doute?.[langue];
    if (dit('incertain') && doute && !doute.test(message)) {
      refuser(`ne penche pas du côté le plus sûr : ${message}`);
    }
  }

  const rendu = JSON.stringify(etat);
  const secrets = [
    SECRET_TECHNIQUE,
    ...[...requete.temoins.values()],
    ...(scenario.secrets ?? []).map((nom) => String(champs[nom] ?? '')),
  ];
  for (const secret of new Set(secrets)) {
    if (secret !== '' && rendu.includes(secret)) refuser(`rend un secret (${secret.slice(0, 4)}…)`);
  }
  for (const nom of scenario.garde ?? []) {
    const saisie = champs[nom] ?? '';
    const attendue = typeof saisie === 'string' ? saisie : JSON.stringify(saisie);
    if (etat?.valeurs?.[nom] !== attendue) refuser(`perd la saisie « ${nom} »`);
  }
  return defauts;
}

/** Nombre de coupures jouées, pour le compte rendu de la suite. */
let coupuresJouees = 0;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(MAINTENANT) });
  mkdirSync(dirname(magasin.chemin), { recursive: true });
  expect(magasin.chemin.startsWith(`${dossier}/`)).toBe(true);
  for (const geste of ['lire', 'transaction'] as const) {
    vi.spyOn(stockage, geste).mockImplementation(((action: never) => appel(geste, action)) as never);
  }
  await mondePret('comptes');
});
afterAll(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  console.info(`Coupures jouées : ${coupuresJouees}, pour ${ACTIONS.length} actions et ${SCENARIOS.length} scénarios.`);
  await rm(dossier, { recursive: true, force: true });
});

describe('inventaire des actions serveur', () => {
  it('chaque action du code a un scénario, et chaque scénario une action', () => {
    expect(AUTRES_EXPORTS, AUTRES_EXPORTS.join('\n')).toEqual([]);
    const prevues = new Set(SCENARIOS.map(({ action }) => action));
    expect(ACTIONS.map(({ cle }) => cle).filter((cle) => !prevues.has(cle))).toEqual([]);
    expect([...prevues].filter((cle) => !PAR_CLE.has(cle))).toEqual([]);
    expect(PAR_CLE.size).toBe(ACTIONS.length);
    const variantes = SCENARIOS.map(nomDe);
    expect(variantes.filter((nom, rang) => variantes.indexOf(nom) !== rang)).toEqual([]);
  });
});

describe.each(ACTIONS.map(({ cle }) => cle))('%s', (cle) => {
  const scenarios = SCENARIOS.filter(({ action }) => action === cle);

  /** Le geste sans panne : il aboutit, écrit, et dit combien de fois il ouvre le stockage. */
  async function nominal(scenario: Scenario): Promise<{ monde: MondePret; appels: number }> {
    const monde = await mondePret(scenario.monde ?? 'comptes');
    writeFileSync(magasin.chemin, monde.octets);
    vi.setSystemTime(scenario.heure ?? MAINTENANT);
    preparerRequete(scenario.qui, 'fr', scenario.defi);
    const reponse = await envoyer(cle, scenario.champs?.((nom) => monde.notes[nom] ?? '') ?? {});
    const appels = coupure.appels;
    if (!aboutit(reponse)) throw new Error(`${nomDe(scenario)} n’aboutit pas sans panne : ${dire(reponse)}`);
    expect(appels, `${nomDe(scenario)} n’ouvre jamais le stockage`).toBeGreaterThan(0);
    if (!scenario.lecture) {
      expect(fichierLu() !== monde.octets, `${nomDe(scenario)} n’écrit rien : le scénario ne prouve rien`).toBe(true);
    }
    return { monde, appels };
  }

  it('dit la vérité et garde la saisie quand le stockage tombe', { timeout: 60_000 }, async () => {
    const defauts: string[] = [];
    for (const scenario of scenarios) {
      const { monde, appels } = await nominal(scenario);
      for (const langue of scenario.equipe ? (['fr'] as const) : (['fr', 'en'] as const)) {
        for (let au = 1; au <= appels; au += 1) {
          for (const mode of ['avant', 'apres'] as const) {
            coupuresJouees += 1;
            defauts.push(...(await jouerCoupe(scenario, monde, { au, mode, langue })));
          }
        }
      }
    }
    expect(defauts, defauts.join('\n')).toEqual([]);
  });

  it('laisse passer une quarantaine, un défaut du code et un refus d’accès', { timeout: 60_000 }, async () => {
    for (const scenario of scenarios) {
      const { monde, appels } = await nominal(scenario);
      const champs = scenario.champs?.((nom) => monde.notes[nom] ?? '') ?? {};
      for (const erreur of [new ErreurQuarantaineFichier(SECRET_TECHNIQUE), new TypeError('Défaut fictif du code')]) {
        for (const au of new Set([1, appels])) {
          writeFileSync(magasin.chemin, monde.octets);
          preparerRequete(scenario.qui, 'fr', scenario.defi);
          Object.assign(coupure, { au, mode: 'avant', erreur });
          const reponse = await envoyer(cle, champs);
          Object.assign(coupure, { au: null });
          expect(reponse.erreur, `${nomDe(scenario)}, appel ${au} : ${dire(reponse)}`).toBe(erreur);
        }
      }
      if (scenario.qui === null) continue;
      // Sans session, la réponse est la même que le stockage réponde ou non : elle ne l'ouvre pas.
      const sansSession = async (au: number | null) => {
        writeFileSync(magasin.chemin, monde.octets);
        preparerRequete(null, 'fr');
        Object.assign(coupure, { au, mode: 'avant', erreur: panneSuivante('avant') });
        const reponse = await envoyer(cle, champs);
        Object.assign(coupure, { au: null });
        return reponse;
      };
      const refus = await sansSession(null);
      expect(refus.erreur, nomDe(scenario)).toBeUndefined();
      expect(refus.etat?.reussi ?? false, nomDe(scenario)).toBe(false);
      expect(await sansSession(1), nomDe(scenario)).toEqual(refus);
    }
  });
});

/** Des actions inventées, chacune avec une faute : le banc doit la voir, sinon il ne prouverait rien des vraies. */
describe('le banc reconnaît une faute', () => {
  const scenario: Scenario = {
    action: 'action inventée',
    qui: 'ana',
    champs: () => ({ texte: 'Sortie longue dimanche', jeton: 'jeton-fictif-de-ce-test' }),
    garde: ['texte'],
    secrets: ['jeton'],
  };
  const garder = () => stockage.transaction((d) => d.sessions.inserer({ ...sessionDe('bob'), empreinte: 'inventee' }));
  const RIEN = 'Rien n’a été enregistré.';
  const DOUTE = 'Nous ne pouvons pas confirmer l’enregistrement : vérifiez cette page.';
  type Fautive = (champs: Champs) => Promise<Etat>;
  const valeurs = ({ texte }: Champs) => ({ texte: String(texte) });

  /** Enregistre, et répond ainsi quand la panne survient. */
  const sinon =
    (reponse: (champs: Champs, erreur: Error) => Etat | Promise<Etat>): Fautive =>
    async (champs) => {
      try {
        await garder();
        return { reussi: true };
      } catch (erreur) {
        return reponse(champs, erreur as Error);
      }
    };

  const FAUTES: readonly [faute: string, vue: RegExp, action: Fautive][] = [
    ['laisse remonter la panne', /la panne remonte/u, async () => (await garder(), { reussi: true })],
    ['jure que rien n’a changé', /affirme que rien/u, sinon((c) => ({ message: RIEN, valeurs: valeurs(c) }))],
    ['doute quand c’est certain', /doute alors que rien/u, sinon((c) => ({ message: DOUTE, valeurs: valeurs(c) }))],
    [
      'recommence d’elle-même',
      /1 appel\(s\) au stockage après la panne/u,
      sinon(async (c) => (await garder().catch(() => undefined), { message: DOUTE, valeurs: valeurs(c) })),
    ],
    ['perd la saisie', /perd la saisie « texte »/u, sinon(() => ({ message: DOUTE }))],
    [
      'rend un jeton',
      /rend un secret/u,
      sinon((c) => ({ message: DOUTE, valeurs: { ...valeurs(c), jeton: String(c.jeton) } })),
    ],
    [
      'montre le détail technique',
      /rend un secret/u,
      sinon((c, erreur) => ({ message: `${DOUTE} ${erreur.message}`, valeurs: valeurs(c) })),
    ],
    [
      'annonce une réussite',
      /annonce une réussite/u,
      sinon((c) => ({ message: DOUTE, reussi: true, valeurs: valeurs(c) })),
    ],
    [
      'reproche la panne à un champ',
      /reproche la panne à un champ/u,
      sinon((c) => ({ message: DOUTE, erreurs: { texte: DOUTE }, valeurs: valeurs(c) })),
    ],
    ['se tait', /ne dit rien/u, sinon((c) => ({ valeurs: valeurs(c) }))],
    [
      'reste vague',
      /ni sûr ni à vérifier/u,
      sinon((c) => ({ message: 'Une erreur est survenue.', valeurs: valeurs(c) })),
    ],
    ['change de page', /change de page/u, sinon(() => redirect('/ailleurs'))],
    [
      'refait la page',
      /refait des pages/u,
      sinon((c) => (revalidatePath('/mon-espace'), { message: DOUTE, valeurs: valeurs(c) })),
    ],
    [
      'change un témoin',
      /change des témoins/u,
      sinon(async (c) => ((await cookies()).delete(NOM_COOKIE), { message: DOUTE, valeurs: valeurs(c) })),
    ],
  ];

  const defautsDe = async (action: Fautive, appels = 1) => {
    const monde = await mondePret('comptes');
    const envoi = (champs: Champs) => repondre(() => action(champs));
    const defauts: string[] = [];
    for (let au = 1; au <= appels; au += 1) {
      for (const mode of ['avant', 'apres'] as const) {
        defauts.push(...(await jouerCoupe(scenario, monde, { au, mode, langue: 'fr' }, envoi)));
      }
    }
    return defauts;
  };

  it.each(FAUTES)('une action qui %s', async (_faute, vue, action) => {
    expect((await defautsDe(action)).join('\n')).toMatch(vue);
  });

  it('une action juste passe', async () => {
    const juste: Fautive = (champs) =>
      sousPanne({ sujet: 'saisie', valeurs: valeurs(champs) }, async (ecrire) => {
        await stockage.lire((d) => d.sessions.parEmpreinte('inventee'));
        await ecrire(garder);
        return { reussi: true };
      });
    expect(await defautsDe(juste, 2)).toEqual([]);
  });

  it('une action écrite autrement ne passe pas inaperçue', () => {
    const lire = (code: string) => actionsDuCode(code, 'inventee.ts');
    expect(lire("'use server';\n\nexport const geste = async () => {};\n").autres).toHaveLength(1);
    expect(
      lire("export function Page() {\n  async function geste() {\n    'use server';\n  }\n}\n").autres,
    ).toHaveLength(1);
    const neuve = "'use server';\n\nexport async function geste(formData: FormData): Promise<void> {}\n";
    expect(lire(neuve).actions).toEqual([
      { cle: 'inventee.geste', fichier: 'inventee.ts', nom: 'geste', forme: 'formulaire' },
    ]);
  });
});
