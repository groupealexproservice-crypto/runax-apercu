import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import { REGLES_CONCOURS_PAR_DEFAUT } from '@/lib/domain/concours';
import { ACCORD_DEMANDE } from '@/lib/domain/partenaires';
import type { Locale } from '@/lib/i18n/locales';
import type { CarteCampagne } from '@/lib/serveur/campagnes';
import type {
  EspaceDeMarque,
  LotPublic,
  MarquePublique,
  OffrePublique,
  PartenariatDeMarque,
  PartenairesDuChallenge,
} from '@/lib/serveur/partenaires';
import type { UsagerConnecte } from '@/lib/serveur/vue';
import { fil, liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Partenaires rendus par le serveur dans chaque langue : page publique et sa demande, marques, codes et lots d'un
 * challenge, espace d'une marque et sa carte dans Mon espace. Un nombre trop petit ne s'affiche pas, un exemple se dit
 * exemple, et rien n'annonce un lot qui n'existe pas. Données et actions simulées ; règles du serveur dans
 * tests/partages/partenaires-serveur.ts, réponses des actions dans tests/unit/actions-partenaires.test.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  compte: null as UsagerConnecte | null,
  formulaires: {} as Record<string, EtatForm>,
  catalogue: [] as CarteCampagne[],
  marques: [] as MarquePublique[],
  espaces: [] as EspaceDeMarque[],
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
}));
vi.mock('@/lib/i18n/serveur', async () => {
  const { cibleDuLien } = await import('@/lib/i18n/pages');
  return {
    langueDeLaRequete: async () => etat.langue,
    adresseDansLaLangue: async (href: string) => cibleDuLien(etat.langue, href).href,
  };
});
vi.mock('@/lib/serveur/vue', () => ({
  exigerUsager: async (suite: string) => {
    if (etat.compte) return etat.compte;
    throw new Error(`connexion, puis ${suite}`);
  },
}));
vi.mock('@/lib/serveur/campagnes', () => ({ catalogueCampagnes: async () => etat.catalogue }));
vi.mock('@/lib/serveur/partenaires', () => ({
  pagePartenaires: async () => ({ marques: etat.marques }),
  espacePartenaire: async () => etat.espaces,
}));
vi.mock('@/lib/actions/partenaires', () =>
  Object.fromEntries(
    ['demanderPartenariat', 'lireMonCode', 'confirmerDisponibilite', 'enregistrerUtilisations'].map((nom) => [
      nom,
      Object.defineProperty(async () => ({}), 'name', { value: nom }),
    ]),
  ),
);

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { SoutiensDuChallenge } = await import('@/components/partenaires/SoutiensDuChallenge');
const { CartePartenaireEspace } = await import('@/components/partenaires/CartePartenaireEspace');
const pagePublique = await import('@/app/partenaires/page');
const pageEspace = await import('@/app/mon-espace/partenaire/page');

const LANGUES = ['fr', 'en'] as const;

async function rendre(langue: Locale, page: () => Promise<ReactNode> | ReactNode): Promise<string> {
  etat.langue = langue;
  const contenu = await page();
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu)).replace(
    /[\u00a0\u202f]/g,
    ' ',
  );
}
const dit = (html: string) => {
  const tout = textes(html).join(' ').replace(/\s+/g, ' ');
  return (phrase: string) => tout.includes(phrase);
};
const parties = (html: string) => [...html.matchAll(/<h2 id="[^"]+"[^>]*>([^<]+)<\/h2>/g)].map(([, titre]) => titre);
const boutons = (html: string) =>
  [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].map(
    ([, attributs = '', texte = '']) => /aria-label="([^"]*)"/.exec(attributs)?.[1] ?? texte,
  );

const COMPTE: UsagerConnecte = {
  id: 'compte-test',
  pseudo: 'test-marque',
  pseudoNormalise: 'test-marque',
  courriel: 'marque@example.test',
  estAdmin: false,
  politiqueAJour: true,
  adresseConfirmee: true,
};
const CARTE: CarteCampagne = {
  id: 'c1',
  slug: 'hiver',
  statut: 'publiee',
  phase: 'en-cours',
  demonstration: false,
  titreFr: 'TITRE-1',
  titreEn: 'TITLE-1',
  accrocheFr: 'ACCROCHE-1',
  accrocheEn: 'TAGLINE-1',
  debut: '2026-12-01',
  fin: '2026-12-31',
  fuseau: 'America/Montreal',
  objectifM: 2_000_000,
  total: null,
};

