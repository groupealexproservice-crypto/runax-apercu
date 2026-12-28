import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import type { PhaseStage } from '@/lib/domain/stages';
import type { Locale } from '@/lib/i18n/locales';
import type {
  CarteStage,
  DemandeEquipe,
  FicheStageEquipe,
  LigneStage,
  MaDemande,
  PageStage,
} from '@/lib/serveur/stages';
import type { UsagerConnecte } from '@/lib/serveur/vue';
import { cartes, liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Pages des stages : le catalogue et la page d'un stage dans les deux langues, puis les pages de l'équipe en français. Le
 * compte, les données et les actions sont simulés ; les règles sont dans tests/partages/stages-serveur.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  compte: null as UsagerConnecte | null,
  formulaires: {} as Record<string, EtatForm>,
  catalogue: [] as CarteStage[],
  demandes: [] as { stage: CarteStage; demande: MaDemande }[],
  page: null as PageStage | null,
  lignes: [] as LigneStage[],
  fiche: null as FicheStageEquipe | null,
  liste: null as { titreFr: string; demandes: DemandeEquipe[] } | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return {
    ...react,
    cache: <T>(fonction: T) => fonction,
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
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', () => ({
  usagerConnecte: async () => etat.compte,
  usagerCourant: async () => etat.compte,
  vueDe: (compte: UsagerConnecte | null) => ({ usagerId: compte?.id ?? null, estAdmin: compte?.estAdmin ?? false }),
}));
vi.mock('@/lib/serveur/stages', async (importOriginal) => ({
  nomsDesManques: (await importOriginal<typeof import('@/lib/serveur/stages')>()).nomsDesManques,
  catalogueStages: async () => etat.catalogue,
  mesDemandes: async () => etat.demandes,
  stagePour: async (slug: string) => (etat.page?.slug === slug ? etat.page : null),
  stagesPourEquipe: async () => etat.lignes,
  stagePourEquipe: async (_vue: unknown, id: string) => (etat.fiche?.id === id ? etat.fiche : null),
  demandesDuStage: async () => etat.liste,
}));
const actions = vi.hoisted(
  () =>
    (...noms: string[]) =>
      Object.fromEntries(noms.map((nom) => [nom, Object.defineProperty(async () => ({}), 'name', { value: nom })])),
);
vi.mock('@/lib/actions/stages', () => actions('gererInteret'));
vi.mock('@/lib/actions/stages-equipe', () =>
  actions('enregistrerStage', 'enregistrerJours', 'gererStage', 'noterEcrit'),
);

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const catalogue = await import('@/app/espaces/camps/page');
const stage = await import('@/app/espaces/camps/[slug]/page');
const equipe = await import('@/app/administration/stages/page');
const nouveau = await import('@/app/administration/stages/nouveau/page');
const fiche = await import('@/app/administration/stages/[id]/page');
const demandes = await import('@/app/administration/stages/[id]/demandes/page');

async function rendre(page: () => Promise<ReactNode>): Promise<string> {
  const contenu = await page();
  return renderToStaticMarkup(
    createElement(FournisseurLangue, { langue: etat.langue, langues: ['fr', 'en'] }, contenu),
  ).replace(/[\u00a0\u202f]/g, ' ');
}
const parametres = { params: Promise.resolve({ slug: 'stage-essai' }) };
const rendreStage = () => rendre(() => stage.default(parametres));
const avec = (avis?: string) => Promise.resolve(avis ? { avis } : {});
const rendreFiche = (avis?: string) =>
  rendre(() => fiche.default({ params: Promise.resolve({ id: 's1' }), searchParams: avec(avis) }));
const dit = (html: string) => textes(html).join(' ').replace(/\s+/g, ' ');
const gestes = (html: string) =>
  [...html.matchAll(/<(?:button|input)[^>]*>/g)]
    .filter(([balise]) => balise.includes('name="geste"'))
    .map(([balise]) => /value="([^"]+)"/.exec(balise)?.[1]);

