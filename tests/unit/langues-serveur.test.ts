import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Langue côté serveur, plan du site et robots.txt selon les langues servies. La configuration et les en-têtes de la
 * requête sont simulés : RUNAX_LANGUES est lu au démarrage (lib/config.ts), l'en-tête est posé par le proxy.
 */
const etat = vi.hoisted(() => ({
  entetes: new Map<string, string>(),
  config: { langues: ['fr'] as string[], indexable: true, siteUrl: 'https://runax.example.test' },
}));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => ({ get: (nom: string) => etat.entetes.get(nom) ?? null }),
}));
vi.mock('@/lib/config', () => ({ config: etat.config }));
// Déblocage d'un membre depuis Mon profil : le compte, le stockage et la redirection sont simulés.
const deblocage = vi.hoisted(() => ({ debloques: [] as [string, string][] }));
vi.mock('@/lib/serveur/vue', () => ({ usagerCourant: async () => ({ id: 'compte-test' }), vueDe: () => null }));
vi.mock('@/lib/serveur/comptes', () => ({
  bloquer: async () => undefined,
  debloquer: async (id: string, cible: string) => {
    deblocage.debloques.push([id, cible]);
  },
}));
vi.mock('@/lib/serveur/communaute', () => ({
  basculerBravo: async () => undefined,
  commenter: async () => undefined,
  signaler: async () => undefined,
  supprimerCommentaire: async () => undefined,
}));
vi.mock('@/lib/serveur/limitation', () => ({ autoriser: async () => true }));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  redirect: (adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  },
}));

// Challenges collectifs publiés, dont une démonstration.
const campagnes = vi.hoisted(() => ({ liste: [] as { slug: string; demonstration: boolean }[] }));
vi.mock('@/lib/serveur/campagnes', () => ({ catalogueCampagnes: async () => campagnes.liste }));

// Stages publiés : la vraie liste ne rend ni un brouillon, ni un stage archivé, terminé ou annulé (tests/partages/stages-serveur.ts).
const stages = vi.hoisted(() => ({ liste: [] as { slug: string }[] }));
vi.mock('@/lib/serveur/stages', () => ({ catalogueStages: async () => stages.liste }));

const { langueDeLaRequete, adresseDansLaLangue } = await import('@/lib/i18n/serveur');
const { default: sitemap } = await import('@/app/sitemap');
const { default: robots } = await import('@/app/robots');
const { CHEMINS_HORS_INDEX, estHorsIndex } = await import('@/lib/seo');
const { pagesTraduites } = await import('@/lib/i18n/pages');
const { sitePages } = await import('@/lib/navigation');
const { debloquerMembre } = await import('@/lib/actions/communaute');

const URL_SITE = etat.config.siteUrl;

beforeEach(() => {
  etat.entetes.clear();
  etat.config.langues = ['fr'];
  etat.config.indexable = true;
  campagnes.liste = [];
  stages.liste = [];
});