beforeEach(() => {
  etat.compte = COMPTE;
  etat.formulaires = {};
  etat.catalogue = [];
  etat.marques = [];
  etat.espaces = [];
});

describe('page publique des partenaires', () => {
  const ouvrir = () => pagePublique.default();

  it('dit les conditions avant de parler d’elle, et n’invente aucune marque', async () => {
    const fr = await rendre('fr', ouvrir);
    const contient = dit(fr);
    expect(parties(fr)).toEqual([
      'Ce qu’un partenaire ne change pas',
      'Ce qu’il reçoit',
      'Challenges à soutenir',
      'Partenaires actuels',
      'Écrire à l’équipe',
    ]);
    expect(contient('Un partenaire lit des totaux, à partir de 5 personnes.')).toBe(true);
    expect(contient('Aucune marque ne soutient de challenge pour l’instant.')).toBe(true);
    expect(contient('Aucun challenge n’est ouvert pour l’instant.')).toBe(true);
    // Le premier bouton mène au formulaire, plus bas dans la page.
    expect(fr).toMatch(/<a [^>]*href="#demande"[^>]*>Écrire à l’équipe<\/a>/);
    expect(fr).toContain('id="demande"');
    const en = await rendre('en', ouvrir);
    verifierAnglais(en);
    expect(dit(en)('No brand supports a challenge at the moment.')).toBe(true);
    expect(fil(en)).toEqual(['Home', 'Partners']);
  });

  it('montre les challenges ouverts ou à venir, jamais un challenge terminé', async () => {
    etat.catalogue = [
      CARTE,
      { ...CARTE, id: 'c2', slug: 'printemps', titreFr: 'TITRE-2', phase: 'a-venir' },
      { ...CARTE, id: 'c3', slug: 'automne', titreFr: 'TITRE-3', phase: 'terminee' },
    ];
    const html = await rendre('fr', ouvrir);
    expect(liens(html)).toEqual(expect.arrayContaining(['/challenges/hiver', '/challenges/printemps']));
    expect(dit(html)('TITRE-3')).toBe(false);
  });

  it('nomme une marque avec le challenge qu’elle soutient ; son lien dit qu’il est commercial', async () => {
    etat.marques = [
      {
        id: 'm1',
        nom: 'MARQUE-1',
        site: 'https://marque.example.test/',
        presentationFr: 'PRESENTATION-FR',
        presentationEn: 'PRESENTATION-EN',
        challenges: [{ slug: 'hiver', titreFr: 'TITRE-1', titreEn: 'TITLE-1' }],
      },
      {
        id: 'm2',
        nom: 'MARQUE-2',
        site: null,
        presentationFr: '',
        presentationEn: '',
        challenges: [{ slug: 'hiver', titreFr: 'TITRE-1', titreEn: 'TITLE-1' }],
      },
    ];
    const fr = await rendre('fr', ouvrir);
    expect(dit(fr)('MARQUE-1 PRESENTATION-FR')).toBe(true);
    expect([...fr.matchAll(/<a [^>]*href="https:[^>]*>/g)].map(([balise]) => balise)).toEqual([
      expect.stringContaining('rel="sponsored noopener"'),
    ]);
    const en = await rendre('en', ouvrir);
    verifierAnglais(en);
    expect(dit(en)('PRESENTATION-EN')).toBe(true);
    expect(liens(en)).toContain('/en/challenges/hiver');
  });

  it('la demande fait lire l’accord avant l’envoi, dans chaque langue, et mène à la politique', async () => {
    for (const langue of LANGUES) {
      const html = await rendre(langue, ouvrir);
      expect(dit(html)(ACCORD_DEMANDE.textes[langue].replaceAll('\u00a0', ' ')), langue).toBe(true);
      for (const nom of ['entreprise', 'nom', 'courriel', 'message', 'accord']) {
        expect(html, `${langue} ${nom}`).toMatch(new RegExp(`<(?:input|textarea)[^>]* name="${nom}"`));
      }
      expect(html).not.toMatch(/name="accord"[^>]*checked/);
      expect(liens(html)).toContain(`${langue === 'en' ? '/en' : ''}/legal/confidentialite`);
    }
    etat.formulaires.demanderPartenariat = {
      message: 'À corriger.',
      erreurs: { courriel: 'ERREUR-COURRIEL' },
      valeurs: { entreprise: 'ENTREPRISE', courriel: 'contact', accord: 'on' },
    };
    const refusee = await rendre('fr', ouvrir);
    expect(refusee).toContain('value="ENTREPRISE"');
    expect(refusee).toContain('ERREUR-COURRIEL');
    expect(refusee).toMatch(/name="accord"[^>]*checked|checked[^>]*name="accord"/);
  });
});

const SOUTIENS: PartenairesDuChallenge = {
  partenaires: [
    {
      id: 'm1',
      nom: 'MARQUE-1',
      site: 'https://marque.example.test/',
      demonstration: false,
      texteFr: 'TEXTE-FR',
      texteEn: 'TEXTE-EN',
    },
  ],
  avantages: [],
  lots: [],
  regles: null,
};
const CODE: OffrePublique = {
  id: 'a1',
  marque: 'MARQUE-1',
  titreFr: 'CODE-FR',
  titreEn: 'CODE-EN',
  conditionsFr: 'CONDITIONS-FR',
  conditionsEn: 'CONDITIONS-EN',
  debut: '2026-12-08',
  fin: '2026-12-31',
  phase: 'ouvert',
  acces: 'inscrits',
  code: null,
  peutLire: false,
};
const LOT: LotPublic = {
  id: 'l1',
  marque: 'MARQUE-1',
  semaine: 1,
  titreFr: 'LOT-FR',
  titreEn: 'LOT-EN',
  detailsFr: 'DETAILS-FR',
  detailsEn: 'DETAILS-EN',
  quantite: 2,
  valeurCents: 4999,
};

describe('partenaires d’un challenge', () => {
  const montrer = (
    langue: Locale,
    soutiens: Partial<PartenairesDuChallenge> = {},
    { demonstration = false, inscrit = false } = {},
  ) =>
    rendre(langue, () =>
      createElement(SoutiensDuChallenge, {
        challenge: { slug: 'hiver', demonstration },
        soutiens: { ...SOUTIENS, ...soutiens },
        inscrit,
        langue,
        territoires: [],
      }),
    );

  it('sans partenaire, rien ne s’affiche', async () => {
    expect(await montrer('fr', { partenaires: [] })).toBe('');
  });

  it('dit que la mention est commerciale, et ce que la marque lit', async () => {
    const fr = await montrer('fr');
    expect(parties(fr)).toEqual(['Avec leur soutien']);
    expect(dit(fr)('Partenariat commercial')).toBe(true);
    expect(dit(fr)('jamais un nom')).toBe(true);
    expect(dit(fr)('MARQUE-1 TEXTE-FR')).toBe(true);
    expect(fr).toContain('rel="sponsored noopener"');
    const en = await montrer('en');
    verifierAnglais(en);
    expect(dit(en)('TEXTE-EN')).toBe(true);
  });

  it('un code se demande par un geste, se lit ensuite, et dit sinon ce qui manque', async () => {
    const lisible = await montrer('fr', { avantages: [{ ...CODE, peutLire: true }] }, { inscrit: true });
    expect(boutons(lisible)).toEqual(['Lire mon code (CODE-FR)']);
    expect(dit(lisible)('Valable du 8 au 31 décembre 2026')).toBe(true);

    const lu = await montrer('fr', { avantages: [{ ...CODE, code: 'ESSAI-10' }] }, { inscrit: true });
    expect(lu).toContain('ESSAI-10');
    expect(boutons(lu)).toEqual(['Copier le code']);

    const visiteur = await montrer('fr', { avantages: [CODE] });
    expect(boutons(visiteur)).toEqual([]);
    expect(dit(visiteur)('Rejoignez le challenge pour lire ce code.')).toBe(true);

    const attente = { ...CODE, acces: 'sortie-comptee' as const };
    const inscrit = await montrer('fr', { avantages: [attente] }, { inscrit: true });
    expect(dit(inscrit)('Ce code s’ouvre avec votre première sortie comptée')).toBe(true);

    const phases = await montrer('en', {
      avantages: [
        { ...CODE, phase: 'a-venir' },
        { ...CODE, id: 'a2', phase: 'fini' },
      ],
    });
    verifierAnglais(phases);
    expect(dit(phases)('Opens on December 8, 2026')).toBe(true);
    expect(dit(phases)('Over since December 31, 2026')).toBe(true);
    expect(dit(phases)('Join the challenge to read this code.')).toBe(false);
  });

  it('les lots d’un concours ouvert se lisent par tirage, avec leurs règles', async () => {
    const lots = [LOT, { ...LOT, id: 'l2', semaine: 0, quantite: 1, valeurCents: null }];
    const fr = await montrer('fr', { lots, regles: { ...REGLES_CONCOURS_PAR_DEFAUT, territoires: ['CA-QC'] } });
    const contient = dit(fr);
    expect(parties(fr)).toEqual(['Avec leur soutien', 'Lots']);
    expect(contient('Semaine 1 LOT-FR 2 lots. Valeur de 49,99 $ chacun. Offert par MARQUE-1')).toBe(true);
    expect(contient('Tirage final LOT-FR 1 lot. Offert par MARQUE-1')).toBe(true);
    expect(contient('Une chance par personne et par tirage')).toBe(true);
    const en = await montrer('en', { lots, regles: REGLES_CONCOURS_PAR_DEFAUT });
    verifierAnglais(en);
    expect(dit(en)('Worth CA$49.99 each')).toBe(true);
  });

  it('un exemple dit que sa marque et ses lots n’existent pas, et qu’il n’y a rien à gagner', async () => {
    const partenaires = SOUTIENS.partenaires.map((p) => ({ ...p, demonstration: true }));
    const html = await montrer('fr', { partenaires, lots: [LOT] }, { demonstration: true });
    expect(dit(html)('Marque d’exemple : elle n’existe pas.')).toBe(true);
    expect(dit(html)('Exemple : ces lots n’existent pas, et il n’y a rien à gagner.')).toBe(true);
    expect(dit(html)('Partenariat commercial')).toBe(false);
  });
});

const PARTENARIAT: PartenariatDeMarque = {
  id: 'p1',
  statut: 'approuve',
  texteFr: 'TEXTE-FR',
  texteEn: 'TEXTE-EN',
  brief: 'CONVENU-1\nCONVENU-2',
  challenge: {
    slug: 'hiver',
    titreFr: 'TITRE-1',
    titreEn: 'TITLE-1',
    debut: '2026-12-01',
    fin: '2026-12-31',
    publie: true,
  },
  chiffres: { inscrits: 42, actifs: null, sorties: null, metres: null },
  semaines: [
    { numero: 1, debut: '2026-12-01', fin: '2026-12-06', validees: 12 },
    { numero: 2, debut: '2026-12-07', fin: '2026-12-13', validees: null },
  ],
  lots: [
    {
      ...LOT,
      partenariatId: 'p1',
      confirmeLe: null,
      confirmePar: null,
      creeLe: '2026-12-01T15:00:00.000Z',
      modifieLe: '2026-12-01T15:00:00.000Z',
    },
  ],
  avantages: [
    {
      id: 'a1',
      partenariatId: 'p1',
      titreFr: 'CODE-FR',
      titreEn: 'CODE-EN',
      conditionsFr: 'CONDITIONS-FR',
      conditionsEn: 'CONDITIONS-EN',
      code: 'ESSAI-10',
      debut: '2026-12-08',
      fin: '2026-12-31',
      acces: 'inscrits',
      confirmeLe: '2026-12-05T15:00:00.000Z',
      confirmePar: 'marque',
      utilisations: null,
      utilisationsLe: null,
      creeLe: '2026-12-01T15:00:00.000Z',
      modifieLe: '2026-12-01T15:00:00.000Z',
      phase: 'ouvert',
      remis: null,
    },
  ],
};
const ESPACE: EspaceDeMarque = {
  id: 'm1',
  nom: 'MARQUE-1',
  site: null,
  demonstration: false,
  accordLe: '2026-12-01',
  partenariats: [PARTENARIAT],
};

describe('espace partenaire', () => {
  const ouvrir = () => pageEspace.default();

  it('demande un compte ; sans marque ouverte, il dit comment y accéder', async () => {
    etat.compte = null;
    await expect(rendre('fr', ouvrir)).rejects.toThrow('connexion, puis /mon-espace/partenaire');
    etat.compte = COMPTE;
    for (const langue of LANGUES) {
      const html = await rendre(langue, ouvrir);
      expect(liens(html), langue).toContain(`${langue === 'en' ? '/en' : ''}/partenaires`);
      expect(boutons(html), langue).toEqual([]);
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('montre des totaux ; sous le seuil, elle le dit au lieu d’un nombre ; les visites ne sont pas mesurées', async () => {
    etat.espaces = [ESPACE];
    const fr = await rendre('fr', ouvrir);
    const contient = dit(fr);
    expect(contient('Accord signé le 1er décembre 2026')).toBe(true);
    expect(contient('Personnes inscrites 42')).toBe(true);
    expect(contient('Avec une sortie comptée Moins de 5')).toBe(true);
    expect(contient('Sorties comptées Pas encore assez de personnes')).toBe(true);
    expect(contient('Visites de la page Non mesurées')).toBe(true);
    expect(contient('Semaine 1, du 1er au 6 décembre 2026 12')).toBe(true);
    expect(contient('Semaine 2, du 7 au 13 décembre 2026 Moins de 5')).toBe(true);
    expect(fr).toContain('CONVENU-1\nCONVENU-2');
    const en = await rendre('en', ouvrir);
    verifierAnglais(en);
    expect(dit(en)('Runs that count Not enough people yet')).toBe(true);
    expect(dit(en)('TEXTE-EN')).toBe(true);
  });

  it('elle confirme ses lots et ses codes, et donne le nombre d’utilisations', async () => {
    etat.espaces = [ESPACE];
    const html = await rendre('fr', ouvrir);
    expect(boutons(html)).toEqual([
      'Confirmer qu’il est disponible (LOT-FR)',
      'Retirer la confirmation (CODE-FR)',
      'Enregistrer (CODE-FR)',
    ]);
    expect(dit(html)('À confirmer')).toBe(true);
    expect(dit(html)('Confirmé par votre marque le 5 décembre 2026')).toBe(true);
    expect(dit(html)('Codes lus Moins de 5')).toBe(true);
    expect(html).toMatch(/<input[^>]* name="utilisations"/);
  });

  it('un challenge encore privé n’a pas de lien ; une marque sans challenge le dit', async () => {
    const brouillon = {
      ...PARTENARIAT,
      statut: 'propose' as const,
      texteFr: '',
      brief: '',
      challenge: { ...PARTENARIAT.challenge, publie: false },
      semaines: [],
      lots: [],
      avantages: [],
    };
    etat.espaces = [
      { ...ESPACE, partenariats: [brouillon] },
      { ...ESPACE, id: 'm2', nom: 'MARQUE-2', demonstration: true, partenariats: [] },
    ];
    const html = await rendre('fr', ouvrir);
    expect(liens(html)).not.toContain('/challenges/hiver');
    expect(dit(html)('En préparation : rien ne s’affiche encore.')).toBe(true);
    expect(dit(html)('Aucun lot pour ce challenge.')).toBe(true);
    expect(dit(html)('Aucun challenge n’est encore relié à cette marque.')).toBe(true);
    expect(dit(html)('Exemple')).toBe(true);
    expect(html).not.toContain('<table');
  });

  it('dans Mon espace, la carte n’existe que pour une personne qui a cet accès', async () => {
    const carte = (langue: Locale) => rendre(langue, () => CartePartenaireEspace({ usagerId: 'ana', langue }));
    expect(await carte('fr')).toBe('');
    etat.espaces = [ESPACE];
    expect(liens(await carte('fr'))).toEqual(['/mon-espace/partenaire']);
    const en = await carte('en');
    verifierAnglais(en);
    expect(liens(en)).toEqual(['/en/mon-espace/partenaire']);
  });
});