const COMPTE: UsagerConnecte = {
  id: 'a',
  pseudo: 'test-a',
  pseudoNormalise: 'test-a',
  courriel: 'a@example.test',
  estAdmin: false,
  politiqueAJour: true,
  adresseConfirmee: true,
};
const CARTE: CarteStage = {
  id: 's1',
  slug: 'stage-essai',
  titreFr: 'Stage d’essai',
  titreEn: 'Trial camp',
  resumeFr: 'Résumé fictif.',
  resumeEn: 'Fictional summary.',
  lieuFr: 'Lieu fictif',
  lieuEn: 'Fictional place',
  debut: '2027-05-14',
  fin: '2027-05-15',
  fuseau: 'America/Montreal',
  niveau: 'tous',
  places: 10,
  phase: 'ouvert',
};
const TEXTES = {
  descriptionFr: 'Description fictive.',
  descriptionEn: 'Fictional description.',
  encadrementFr: 'Encadrement fictif.',
  encadrementEn: 'Fictional staff.',
  conditionsFr: 'Conditions fictives.',
  conditionsEn: 'Fictional conditions.',
  contact: 'stages@example.test',
  version: 1,
};
const JOUR = {
  numero: 1,
  titreFr: 'Arrivée',
  titreEn: 'Arrival',
  texteFr: 'Accueil fictif.',
  texteEn: 'Fictional welcome.',
};
const PAGE: PageStage = { ...CARTE, ...TEXTES, jours: [JOUR], moi: null };
const DEMANDE: MaDemande = { creeLe: '2027-03-02T15:00:00.000Z', contacteLe: null, aJour: true, suspendue: false };
const FICHE: FicheStageEquipe = {
  ...CARTE,
  ...TEXTES,
  phase: 'brouillon',
  statut: 'brouillon',
  demandesMax: null,
  reluLe: null,
  reluParId: null,
  creeParId: 'a',
  creeLe: '2027-03-01T15:00:00.000Z',
  modifieLe: '2027-03-01T16:00:00.000Z',
  publieLe: null,
  fermeLe: null,
  motifFermeture: null,
  archiveLe: null,
  demandes: 0,
  jours: [JOUR],
  manques: [],
  aEcrire: [],
  reluPar: null,
};

beforeEach(() => {
  Object.assign(etat, {
    langue: 'fr',
    compte: null,
    formulaires: {},
    catalogue: [],
    demandes: [],
    page: PAGE,
    lignes: [],
    fiche: FICHE,
    liste: null,
  });
});

describe('catalogue des stages', () => {
  it('vide, il le dit et mène à ce qui existe, dans les deux langues', async () => {
    const html = await rendre(catalogue.default);
    expect(dit(html)).toContain('Aucun stage n’est annoncé pour l’instant.');
    expect(liens(html)).toEqual(expect.arrayContaining(['/apprendre', '/entrainement/plans', '/clubs']));
    expect(cartes(html)).toEqual([]);
    etat.langue = 'en';
    const anglais = await rendre(catalogue.default);
    verifierAnglais(anglais);
    expect(dit(anglais)).toContain('No camp is announced yet.');
  });

  it('montre chaque stage avec son état, sans jamais un nombre de demandes', async () => {
    etat.catalogue = [CARTE, { ...CARTE, id: 's2', slug: 'complet', phase: 'complet', places: null }];
    const [ouvert = '', complet = ''] = cartes(await rendre(catalogue.default));
    expect(textes(ouvert)).toEqual([
      'Demandes ouvertes',
      'Stage d’essai',
      'Résumé fictif.',
      'Du 14 au 15 mai 2027',
      'Lieu fictif · Tous les niveaux · 10 places',
    ]);
    expect(dit(complet)).toContain('Complet');
    expect(dit(complet)).not.toContain('place');
    etat.langue = 'en';
    const anglais = await rendre(catalogue.default);
    verifierAnglais(anglais);
    expect(liens(anglais)).toContain('/en/espaces/camps/stage-essai');
  });

  it('rappelle ses demandes à une personne, même pour un stage retiré du site, et les retire de là', async () => {
    etat.compte = { ...COMPTE, politiqueAJour: false };
    etat.demandes = [
      { stage: CARTE, demande: { ...DEMANDE, aJour: false, contacteLe: '2027-03-05T15:00:00.000Z' } },
      { stage: { ...CARTE, id: 's2', slug: 'retire', titreFr: 'Stage retiré', phase: 'archive' }, demande: DEMANDE },
    ];
    const html = await rendre(catalogue.default);
    expect(dit(html)).toContain('Intérêt signalé le 2 mars 2027. L’équipe a noté vous avoir écrit le 5 mars 2027.');
    expect(dit(html)).toContain('relisez le stage');
    expect(liens(html)).toContain('/espaces/camps/stage-essai');
    expect(liens(html)).not.toContain('/espaces/camps/retire');
    expect(gestes(html)).toEqual(['retirer', 'retirer']);
    etat.demandes = [];
    expect(dit(await rendre(catalogue.default))).not.toContain('Vos demandes');
    // La réponse au dernier retrait reste lisible, une fois la liste vide.
    etat.formulaires = { gererInteret: { reussi: true, message: 'Votre demande est retirée et effacée.' } };
    expect(dit(await rendre(catalogue.default))).toContain('Votre demande est retirée et effacée.');
  });
});