describe('langue de la requête', () => {
  it('le français sans en-tête, ou pour une langue non servie', async () => {
    expect(await langueDeLaRequete()).toBe('fr');
    etat.entetes.set('x-runax-langue', 'en');
    expect(await langueDeLaRequete()).toBe('fr');
    etat.entetes.set('x-runax-langue', 'de');
    etat.config.langues = ['fr', 'en'];
    expect(await langueDeLaRequete()).toBe('fr');
  });

  it('l’anglais seulement s’il est servi', async () => {
    etat.config.langues = ['fr', 'en'];
    etat.entetes.set('x-runax-langue', 'en');
    expect(await langueDeLaRequete()).toBe('en');
    expect(await adresseDansLaLangue('/')).toBe('/en');
    expect(await adresseDansLaLangue('/apprendre')).toBe('/en/apprendre');
    expect(await adresseDansLaLangue('/sante')).toBe('/en/sante');
    // Retour après la connexion (suite=/communaute) ou une action : le fil, avec son avis, la page d'une sortie et le
    // profil d'un membre suivent la langue ; la page Athlète et coach reste française.
    expect(await adresseDansLaLangue('/communaute')).toBe('/en/communaute');
    expect(await adresseDansLaLangue('/communaute?avis=membre-bloque')).toBe('/en/communaute?avis=membre-bloque');
    expect(await adresseDansLaLangue('/communaute/sorties/abc')).toBe('/en/communaute/sorties/abc');
    expect(await adresseDansLaLangue('/communaute/membres/test-membre')).toBe('/en/communaute/membres/test-membre');
    expect(await adresseDansLaLangue('/athlete-et-coach')).toBe('/athlete-et-coach');
    // Mon espace : le journal et la page d'une sortie suivent la langue (retour après une suppression, une
    // connexion).
    expect(await adresseDansLaLangue('/mon-espace/sorties')).toBe('/en/mon-espace/sorties');
    expect(await adresseDansLaLangue('/mon-espace/sorties/abc')).toBe('/en/mon-espace/sorties/abc');
    expect(await adresseDansLaLangue('/compte/connexion?suite=/mon-espace/sorties')).toBe(
      '/en/compte/connexion?suite=/mon-espace/sorties',
    );
    // De la deuxième à la cinquième partie : profil, connexions, sécurité, confidentialité, « Mes plans », « Mon
    // coaching », modération et espace coach suivent la langue, avec l'avis de leur requête.
    expect(await adresseDansLaLangue('/mon-espace/plans')).toBe('/en/mon-espace/plans');
    expect(await adresseDansLaLangue('/mon-espace/plans/abc')).toBe('/en/mon-espace/plans/abc');
    expect(await adresseDansLaLangue('/mon-espace/coaching?avis=suivi-termine')).toBe(
      '/en/mon-espace/coaching?avis=suivi-termine',
    );
    expect(await adresseDansLaLangue('/mon-espace/coach')).toBe('/en/mon-espace/coach');
    expect(await adresseDansLaLangue('/mon-espace/coach/athletes/abc?avis=programme-publie')).toBe(
      '/en/mon-espace/coach/athletes/abc?avis=programme-publie',
    );
    expect(await adresseDansLaLangue('/mon-espace/profil')).toBe('/en/mon-espace/profil');
    expect(await adresseDansLaLangue('/mon-espace/connexions')).toBe('/en/mon-espace/connexions');
    expect(await adresseDansLaLangue('/mon-espace/securite')).toBe('/en/mon-espace/securite');
    expect(await adresseDansLaLangue('/mon-espace/confidentialite')).toBe('/en/mon-espace/confidentialite');
    expect(await adresseDansLaLangue('/mon-espace/moderation')).toBe('/en/mon-espace/moderation');
  });

  it('débloquer un membre depuis Mon profil ramène à la page dans sa langue ; un retour hors du site est écarté', async () => {
    const formulaire = (retour: string) => {
      const donnees = new FormData();
      donnees.set('cibleId', 'membre-bloque');
      donnees.set('retour', retour);
      return donnees;
    };
    deblocage.debloques.length = 0;
    etat.config.langues = ['fr', 'en'];
    etat.entetes.set('x-runax-langue', 'en');
    await expect(debloquerMembre({}, formulaire('/mon-espace/profil'))).rejects.toThrow(
      /^redirection vers \/en\/mon-espace\/profil$/,
    );
    expect(deblocage.debloques).toEqual([['compte-test', 'membre-bloque']]);
    await expect(debloquerMembre({}, formulaire('https://exemple.test/piege'))).rejects.toThrow(
      /^redirection vers \/en\/mon-espace\/profil$/,
    );
    // Depuis la page française, ou sans l'anglais servi : le retour reste français.
    etat.entetes.set('x-runax-langue', 'fr');
    await expect(debloquerMembre({}, formulaire('/mon-espace/profil'))).rejects.toThrow(
      /^redirection vers \/mon-espace\/profil$/,
    );
    etat.entetes.set('x-runax-langue', 'en');
    etat.config.langues = ['fr'];
    await expect(debloquerMembre({}, formulaire('/mon-espace/profil'))).rejects.toThrow(
      /^redirection vers \/mon-espace\/profil$/,
    );
  });
});

