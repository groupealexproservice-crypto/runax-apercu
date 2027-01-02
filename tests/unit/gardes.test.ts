/**
 * Chaque page, chaque geste et chaque adresse vérifie qui demande. Ce test lit le code : un nouveau geste qui
 * l'oublierait ne passerait pas. Le serveur vérifie de nouveau dans lib/serveur, et les tests de chaque module
 * l'éprouvent (un membre qui tente un geste de l'équipe, une personne qui lit les données d'une autre).
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const RACINE = process.cwd();
const lire = (chemin: string) => readFileSync(path.join(RACINE, chemin), 'utf8');
const fichiers = (dossier: string, nom: RegExp) =>
  readdirSync(path.join(RACINE, dossier), { recursive: true, encoding: 'utf8' })
    .filter((chemin) => nom.test(path.basename(chemin)))
    .map((chemin) => `${dossier}/${chemin}`)
    .sort();

/** Fonctions qui rendent la personne connectée, ou renvoient à la connexion. */
const GARDE = /\b(?:compteOuConnexion|usagerConnecte|usagerCourant|exigerUsager|equipe)\(/;

/** Gestes faits sans être connecté : chacun compte ses tentatives. Se déconnecter n'a rien à protéger. */
const SANS_COMPTE: Record<string, readonly string[]> = {
  'lib/actions/compte.ts': ['inscrire', 'seConnecter', 'seDeconnecter'],
  'lib/actions/partenaires.ts': ['demanderPartenariat'],
  'lib/actions/securite.ts': [
    'confirmerMaNouvelleAdresse',
    'confirmerMonAdresse',
    'demanderLienReinitialisation',
    'reinitialiser',
    'retablirMonAncienneAdresse',
  ],
};

/** Fonctions écrites au premier niveau d'un fichier, avec leur texte. */
function fonctionsDe(source: string): Map<string, string> {
  const morceaux = source.split(/^(?=(?:export )?(?:async )?function \w|(?:export )?const \w+ = )/m);
  return new Map(
    morceaux.flatMap((texte) => {
      const nom = /^(?:export )?(?:(?:async )?function|const) (\w+)/.exec(texte)?.[1];
      return nom ? [[nom, texte] as const] : [];
    }),
  );
}

/** Texte d'une fonction et de celles du même fichier qu'elle appelle, de proche en proche. */
function texteComplet(nom: string, fonctions: Map<string, string>, vues = new Set<string>()): string {
  const texte = fonctions.get(nom);
  if (texte === undefined || vues.has(nom)) return '';
  vues.add(nom);
  const appelees = [...fonctions.keys()].filter((autre) => new RegExp(`\\b${autre}\\b(?:<|\\()`).test(texte));
  return [texte, ...appelees.map((autre) => texteComplet(autre, fonctions, vues))].join('\n');
}

describe('gestes du site', () => {
  const gestes = fichiers('lib/actions', /\.ts$/)
    .filter((chemin) => lire(chemin).includes("'use server'"))
    .flatMap((chemin) => {
      const source = lire(chemin);
      const fonctions = fonctionsDe(source);
      const noms = [...source.matchAll(/^export async function (\w+)/gm)].flatMap(([, nom]) => (nom ? [nom] : []));
      return noms.map((nom) => ({ chemin, nom, texte: texteComplet(nom, fonctions) }));
    });

  it('chaque geste demande un compte ou l’équipe, sauf ceux qu’on fait sans être connecté', () => {
    expect(gestes.length).toBeGreaterThan(80);
    const ouverts: Record<string, string[]> = {};
    for (const { chemin, nom, texte } of gestes) if (!GARDE.test(texte)) (ouverts[chemin] ??= []).push(nom);
    for (const noms of Object.values(ouverts)) noms.sort();
    expect(ouverts).toEqual(SANS_COMPTE);
  });

  it('un geste fait sans compte compte ses tentatives', () => {
    for (const { chemin, nom, texte } of gestes) {
      if (!SANS_COMPTE[chemin]?.includes(nom) || nom === 'seDeconnecter') continue;
      expect(texte, `${chemin} : ${nom}`).toMatch(/\bautoriser\(/);
    }
  });
});

describe('pages', () => {
  it('une page de l’équipe renvoie à la connexion, et n’existe pas pour les autres', () => {
    const pages = fichiers('app/administration', /^page\.tsx$/);
    expect(pages.length).toBeGreaterThan(15);
    for (const page of pages) {
      const source = lire(page);
      expect(source, page).toMatch(/usagerCourant\(\)/);
      expect(source, page).toMatch(/redirect\(['"`]\/compte\/connexion\?suite=/);
      expect(source, page).toMatch(/estAdmin\) notFound\(\)/);
      expect(source, page).toMatch(/index: false/);
    }
  });

  it('une page de Mon espace demande un compte et ne s’indexe pas', () => {
    const pages = fichiers('app/mon-espace', /^page\.tsx$/);
    expect(pages.length).toBeGreaterThan(20);
    for (const page of pages) {
      const source = lire(page);
      expect(source, page).toMatch(/await exigerUsager\(/);
      expect(source, page).toMatch(/index: false/);
    }
  });
});

describe('adresses de l’API', () => {
  /** Ce qui protège chaque adresse. Une adresse nouvelle doit dire ici ce qui la garde. */
  const ADRESSES: Record<string, 'publique' | 'session' | 'signature' | 'session-post'> = {
    'app/api/challenges/[slug]/moi/route.ts': 'session',
    'app/api/challenges/[slug]/progression/route.ts': 'publique',
    'app/api/challenges/[slug]/route.ts': 'publique',
    'app/api/challenges/route.ts': 'publique',
    'app/api/clubs/[slug]/evenements/route.ts': 'publique',
    'app/api/integrations/[fournisseur]/webhook/route.ts': 'signature',
    'app/api/integrations/coros/oauth/route.ts': 'session',
    'app/api/integrations/coros/rappel/route.ts': 'publique',
    'app/api/integrations/coros/webhook/route.ts': 'signature',
    'app/api/integrations/garmin/oauth/route.ts': 'session',
    'app/api/integrations/garmin/rappel/route.ts': 'publique',
    'app/api/integrations/garmin/webhook/route.ts': 'signature',
    'app/api/recaps/[periode]/route.ts': 'session',
    'app/api/rapport-charge-volume/route.ts': 'session-post',
    'app/api/sante/route.ts': 'publique',
    'app/api/shopify/webhook/route.ts': 'signature',
    'app/api/stripe/webhook/route.ts': 'signature',
  };

  it('chacune a sa protection : publique et en lecture seule, session, ou message signé', () => {
    expect(fichiers('app/api', /^route\.tsx?$/)).toEqual(Object.keys(ADRESSES).sort());
    for (const [chemin, garde] of Object.entries(ADRESSES)) {
      const source = lire(chemin);
      const methodes = [...source.matchAll(/^export async function ([A-Z]+)/gm)].map(([, methode]) => methode);
      expect(methodes, chemin).toEqual([garde === 'signature' || garde === 'session-post' ? 'POST' : 'GET']);
      if (garde === 'session') expect(source, chemin).toMatch(/refuser\('connexion', 401\)/);
      if (garde === 'signature') expect(source, chemin).toMatch(/signature/i);
      if (garde === 'session-post') {
        expect(source, chemin).toMatch(/await usagerCourant\(\)/);
        expect(source, chemin).toMatch(/erreur\('connexion', 401\)/);
        expect(source, chemin).toMatch(/headers.get\('origin'\) !== origine/);
        expect(source, chemin).toMatch(/headers.get\('sec-fetch-site'\) !== 'same-origin'/);
        expect(source, chemin).toMatch(/'Cache-Control': 'private, no-store'/);
        expect(source, chemin).toMatch(/if \(!rapportsEssaiActifs\(\)\) return erreur\('indisponible', 404\)/);
      }
    }
  });
});

/** Tout ce qui peut entrer dans une ligne du journal du serveur, hors messages de réglage au démarrage. */
const AU_JOURNAL = [
  'bilan.annules',
  'bilan.echecs',
  'bilan.envoyes',
  'bilan.reportes',
  'code',
  'courriel.modele',
  'delai / 60_000',
  // Connexion à PostgreSQL perdue au repos : le message du pilote, sans requête.
  'erreur.message',
  // Identifiant interne et date d'un compte supprimé, pour réappliquer la suppression (docs/sauvegardes.md).
  'evenement',
  // Mode console : domaine du destinataire, sujet et taille.
  'ligne',
  'natureDe(erreur)',
  'nom',
  'nombre',
  'resumer(erreur)',
  'stockage.type',
  'tentatives',
];

describe('journal du serveur', () => {
  /** Texte d'un appel, parenthèses comprises jusqu'à la fermante. */
  const appel = (source: string, debut: number) => {
    let ouvertes = 1;
    let fin = debut;
    while (ouvertes > 0 && fin < source.length) {
      if (source[fin] === '(') ouvertes++;
      if (source[fin] === ')') ouvertes--;
      fin++;
    }
    return source.slice(debut, fin - 1);
  };

  it('ne reçoit que des états, des nombres et la nature d’une erreur', () => {
    const valeurs = new Set<string>();
    const sources = ['lib', 'app'].flatMap((dossier) => fichiers(dossier, /\.tsx?$/));
    for (const chemin of sources.filter((chemin) => chemin !== 'lib/serveur/demarrage.ts')) {
      const source = lire(chemin);
      for (const trouve of source.matchAll(/\b(?:console|journal)\b\)?\??\.(?:debug|info|log|warn|error)\(/g)) {
        const texte = appel(source, trouve.index + trouve[0].length);
        const citees = [...texte.matchAll(/\$\{([^}]*)\}/g)].flatMap(([, valeur]) => (valeur ? [valeur] : []));
        const directe = /^\s*(?:ligneSuppression\()?(\w+)\)?\s*$/.exec(texte)?.[1];
        for (const valeur of directe ? [directe] : citees) valeurs.add(valeur);
      }
    }
    expect([...valeurs].sort()).toEqual(AU_JOURNAL);
  });
});