describe('page d’un stage', () => {
  it('dit tout ce que l’équipe a écrit, chaque jour compris, dans la langue de la page', async () => {
    const html = await rendreStage();
    for (const phrase of [
      'Du 14 au 15 mai 2027 (2 jours)',
      'Jour 1, 14 mai 2027 : Arrivée',
      'Accueil fictif.',
      'Jour 2, 15 mai 2027',
      'Programme de cette journée à venir.',
      'Encadrement fictif.',
      'Conditions fictives.',
      'ni une inscription ni une réservation',
    ])
      expect(dit(html)).toContain(phrase);
    expect(liens(html)).toContain('mailto:stages@example.test');
    etat.langue = 'en';
    const anglais = await rendreStage();
    verifierAnglais(anglais);
    expect(dit(anglais)).toContain('Day 1, May 14, 2027: Arrival');
    expect((await stage.generateMetadata(parametres)).title).toBe('Trial camp');
  });

  it('un visiteur crée un compte et revient ici ; un compte à finir voit la seule étape qui lui manque', async () => {
    const suite = `suite=${encodeURIComponent('/espaces/camps/stage-essai')}`;
    let html = await rendreStage();
    expect(liens(html)).toEqual(
      expect.arrayContaining([`/compte/inscription?${suite}`, `/compte/connexion?${suite}`, '#demande']),
    );
    expect(gestes(html)).toEqual([]);
    etat.compte = { ...COMPTE, politiqueAJour: false };
    html = await rendreStage();
    expect(liens(html)).toContain(`/compte/politique?${suite}`);
    expect(gestes(html)).toEqual([]);
    etat.compte = { ...COMPTE, adresseConfirmee: false };
    html = await rendreStage();
    expect(liens(html)).toContain('/mon-espace/securite');
    expect(gestes(html)).toEqual([]);
  });

  it('demande un accord et une déclaration de majorité, cases vides au départ', async () => {
    etat.compte = COMPTE;
    const html = await rendreStage();
    expect(gestes(html)).toEqual(['signaler']);
    const cases = [...html.matchAll(/<input[^>]*type="checkbox"[^>]*>/g)].map(([balise]) => balise);
    expect(cases).toHaveLength(2);
    for (const balise of cases) expect(balise).not.toContain('checked');
    expect(dit(html)).toContain('J’ai atteint l’âge de la majorité là où j’habite.');
    expect(dit(html)).toContain('un parent, un tuteur ou une tutrice');
  });

  it('dit une demande faite, et ne propose plus que de la retirer', async () => {
    etat.compte = COMPTE;
    etat.page = { ...PAGE, moi: { ...DEMANDE, contacteLe: '2027-03-05T15:00:00.000Z' } };
    const html = await rendreStage();
    expect(dit(html)).toContain('Votre intérêt est signalé depuis le 2 mars 2027. Aucune place n’est réservée.');
    expect(dit(html)).toContain('L’équipe a noté vous avoir écrit le 5 mars 2027');
    expect(gestes(html)).toEqual(['retirer']);
    expect(liens(html)).not.toContain('#demande');
  });

  it('un stage qui a changé se confirme ou se retire, même quand la limite est atteinte', async () => {
    etat.compte = COMPTE;
    for (const phase of ['ouvert', 'limite'] as const) {
      etat.page = { ...PAGE, phase, moi: { ...DEMANDE, aJour: false } };
      const html = await rendreStage();
      expect(dit(html)).toContain('ont changé depuis votre demande');
      expect(gestes(html)).toEqual(['signaler', 'retirer']);
      expect(dit(html)).toContain('Confirmer mon intérêt');
    }
  });

  it('une demande suspendue se confirme tant que le stage est ouvert, et se retire toujours', async () => {
    etat.compte = COMPTE;
    const moi = { ...DEMANDE, aJour: false, suspendue: true };
    const cas: [PhaseStage, string[]][] = [
      ['ouvert', ['signaler', 'retirer']],
      // Elle ne compte plus dans la limite : aucun bouton qui échouerait.
      ['limite', ['retirer']],
      ['closes', ['retirer']],
    ];
    for (const [phase, attendus] of cas) {
      etat.page = { ...PAGE, phase, moi };
      const html = await rendreStage();
      expect(dit(html), phase).toContain('Votre demande est suspendue : l’équipe ne la voit plus.');
      expect(dit(html), phase).not.toContain('ont changé depuis votre demande');
      expect(gestes(html), phase).toEqual(attendus);
    }
    etat.demandes = [{ stage: CARTE, demande: moi }];
    expect(dit(await rendre(catalogue.default))).toContain('Demande suspendue : l’équipe ne la voit plus.');
    etat.langue = 'en';
    const anglais = await rendre(catalogue.default);
    verifierAnglais(anglais);
    expect(dit(anglais)).toContain('Request on hold: the team no longer sees it.');
  });

  it.each<[PhaseStage, string]>([
    ['limite', 'Le nombre de demandes prévu est atteint'],
    ['closes', 'L’équipe a fermé les demandes'],
    ['complet', 'Ce stage est complet.'],
    ['annule', 'Ce stage est annulé.'],
    ['commence', 'Ce stage a commencé'],
    ['termine', 'Ce stage est terminé.'],
  ])('phase « %s » : dit pourquoi rien ne se demande, et laisse retirer', async (phase, raison) => {
    etat.compte = COMPTE;
    etat.page = { ...PAGE, phase };
    let html = await rendreStage();
    expect(dit(html)).toContain(raison);
    expect(gestes(html)).toEqual([]);
    expect(liens(html)).not.toContain('#demande');
    if (phase === 'limite') return;
    etat.page = { ...PAGE, phase, moi: DEMANDE };
    html = await rendreStage();
    expect(dit(html)).toContain(raison);
    expect(gestes(html)).toEqual(['retirer']);
  });

  it('un brouillon se montre à l’équipe sans formulaire, hors indexation ; une adresse inconnue n’existe pas', async () => {
    etat.compte = { ...COMPTE, estAdmin: true };
    etat.page = { ...PAGE, phase: 'brouillon' };
    const html = await rendreStage();
    expect(dit(html)).toContain('Brouillon : seule l’équipe voit cette page.');
    expect(gestes(html)).toEqual([]);
    expect((await stage.generateMetadata(parametres)).robots).toEqual({ index: false, follow: false });
    etat.page = null;
    await expect(rendreStage()).rejects.toThrow('page introuvable');
  });
});