describe('plan du site et robots.txt', () => {
  it('français seul : aucune adresse anglaise, aucune version liée', async () => {
    const entrees = await sitemap();
    // « /entrainement » commence aussi par « /en » : seul le préfixe entier compte.
    expect(entrees.some((e) => e.url === `${URL_SITE}/en` || e.url.startsWith(`${URL_SITE}/en/`))).toBe(false);
    expect(entrees.every((e) => e.alternates === undefined)).toBe(true);
    expect(entrees.find((e) => e.url === `${URL_SITE}/`)).toBeDefined();
    expect(robots().rules).toEqual([{ userAgent: '*', allow: '/', disallow: [...CHEMINS_HORS_INDEX] }]);
  });

  it('anglais publié : la page traduite figure dans les deux langues, liées entre elles', async () => {
    etat.config.langues = ['fr', 'en'];
    const entrees = await sitemap();
    const versions = { languages: { 'fr-CA': `${URL_SITE}/`, 'en-CA': `${URL_SITE}/en` } };
    expect(entrees.find((e) => e.url === `${URL_SITE}/`)?.alternates).toEqual(versions);
    expect(entrees.find((e) => e.url === `${URL_SITE}/en`)?.alternates).toEqual(versions);
    // Une page légale traduite figure aussi dans les deux langues.
    const legale = {
      languages: {
        'fr-CA': `${URL_SITE}/legal/confidentialite`,
        'en-CA': `${URL_SITE}/en/legal/confidentialite`,
      },
    };
    expect(entrees.find((e) => e.url === `${URL_SITE}/en/legal/confidentialite`)?.alternates).toEqual(legale);
    // La page de la communauté, traduite, figure dans les deux langues, liées entre elles.
    expect(entrees.find((e) => e.url === `${URL_SITE}/en/communaute`)?.alternates).toEqual({
      languages: { 'fr-CA': `${URL_SITE}/communaute`, 'en-CA': `${URL_SITE}/en/communaute` },
    });
    // Une fiche de cours traduite figure dans les deux langues, liées entre elles.
    expect(entrees.find((e) => e.url === `${URL_SITE}/en/apprendre/cours/sortie-longue`)?.alternates).toEqual({
      languages: {
        'fr-CA': `${URL_SITE}/apprendre/cours/sortie-longue`,
        'en-CA': `${URL_SITE}/en/apprendre/cours/sortie-longue`,
      },
    });
    // Une entrée de plus qu'en français seul par page traduite et indexable (l'accueil, les pages légales, la
    // rubrique RUNAX, les outils, le générateur de plan, les rubriques Apprendre, Santé et Communauté) ; les pages
    // des comptes, le contact, l'import d'une sortie et Mon espace, hors indexation, n'y sont dans aucune langue.
    const traduitesIndexables = pagesTraduites('en').filter(
      (page) => !estHorsIndex(page) && sitePages.some((p) => p.href === page),
    );
    expect(traduitesIndexables).toEqual([
      '/',
      '/legal/confidentialite',
      '/legal/conditions',
      '/legal/avertissement-sante',
      '/legal/licences',
      '/abonnement',
      '/faq',
      '/plan-du-site',
      '/entrainement',
      '/outils',
      '/outils/chronometre',
      '/outils/intervalles',
      '/outils/allure',
      '/outils/nutrition',
      '/outils/nutrition-sportive',
      '/entrainement/plans',
      '/apprendre',
      '/apprendre/cours/foulee-et-cadence',
      '/apprendre/cours/progresser-sans-se-blesser',
      '/apprendre/cours/fractionne-sur-piste',
      '/apprendre/cours/sortie-longue',
      '/apprendre/cours/allures-et-efforts',
      '/apprendre/cours/echauffement-et-retour-au-calme',
      '/apprendre/methodes-du-monde',
      '/videos',
      '/sante',
      '/sante/nutrition',
      '/reseau-professionnels',
      '/sante/prevenir-les-blessures',
      '/sante/recuperation-et-auto-massage',
      '/sante/mobilite',
      '/sante/renforcement',
      '/communaute',
      '/communaute/sortie-montreal',
      '/partenaires',
      '/clubs',
      '/challenges',
      '/espaces',
      '/espaces/athlete',
      '/espaces/pro',
      '/espaces/admin',
      '/espaces/ai',
      '/espaces/academy',
      '/espaces/communaute',
      '/espaces/camps',
      '/espaces/performance',
    ]);
    expect(entrees.some((e) => e.url.endsWith('/contact'))).toBe(false);
    // Le générateur de plan, traduit et indexable, figure dans les deux langues, liées entre elles ; l'import d'une
    // sortie, traduit mais hors indexation comme le contact, n'y est dans aucune langue.
    const generateur = {
      languages: { 'fr-CA': `${URL_SITE}/entrainement/plans`, 'en-CA': `${URL_SITE}/en/entrainement/plans` },
    };
    expect(entrees.find((e) => e.url === `${URL_SITE}/entrainement/plans`)?.alternates).toEqual(generateur);
    expect(entrees.find((e) => e.url === `${URL_SITE}/en/entrainement/plans`)?.alternates).toEqual(generateur);
    expect(entrees.some((e) => e.url.endsWith('/outils/import'))).toBe(false);
    // Mon espace, traduit en partie, reste hors du plan du site dans les deux langues.
    expect(entrees.some((e) => e.url.includes('/mon-espace'))).toBe(false);
    // Une page non traduite reste seule, en français : la page Athlète et coach (palmarès à valider).
    expect(entrees.find((e) => e.url === `${URL_SITE}/athlete-et-coach`)?.alternates).toBeUndefined();
    expect(entrees.some((e) => e.url === `${URL_SITE}/en/athlete-et-coach`)).toBe(false);
    etat.config.langues = ['fr'];
    expect(entrees.length).toBe((await sitemap()).length + traduitesIndexables.length);
    etat.config.langues = ['fr', 'en'];
    const regle = robots().rules;
    const interdits = Array.isArray(regle) ? regle[0]?.disallow : regle.disallow;
    expect(interdits).toContain('/compte');
    expect(interdits).toContain('/en/compte');
    expect(interdits).toContain('/en/contact');
    expect(interdits).toContain('/mon-espace');
    expect(interdits).toContain('/en/mon-espace');
  });

  it('un challenge collectif publié y entre avec ses deux langues ; une démonstration, jamais', async () => {
    etat.config.langues = ['fr', 'en'];
    campagnes.liste = [
      { slug: 'decembre-ensemble', demonstration: false },
      { slug: 'essai', demonstration: true },
    ];
    const entrees = await sitemap();
    const versions = {
      languages: {
        'fr-CA': `${URL_SITE}/challenges/decembre-ensemble`,
        'en-CA': `${URL_SITE}/en/challenges/decembre-ensemble`,
      },
    };
    for (const adresse of Object.values(versions.languages)) {
      expect(entrees.find((e) => e.url === adresse)?.alternates).toEqual(versions);
    }
    expect(entrees.some((e) => e.url.includes('essai'))).toBe(false);
    expect(estHorsIndex('/challenges/decembre-ensemble')).toBe(false);
  });

  it('un stage publié y entre avec ses deux langues ; sans l’anglais, une seule adresse', async () => {
    stages.liste = [{ slug: 'cinq-jours-en-foret' }];
    const francaises = (await sitemap()).filter((e) => e.url.includes('cinq-jours-en-foret'));
    expect(francaises.map((e) => e.url)).toEqual([`${URL_SITE}/espaces/camps/cinq-jours-en-foret`]);
    etat.config.langues = ['fr', 'en'];
    const entrees = (await sitemap()).filter((e) => e.url.includes('cinq-jours-en-foret'));
    expect(entrees.map((e) => e.url)).toEqual([
      `${URL_SITE}/espaces/camps/cinq-jours-en-foret`,
      `${URL_SITE}/en/espaces/camps/cinq-jours-en-foret`,
    ]);
    for (const { alternates } of entrees) {
      expect(alternates).toEqual({ languages: { 'fr-CA': entrees[0]?.url, 'en-CA': entrees[1]?.url } });
    }
    expect(estHorsIndex('/espaces/camps/cinq-jours-en-foret')).toBe(false);
  });

  it('rien n’est ouvert à l’indexation tant que l’aperçu n’est pas validé', async () => {
    etat.config.langues = ['fr', 'en'];
    etat.config.indexable = false;
    campagnes.liste = [{ slug: 'decembre-ensemble', demonstration: false }];
    expect(await sitemap()).toEqual([]);
    expect(robots().rules).toEqual([{ userAgent: '*', disallow: '/' }]);
  });
});
