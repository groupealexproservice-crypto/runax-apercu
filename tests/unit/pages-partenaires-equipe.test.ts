import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import { REGLES_CONCOURS_PAR_DEFAUT } from '@/lib/domain/concours';
import type { FicheConcours, TirageDuConcours, TirageLu } from '@/lib/serveur/concours';
import type { FicheMarque, FichePartenariat, LigneMarque } from '@/lib/serveur/partenaires';
import type { DemandePartenariatStockee, LotStocke } from '@/lib/serveur/modele-decrit';
import { liens, textes } from '../partages/pages-rendues';

/**
 * Pages de l'équipe pour les partenaires, en français : la liste des marques et des demandes, la fiche d'une marque, et le
 * concours d'un challenge. Le compte, les données et les actions sont simulés ; les règles du serveur sont dans
 * tests/partages/partenaires-serveur.ts et concours-serveur.ts, les gestes dans tests/unit/actions-partenaires.test.ts.
 */
const etat = vi.hoisted(() => ({
  compte: { id: 'equipe', estAdmin: true } as { id: string; estAdmin: boolean } | null,
  formulaires: {} as Record<string, EtatForm>,
  liste: { marques: [] as LigneMarque[], demandes: [] as DemandePartenariatStockee[] },
  fiche: null as FicheMarque | null,
  concours: null as FicheConcours | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return {
    ...react,
    useActionState: (action: { name: string }) => [etat.formulaires[action.name] ?? {}, action, false],
  };
});
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  notFound: () => {
    throw new Error('page introuvable');
  },
  redirect: (adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  },
}));
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.compte,
  vueDe: (compte: { id: string; estAdmin: boolean }) => ({ usagerId: compte.id, estAdmin: compte.estAdmin }),
}));
vi.mock('@/lib/serveur/partenaires', () => ({
  marquesPourEquipe: async () => etat.liste,
  marquePourEquipe: async (_vue: unknown, id: string) => (etat.fiche?.id === id ? etat.fiche : null),
  nomsDesManques: (manques: readonly string[]) => manques.join(' et '),
}));
vi.mock('@/lib/serveur/concours', () => ({
  concoursPourEquipe: async (_vue: unknown, id: string) => (etat.concours?.campagne.id === id ? etat.concours : null),
  nomDuManque: (manque: string) => `le manque ${manque}`,
}));
const actions = vi.hoisted(
  () =>
    (...noms: string[]) =>
      Object.fromEntries(noms.map((nom) => [nom, Object.defineProperty(async () => ({}), 'name', { value: nom })])),
);
vi.mock('@/lib/actions/partenaires-equipe', () =>
  actions(
    'enregistrerMarque',
    'enregistrerAccord',
    'enregistrerPartenariat',
    'enregistrerLotDeMarque',
    'enregistrerCodeDeMarque',
    'gererMarque',
    'gererDemande',
  ),
);
vi.mock('@/lib/actions/concours-equipe', () =>
  actions('enregistrerReglesConcours', 'enregistrerValidation', 'gererConcours', 'suivrePersonne'),
);

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const liste = await import('@/app/administration/partenaires/page');
const fiche = await import('@/app/administration/partenaires/[id]/page');
const concours = await import('@/app/administration/challenges/[id]/concours/page');

async function rendre(page: () => Promise<ReactNode>): Promise<string> {
  const contenu = await page();
  return renderToStaticMarkup(
    createElement(FournisseurLangue, { langue: 'fr', langues: ['fr', 'en'] }, contenu),
  ).replace(/[\u00a0\u202f]/g, ' ');
}
const avec = (avis?: string) => Promise.resolve(avis ? { avis } : {});
const rendreListe = () => rendre(() => liste.default());
const rendreFiche = (avis?: string) =>
  rendre(() => fiche.default({ params: Promise.resolve({ id: 'm1' }), searchParams: avec(avis) }));
const rendreConcours = (avis?: string) =>
  rendre(() => concours.default({ params: Promise.resolve({ id: 'c1' }), searchParams: avec(avis) }));