describe('pages de l’équipe', () => {
  const chemins = [
    ['/administration/stages', () => rendre(() => equipe.default({ searchParams: avec() }))],
    ['/administration/stages/nouveau', () => rendre(nouveau.default)],
    ['/administration/stages/s1', () => rendreFiche()],
    [
      '/administration/stages/s1/demandes',
      () => rendre(() => demandes.default({ params: Promise.resolve({ id: 's1' }) })),
    ],
  ] as const;

  it('n’existent pas hors de l’équipe, et mènent un visiteur à la connexion', async () => {
    etat.liste = { titreFr: 'Stage d’essai', demandes: [] };
    for (const [chemin, page] of chemins) {
      etat.compte = null;
      await expect(page(), chemin).rejects.toThrow(`/compte/connexion?suite=${chemin}`);
      etat.compte = COMPTE;
      await expect(page(), chemin).rejects.toThrow('page introuvable');
      etat.compte = { ...COMPTE, estAdmin: true };
      expect(await page(), chemin).toContain('Équipe');
    }
  });

  it('listent les stages, ou disent de n’écrire qu’un stage réel', async () => {
    etat.compte = { ...COMPTE, estAdmin: true };
    const liste = () => rendre(() => equipe.default({ searchParams: avec() }));
    expect(dit(await liste())).toContain('N’écrivez ici qu’un stage réel');
    etat.lignes = [
      { ...CARTE, phase: 'brouillon', statut: 'brouillon', reluLe: null, demandes: 0 },
      { ...CARTE, id: 's2', phase: 'complet', statut: 'ferme', reluLe: null, demandes: 7 },
      { ...CARTE, id: 's3', phase: 'archive', statut: 'archive', reluLe: null, demandes: 0 },
    ];
    const html = dit(await liste());
    for (const etatDit of ['Brouillon à relire', 'Publié, complet', 'Archivé', '7']) expect(html).toContain(etatDit);
  });

  it('un brouillon dit ce qui lui manque, puis se relit, puis se publie', async () => {
    etat.compte = { ...COMPTE, estAdmin: true };
    etat.fiche = { ...FICHE, manques: ['conditionsEn', 'programme'], aEcrire: [2] };
    let html = await rendreFiche('cree');
    expect(dit(html)).toContain('Il manque les conditions en anglais et le programme de chaque jour');
    expect(dit(html)).toContain('Journées à finir d’écrire : 2.');
    expect(dit(html)).toContain('Brouillon créé.');
    expect(gestes(html)).toEqual(['supprimer']);
    etat.fiche = FICHE;
    expect(gestes(await rendreFiche())).toEqual(['relire', 'supprimer']);
    etat.fiche = { ...FICHE, reluLe: '2027-03-02T15:00:00.000Z', reluPar: 'test-equipe' };
    html = await rendreFiche();
    expect(dit(html)).toContain('Relu le 2 mars 2027 par test-equipe.');
    expect(gestes(html)).toEqual(['publier', 'supprimer']);
  });

  it('un stage publié se corrige sans changer d’adresse, se ferme, s’annule ; la liste des personnes est à part', async () => {
    etat.compte = { ...COMPTE, estAdmin: true };
    etat.fiche = { ...FICHE, statut: 'publie', phase: 'ouvert', demandes: 3, manques: ['dates'] };
    let html = await rendreFiche();
    expect(dit(html)).toContain('son contenu a changé depuis la dernière relecture');
    expect(dit(html)).not.toContain('Il manque');
    expect(gestes(html)).toEqual(['relire', 'fermer', 'fermer', 'fermer']);
    expect(html).toMatch(/type="hidden" name="slug" value="stage-essai"/);
    expect(liens(html)).toContain('/administration/stages/s1/demandes');
    expect(html).not.toContain('@example.test</a>');
    etat.fiche = { ...etat.fiche, statut: 'ferme', phase: 'complet', motifFermeture: 'complet' };
    html = await rendreFiche();
    expect(gestes(html)).toEqual(['relire', 'rouvrir', 'fermer', 'fermer', 'archiver']);
    etat.fiche = { ...etat.fiche, phase: 'annule', motifFermeture: 'annule' };
    expect(gestes(await rendreFiche())).toEqual(['relire', 'archiver']);
    etat.fiche = { ...etat.fiche, statut: 'archive', phase: 'archive' };
    html = await rendreFiche('archive');
    expect(gestes(html)).toEqual([]);
    expect(html).not.toContain('name="titreFr"');
  });

  it('la liste donne de quoi écrire à chaque personne, et dit que la lecture est inscrite', async () => {
    etat.compte = { ...COMPTE, estAdmin: true };
    const personne = { usagerId: 'b', pseudo: 'test-b', courriel: 'b@example.test', langue: 'en', ...DEMANDE } as const;
    etat.liste = { titreFr: 'Stage d’essai', demandes: [personne, { ...personne, usagerId: 'c', aJour: false }] };
    const html = await rendre(() => demandes.default({ params: Promise.resolve({ id: 's1' }) }));
    expect(dit(html)).toContain('Cette lecture est inscrite au journal.');
    expect(liens(html)).toContain('mailto:b@example.test');
    expect(dit(html)).toContain('Pas depuis le dernier changement');
    expect(gestes(html)).toEqual(['ecrit', 'ecrit']);
    etat.liste = null;
    await expect(rendre(() => demandes.default({ params: Promise.resolve({ id: 's1' }) }))).rejects.toThrow(
      'page introuvable',
    );
  });
});