const dit = (html: string) => {
  const tout = textes(html).join(' ').replace(/\s+/g, ' ');
  return (phrase: string) => tout.includes(phrase);
};
/** Balise d'un champ, par son nom ; undefined si la page ne le demande pas. */
const champ = (html: string, nom: string) =>
  new RegExp(`<(?:input|select|textarea)[^>]* name="${nom}"[^>]*>`).exec(html)?.[0];
const valeurDe = (html: string, nom: string) => /value="([^"]*)"/.exec(champ(html, nom) ?? '')?.[1];
/** Gestes proposés, dans l'ordre de la page. */
const gestes = (html: string) =>
  [...html.matchAll(/<(?:button|input)[^>]*>/g)]
    .filter(([balise]) => balise.includes('name="geste"'))
    .map(([balise]) => /value="([^"]+)"/.exec(balise)?.[1]);
const parties = (html: string) => [...html.matchAll(/<h2 id="[^"]+"[^>]*>([^<]+)<\/h2>/g)].map(([, titre]) => titre);

const DATES = { creeLe: '2026-12-01T15:00:00.000Z', modifieLe: '2026-12-02T15:00:00.000Z' };
const PROSPECT: FicheMarque = {
  id: 'm1',
  nom: 'Marque d’essai',
  site: 'https://marque.example.test/',
  presentationFr: 'Présentation.',
  presentationEn: 'Presentation.',
  statut: 'prospect',
  demonstration: false,
  accordLe: null,
  accordReference: null,
  termineeLe: null,
  ...DATES,
  acces: [],
  partenariats: [],
  campagnesLibres: [{ id: 'c1', titreFr: 'Hiver ensemble', statut: 'publiee' }],
};
const LOT: LotStocke = {
  id: 'l1',
  partenariatId: 'p1',
  titreFr: 'Sac d’essai',
  titreEn: 'Trial bag',
  detailsFr: 'Taille unique.',
  detailsEn: 'One size.',
  quantite: 2,
  valeurCents: 4999,
  semaine: 1,
  confirmeLe: null,
  confirmePar: null,
  ...DATES,
};
const PARTENARIAT: FichePartenariat = {
  id: 'p1',
  marqueId: 'm1',
  campagneId: 'c1',
  statut: 'propose',
  texteFr: 'Elle soutient ce challenge.',
  texteEn: 'It supports this challenge.',
  brief: 'Bannière au départ.',
  approuveLe: null,
  ...DATES,
  campagne: {
    id: 'c1',
    slug: 'hiver',
    titreFr: 'Hiver ensemble',
    statut: 'publiee',
    debut: '2026-12-01',
    fin: '2026-12-13',
  },
  semaines: [
    { numero: 1, debut: '2026-12-01', fin: '2026-12-06' },
    { numero: 2, debut: '2026-12-07', fin: '2026-12-13' },
  ],
  manques: [],
  lots: [LOT],
  avantages: [
    {
      id: 'a1',
      partenariatId: 'p1',
      titreFr: 'Dix pour cent',
      titreEn: 'Ten per cent',
      conditionsFr: 'Une fois.',
      conditionsEn: 'Once.',
      code: 'ESSAI-10',
      debut: '2026-12-08',
      fin: '2026-12-31',
      acces: 'inscrits',
      confirmeLe: '2026-12-05T15:00:00.000Z',
      confirmePar: 'equipe',
      utilisations: 4,
      utilisationsLe: '2026-12-09T15:00:00.000Z',
      ...DATES,
      remis: 7,
    },
  ],
};
const ACTIVE: FicheMarque = {
  ...PROSPECT,
  statut: 'active',
  accordLe: '2026-12-01',
  accordReference: 'Dossier no 1',
  acces: [{ usagerId: 'u-bo', pseudo: 'test-bo', ouvertLe: '2026-12-03T15:00:00.000Z' }],
  partenariats: [PARTENARIAT],
  campagnesLibres: [],
};
const DEMANDE: DemandePartenariatStockee = {
  id: 'd1',
  entreprise: 'Entreprise d’essai',
  nom: 'Personne d’essai',
  courriel: 'contact@example.test',
  message: 'Première ligne.\nDeuxième ligne.',
  langue: 'en',
  accordVersion: '2026-12-24',
  statut: 'nouvelle',
  recueLe: '2026-12-09T15:00:00.000Z',
  traiteeLe: null,
};

beforeEach(() => {
  etat.compte = { id: 'equipe', estAdmin: true };
  etat.formulaires = {};
  etat.liste = { marques: [], demandes: [] };
  etat.fiche = PROSPECT;
  etat.concours = null;
});

describe('accès', () => {
  it('sans connexion, la connexion ; hors de l’équipe, la page n’existe pas', async () => {
    const pages: [() => Promise<string>, string][] = [
      [rendreListe, '/administration/partenaires'],
      [rendreFiche, '/administration/partenaires/m1'],
      [rendreConcours, '/administration/challenges/c1/concours'],
    ];
    for (const [page, adresse] of pages) {
      etat.compte = null;
      await expect(page()).rejects.toThrow(`redirection vers /compte/connexion?suite=${adresse}`);
      etat.compte = { id: 'ana', estAdmin: false };
      await expect(page()).rejects.toThrow('page introuvable');
    }
    etat.compte = { id: 'equipe', estAdmin: true };
    etat.fiche = null;
    await expect(rendreFiche()).rejects.toThrow('page introuvable');
    await expect(rendreConcours()).rejects.toThrow('page introuvable');
  });
});

describe('liste des marques et des demandes', () => {
  it('vide, elle permet de préparer une fiche et dit qu’aucune demande n’attend', async () => {
    const html = await rendreListe();
    expect(dit(html)('Aucune marque pour l’instant.')).toBe(true);
    expect(dit(html)('Aucune demande reçue.')).toBe(true);
    expect(html).not.toContain('<table');
    for (const nom of ['nom', 'site', 'presentationFr', 'presentationEn', 'demonstration']) {
      expect(champ(html, nom), nom).toBeDefined();
    }
    expect(champ(html, 'demonstration')).not.toContain('checked');
  });

  it('dit où en est chaque marque, et signale un exemple', async () => {
    etat.liste.marques = [
      { ...ACTIVE, challenges: ['Hiver ensemble'], acces: 2 },
      { ...ACTIVE, id: 'm2', nom: 'Autre', statut: 'prospect', demonstration: true, challenges: [], acces: 0 },
      { ...ACTIVE, id: 'm3', nom: 'Ancienne', statut: 'terminee', challenges: [], acces: 0 },
    ];
    const html = await rendreListe();
    const contient = dit(html);
    expect(contient('Marque d’essai Accord signé Hiver ensemble 2')).toBe(true);
    expect(contient('Autre (exemple) À l’étude Aucun 0')).toBe(true);
    expect(contient('Ancienne Accord terminé')).toBe(true);
    expect(liens(html)).toEqual(expect.arrayContaining(['/administration/partenaires/m1']));
  });

  it('une demande montre qui écrit, dans quelle langue répondre, et ce qu’elle dit, tel quel', async () => {
    etat.liste.demandes = [DEMANDE, { ...DEMANDE, id: 'd2', statut: 'traitee', traiteeLe: DATES.modifieLe }];
    const html = await rendreListe();
    const contient = dit(html);
    expect(contient('Entreprise d’essai')).toBe(true);
    expect(contient('Répondre en anglais')).toBe(true);
    expect(html).toContain('href="mailto:contact@example.test"');
    expect(html).toContain('Première ligne.\nDeuxième ligne.');
    // Une demande traitée ne se traite pas deux fois, et se supprime toujours.
    expect(gestes(html)).toEqual(['traiter', 'supprimer', 'supprimer']);
  });
});

describe('fiche d’une marque', () => {
  it('à l’étude : l’accord d’abord ; ni accès ni approbation avant lui', async () => {
    etat.fiche = { ...PROSPECT, partenariats: [{ ...PARTENARIAT, manques: ['accord'], lots: [], avantages: [] }] };
    const html = await rendreFiche('creee');
    const contient = dit(html);
    expect(contient('Fiche créée.')).toBe(true);
    expect(parties(html).slice(0, 2)).toEqual(['Accord', 'Accès à l’espace partenaire']);
    expect(contient('Rien ne s’affiche au public avant un accord signé.')).toBe(true);
    expect(champ(html, 'accordLe')).toBeDefined();
    expect(contient('Un accès s’ouvre après un accord signé.')).toBe(true);
    expect(champ(html, 'pseudo')).toBeUndefined();
    expect(contient('Avant d’approuver, il manque accord.')).toBe(true);
    expect(gestes(html)).not.toContain('approuver');
    expect(gestes(html)).not.toContain('terminer');
    expect(contient('Aucun lot.')).toBe(true);
    expect(contient('Aucun code.')).toBe(true);
  });

  it('accord signé : référence, fin de l’accord en deux gestes, accès ouverts et à ouvrir', async () => {
    etat.fiche = ACTIVE;
    const html = await rendreFiche();
    const contient = dit(html);
    expect(contient('Signé le 1er décembre 2026. Référence : Dossier no 1')).toBe(true);
    expect(html).toMatch(/<details[^>]*><summary>Terminer l’accord<\/summary>/);
    expect(contient('test-bo')).toBe(true);
    expect(gestes(html)).toEqual(expect.arrayContaining(['terminer', 'fermer-acces', 'ouvrir-acces', 'approuver']));
    expect(contient('Tous les challenges ouverts sont déjà reliés')).toBe(true);
    expect(liens(html)).toEqual(
      expect.arrayContaining(['/challenges/hiver', '/administration/challenges/c1/concours']),
    );
  });

  it('un lot et un code disent s’ils sont confirmés, et par qui ; le nombre de codes lus reste chez l’équipe', async () => {
    etat.fiche = ACTIVE;
    const html = await rendreFiche();
    const contient = dit(html);
    expect(contient('Sac d’essai')).toBe(true);
    expect(contient('2 lots, 49,99 $ chacun, tirage de la semaine 1')).toBe(true);
    expect(contient('À confirmer')).toBe(true);
    expect(contient('ESSAI-10')).toBe(true);
    expect(contient('Confirmé par l’équipe le 5 décembre 2026')).toBe(true);
    expect(contient('Lu par 7 personnes')).toBe(true);
    expect(contient('Utilisé 4 fois, d’après la marque')).toBe(true);
    expect(gestes(html)).toEqual(
      expect.arrayContaining(['confirmer', 'deconfirmer', 'supprimer-lot', 'supprimer-code']),
    );
    // Chaque tirage proposé est l'une des semaines du challenge, ou le final.
    const options = [...html.matchAll(/<option value="(\d)"[^>]*>([^<]+)</g)].map(([, v, texte]) => `${v} ${texte}`);
    expect(options.slice(0, 3)).toEqual([
      '1 Semaine 1, du 1er au 6 décembre 2026',
      '2 Semaine 2, du 7 au 13 décembre 2026',
      '0 Tirage final',
    ]);
  });

  it('approuvé, le partenariat se retire en deux gestes ; terminé, l’accord peut se signer de nouveau', async () => {
    etat.fiche = {
      ...ACTIVE,
      partenariats: [{ ...PARTENARIAT, statut: 'approuve', approuveLe: '2026-12-06T15:00:00.000Z' }],
    };
    const approuve = await rendreFiche('accord');
    expect(dit(approuve)('Accord noté.')).toBe(true);
    expect(dit(approuve)('Approuvé le 6 décembre 2026')).toBe(true);
    expect(gestes(approuve)).not.toContain('approuver');
    expect(approuve).toMatch(/<details[^>]*><summary>Retirer des pages<\/summary>/);

    etat.fiche = { ...PROSPECT, statut: 'terminee', termineeLe: '2026-12-08T15:00:00.000Z', accordLe: '2026-12-01' };
    const finie = await rendreFiche('termine');
    expect(dit(finie)('Terminé le 8 décembre 2026')).toBe(true);
    expect(champ(finie, 'accordLe')).toBeDefined();
    expect(gestes(finie)).not.toContain('terminer');
  });

  it('un exemple le dit en haut de sa fiche ; sans challenge à relier, la page dit quoi faire', async () => {
    etat.fiche = { ...PROSPECT, demonstration: true, campagnesLibres: [] };
    const contient = dit(await rendreFiche());
    expect(contient('Marque d’exemple')).toBe(true);
    expect(contient('Aucun challenge d’exemple n’est ouvert.')).toBe(true);
    etat.fiche = { ...PROSPECT, campagnesLibres: [] };
    expect(dit(await rendreFiche())('Préparez d’abord un challenge.')).toBe(true);
  });

  it('un formulaire refusé garde ce qui était écrit et dit quoi corriger', async () => {
    etat.formulaires.enregistrerAccord = {
      message: 'Corrigez les champs indiqués.',
      erreurs: { accordLe: 'Écrivez la date de signature.' },
      valeurs: { accordLe: '2999-01-01', accordReference: 'Dossier' },
    };
    const html = await rendreFiche();
    expect(champ(html, 'accordLe')).toContain('aria-invalid="true"');
    expect(valeurDe(html, 'accordReference')).toBe('Dossier');
  });
});

const TIRAGE: TirageLu = {
  id: 't1',
  faitLe: '2027-01-10T15:00:00.000Z',
  candidats: 12,
  graine: 'a1b2'.repeat(16),
  empreinte: 'c3d4'.repeat(16),
  regles: REGLES_CONCOURS_PAR_DEFAUT,
  personnes: [
    {
      rang: 1,
      pseudo: 'test-ana',
      lot: 'Sac d’essai',
      statut: 'verifie',
      raison: null,
      repondreAvant: '2027-01-24',
      suites: ['accepte', 'ecarte'],
    },
    { rang: 2, pseudo: null, lot: 'Sac d’essai', statut: 'ecarte', raison: 'refus', repondreAvant: null, suites: [] },
  ],
  restants: [{ titre: 'Sac d’essai', quantite: 1 }],
};
const lignes = [{ id: 'l1', titreFr: 'Sac d’essai', marque: 'Marque d’essai', quantite: 2, confirme: true }];
const SEMAINE: TirageDuConcours = {
  semaine: 1,
  debut: '2026-12-01',
  fin: '2026-12-06',
  close: true,
  lots: lignes,
  essai: null,
  reel: null,
};
const CONCOURS: FicheConcours = {
  campagne: { id: 'c1', slug: 'hiver', titreFr: 'Hiver ensemble', statut: 'publiee', demonstration: false },
  regles: { ...REGLES_CONCOURS_PAR_DEFAUT, territoires: ['CA-QC'] },
  ouvertLe: null,
  validations: [
    {
      campagneId: 'c1',
      type: 'juridique',
      reference: 'Avis no 4',
      valideeLe: '2026-12-09T15:00:00.000Z',
      noteeParId: 'equipe',
    },
  ],
  manques: ['interrupteur', 'reglement'],
  tirages: [
    SEMAINE,
    { ...SEMAINE, semaine: 2, debut: '2026-12-07', fin: '2026-12-13', close: false },
    { ...SEMAINE, semaine: 0, debut: null, fin: null, lots: [] },
  ],
};

describe('concours d’un challenge', () => {
  beforeEach(() => {
    etat.concours = CONCOURS;
  });

  it('dit d’abord que rien n’est réel, et la liste de ce qui manque', async () => {
    const html = await rendreConcours();
    const contient = dit(html);
    expect(parties(html)).toEqual([
      'Concours réel',
      'Règles du tirage',
      'Validations écrites',
      'Semaine 1',
      'Semaine 2',
      'Tirage final',
    ]);
    expect(contient('Aucun concours réel n’est ouvert')).toBe(true);
    expect(contient('le manque interrupteur')).toBe(true);
    expect(contient('le manque reglement')).toBe(true);
    expect(gestes(html)).not.toContain('ouvrir');
    expect(gestes(html)).not.toContain('tirer');
  });

  it('les règles se lisent en phrases, telles que le public les lira, et se changent', async () => {
    const html = await rendreConcours();
    const contient = dit(html);
    expect(contient('Une chance par personne et par tirage')).toBe(true);
    expect(contient('Canada — Québec')).toBe(true);
    expect(champ(html, 'territoire-CA-QC')).toContain('checked');
    expect(champ(html, 'territoire-FR')).not.toContain('checked');
    expect(valeurDe(html, 'delaiReponseJours')).toBe('14');
  });

  it('chaque validation dit ce qu’on attend ; notée, sa référence et sa date', async () => {
    const html = await rendreConcours();
    const contient = dit(html);
    expect(contient('Avis juridique')).toBe(true);
    expect(contient('Notée le 9 décembre 2026 : Avis no 4')).toBe(true);
    expect(contient('Règlement complet')).toBe(true);
    expect([...html.matchAll(/name="reference"/g)]).toHaveLength(6);
    expect(gestes(html).filter((geste) => geste === 'retirer-validation')).toHaveLength(1);
  });

  it('un essai se lance sur une semaine close qui a un lot, jamais ailleurs', async () => {
    const html = await rendreConcours();
    const contient = dit(html);
    expect(gestes(html).filter((geste) => geste === 'simuler')).toHaveLength(1);
    expect(contient('La semaine n’est pas encore close')).toBe(true);
    expect(contient('Aucun lot pour ce tirage.')).toBe(true);
  });

  it('un essai se lit : combien de personnes, qui, et ce qui reste ; un compte supprimé n’a plus de nom', async () => {
    etat.concours = { ...CONCOURS, tirages: [{ ...SEMAINE, essai: TIRAGE }] };
    const html = await rendreConcours();
    const contient = dit(html);
    expect(contient('Essai du 10 janvier 2027')).toBe(true);
    expect(contient('12 personnes dans la liste')).toBe(true);
    expect(contient('Aucun lot n’est donné')).toBe(true);
    expect(contient('1 test-ana Sac d’essai Vérifié')).toBe(true);
    expect(contient('Réponse attendue jusqu’au 24 janvier 2027')).toBe(true);
    expect(contient('2 Compte supprimé Sac d’essai Écarté : a refusé')).toBe(true);
    expect(contient('Il reste sans gagnant : 1 × Sac d’essai')).toBe(true);
    expect(gestes(html)).toContain('verifier');
    // Seules les étapes possibles se choisissent : accepter, ou écarter avec une raison qui convient.
    const suites = [...html.matchAll(/<option value="((?:verifie|accepte|remis|ecarte)[^"]*)"/g)].map(([, v]) => v);
    expect(suites).toEqual(['accepte', 'ecarte:non-admissible', 'ecarte:refus', 'ecarte:sans-reponse']);
  });

  it('ouvert, le concours fige ses règles et permet le tirage réel, en deux gestes ; fait, il ne se refait pas', async () => {
    const reel = { ...TIRAGE, id: 't2' };
    etat.concours = {
      ...CONCOURS,
      ouvertLe: '2026-12-10T15:00:00.000Z',
      manques: [],
      tirages: [SEMAINE, { ...SEMAINE, semaine: 0, debut: null, fin: null, reel }],
    };
    const html = await rendreConcours('ouvert');
    const contient = dit(html);
    expect(contient('Concours ouvert.')).toBe(true);
    expect(contient('Ouvert depuis le 10 décembre 2026')).toBe(true);
    expect(champ(html, 'delaiReponseJours')).toBeUndefined();
    expect(html).toMatch(/<details[^>]*><summary>Tirer au sort pour de vrai<\/summary>/);
    expect(gestes(html).filter((geste) => geste === 'tirer')).toHaveLength(1);
    expect(contient('Tirage réel du 10 janvier 2027')).toBe(true);
  });

  it('quand rien ne manque, l’ouverture demande un second geste', async () => {
    etat.concours = { ...CONCOURS, manques: [] };
    const html = await rendreConcours();
    expect(html).toMatch(/<details[^>]*><summary>Ouvrir le concours<\/summary>/);
    expect(dit(html)('ses règles et ses lots ne changeront plus')).toBe(true);
    expect(gestes(html)).toContain('ouvrir');
  });

  it('un challenge d’exemple n’aura jamais de concours réel : la page ne demande aucune validation', async () => {
    etat.concours = {
      ...CONCOURS,
      campagne: { ...CONCOURS.campagne, demonstration: true },
      manques: ['demonstration', 'interrupteur'],
      validations: [],
    };
    const html = await rendreConcours();
    expect(dit(html)('Ce challenge est un exemple : seuls des essais y sont possibles.')).toBe(true);
    expect(parties(html)).not.toContain('Validations écrites');
  });
});
