import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import { MOTIFS_SIGNALEMENT, libelleMotif } from '@/lib/domain/communaute';
import type { CommentaireAffiche, DetailSortie, ProfilPublic } from '@/lib/serveur/communaute';
import type { Locale } from '@/lib/i18n/locales';
import { cartes, fil, liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Page d'une sortie partagée, profil d'un membre et avis du fil après un blocage, rendus par le serveur dans chaque
 * langue. Chaque cas possible (visite d'un membre, auteur de la sortie, sortie masquée, commentaire masqué, sans session ;
 * profil d'une autre personne ou le sien) donne ses textes dans l'ordre, et rien d'autre ; les liens suivent la langue, et
 * ce que les membres ont écrit reste tel quel. Les deux formulaires sont aussi rendus dans l'état que laisse un refus. Le
 * compte connecté, la langue, les données et les actions sont simulés : réponses des actions dans
 * tests/unit/actions-communaute.test.ts, règles du serveur dans tests/partages/communaute-serveur.ts, parcours complets dans
 * tests/e2e/langues.spec.ts et comptes.spec.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; estAdmin: boolean } | null,
  sortie: null as unknown,
  profil: null as unknown,
  fil: [] as unknown[],
  /** État laissé par l'envoi précédent d'un formulaire (useActionState). */
  formulaire: {} as EtatForm,
  appels: [] as unknown[][],
}));

/** Fonction du serveur : note son appel et rend la donnée prévue par le test. */
const serveur = vi.hoisted(() => (nom: string, donnee: () => unknown) => async (...parametres: unknown[]) => {
  etat.appels.push([nom, ...parametres]);
  return donnee();
});

vi.mock('server-only', () => ({}));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return { ...react, useActionState: (action: unknown) => [etat.formulaire, action, false] };
});
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.usager,
  vueDe: (usager: { id: string; estAdmin: boolean } | null) => ({
    usagerId: usager?.id ?? null,
    estAdmin: usager?.estAdmin ?? false,
  }),
}));
vi.mock('@/lib/serveur/communaute', () => ({
  sortieCommunautaire: serveur('sortie', () => etat.sortie),
  profilPublic: serveur('profil', () => etat.profil),
  filCommunautaire: serveur('fil', () => ({ elements: etat.fil, page: 1, pages: 1 })),
}));
vi.mock('@/lib/actions/communaute', () => ({
  basculerBravo: async () => undefined,
  bloquerMembre: async () => undefined,
  commenterSortie: async () => ({}),
  debloquerMembre: async () => undefined,
  signalerContenu: async () => ({}),
  supprimerCommentaire: async () => undefined,
}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { FormulaireCommentaire } = await import('@/components/communaute/FormulaireCommentaire');
const { FormulaireSignalement } = await import('@/components/communaute/FormulaireSignalement');
const pageSortie = await import('@/app/communaute/sorties/[id]/page');
const pageProfil = await import('@/app/communaute/membres/[pseudo]/page');
const pageFil = await import('@/app/communaute/page');

const LANGUES = ['fr', 'en'] as const;

/** Rendu dans une langue, sans les séparateurs de React, espaces insécables compris comme des espaces. */
async function rendre(langue: Locale, page: () => Promise<ReactNode> | ReactNode): Promise<string> {
  etat.langue = langue;
  const contenu = await page();
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu)).replace(
    /[\u00a0\u202f]/g,
    ' ',
  );
}

const ouvrirSortie = () => pageSortie.default({ params: Promise.resolve({ id: 'sortie-test' }) });
const ouvrirProfil = (pseudo = 'test-membre') => pageProfil.default({ params: Promise.resolve({ pseudo }) });
/** Corps d'une page : tout ce qui suit l'en-tête. */
const corps = (html: string) => html.slice(html.indexOf('<section class="sec"'));

// Ce que les membres écrivent : montré tel quel, sans mot d'une langue pour ne pas brouiller la vérification.
const NOTES = 'NOTES-1';
const COMMENTAIRE = 'COMMENTAIRE-1';

const SORTIE: DetailSortie = {
  id: 'sortie-test',
  titre: 'TITRE-1',
  type: 'longue',
  sport: 'course',
  date: '2026-06-14',
  distanceM: 15250,
  dureeS: 5400,
  allure: '5:54 /km',
  auteur: { id: 'membre-test', pseudo: 'test-membre', profilOuvert: false },
  nbBravos: 0,
  nbCommentaires: 0,
  aBravo: false,
  partageLe: '2026-06-14T15:00:00.000Z',
  notes: '',
  deniveleM: null,
  masquee: false,
  estAuteur: false,
  peutBravo: true,
  peutCommenter: true,
  commentaires: [],
};
const commentaire = (autres: Partial<CommentaireAffiche> = {}): CommentaireAffiche => ({
  id: 'commentaire-test',
  texte: COMMENTAIRE,
  creeLe: '2026-06-15T15:00:00.000Z',
  auteur: { id: 'tiers-test', pseudo: 'test-tiers', profilOuvert: false },
  masque: false,
  suspendu: false,
  estMoi: false,
  peutSupprimer: false,
  ...autres,
});

/** Textes d'un signalement replié, par langue : son titre, ses champs, chaque raison et son bouton. */
const signalement = (langue: Locale, type: 'sortie' | 'commentaire' | 'membre') => {
  const titres = {
    fr: { sortie: 'Signaler cette sortie', commentaire: 'Signaler ce commentaire', membre: 'Signaler ce profil' },
    en: { sortie: 'Report this run', commentaire: 'Report this comment', membre: 'Report this profile' },
  };
  const [raison, choisir, precision, envoyer] =
    langue === 'fr'
      ? [
          'Raison du signalement',
          'Choisissez une raison',
          'Précisions (obligatoires si « Autre raison »)',
          'Envoyer le signalement',
        ]
      : ['Reason for the report', 'Choose a reason', 'Details (required if “Other reason”)', 'Send the report'];
  const raisons = MOTIFS_SIGNALEMENT.map((m) => libelleMotif(m.id, langue));
  return [titres[langue][type], raison, choisir, ...raisons, precision, envoyer];
};
const formulaireCommentaire = {
  fr: [
    'Votre commentaire',
    '500 caractères au maximum. Restez respectueux : les commentaires blessants sont retirés.',
    'Publier le commentaire',
  ],
  en: ['Your comment', '500 characters maximum. Be respectful: hurtful comments are removed.', 'Post the comment'],
};
const blocage = {
  fr: [
    'Bloquer test-membre',
    'Un membre bloqué ne voit plus vos sorties, vos commentaires ni votre profil, et réciproquement.',
  ],
  en: [
    'Block test-membre',
    'A blocked member no longer sees your runs, comments or profile, and you no longer see theirs.',
  ],
};
const chiffres = {
  fr: ['15,25 km', 'Distance', '1:30:00', 'Durée', '5:54 /km', 'Allure moyenne'],
  en: ['15.25 km', 'Distance', '1:30:00', 'Duration', '5:54 /km', 'Average pace'],
};

beforeEach(() => {
  etat.langue = 'fr';
  etat.usager = { id: 'compte-test', estAdmin: false };
  etat.sortie = SORTIE;
  etat.profil = null;
  etat.fil = [];
  etat.formulaire = {};
  etat.appels.length = 0;
});

describe('page d’une sortie partagée, dans chaque langue', () => {
  it('un membre voit les chiffres, les réactions et les commentaires, puis peut signaler ou bloquer', async () => {
    etat.sortie = {
      ...SORTIE,
      notes: NOTES,
      deniveleM: 120,
      nbBravos: 2,
      aBravo: true,
      nbCommentaires: 1,
      commentaires: [commentaire()],
    };
    for (const [langue, etapes, entete, attendus] of [
      [
        'fr',
        ['Accueil', 'Communauté', 'TITRE-1'],
        ['Sortie longue', 'Par test-membre · 14 juin 2026'],
        [
          ...chiffres.fr,
          '+120 m',
          'Dénivelé positif',
          'Notes',
          NOTES,
          'Réactions',
          '2 bravos reçus',
          'Dire bravo',
          'Commentaires (1)',
          'test-tiers',
          '·',
          '15 juin 2026',
          COMMENTAIRE,
          ...signalement('fr', 'commentaire'),
          ...formulaireCommentaire.fr,
          'Signaler ou bloquer',
          ...signalement('fr', 'sortie'),
          ...blocage.fr,
        ],
      ],
      [
        'en',
        ['Home', 'Community', 'TITRE-1'],
        ['Long run', 'By test-membre · June 14, 2026'],
        [
          ...chiffres.en,
          '+120 m',
          'Elevation gain',
          'Notes',
          NOTES,
          'Reactions',
          '2 kudos received',
          'Give kudos',
          'Comments (1)',
          'test-tiers',
          '·',
          'June 15, 2026',
          COMMENTAIRE,
          ...signalement('en', 'commentaire'),
          ...formulaireCommentaire.en,
          'Report or block',
          ...signalement('en', 'sortie'),
          ...blocage.en,
        ],
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirSortie);
      expect(fil(html)).toEqual(etapes);
      for (const texte of entete) expect(textes(html), langue).toContain(texte);
      expect(textes(corps(html)), langue).toEqual(attendus);
      // Le bouton dit l'état du bravo ; aucun lien ne sort de la langue.
      expect(html).toContain('aria-pressed="true"');
      expect(liens(html)).toEqual(langue === 'fr' ? ['/', '/communaute'] : ['/en', '/en/communaute']);
      if (langue === 'en') verifierAnglais(html);
    }
    expect(etat.appels[0]).toEqual(['sortie', { usagerId: 'compte-test', estAdmin: false }, 'sortie-test']);
  });

  it('sans dénivelé, notes, bravo ni commentaire : la page le dit, au singulier pour zéro en français', async () => {
    for (const [langue, attendus] of [
      ['fr', ['Dénivelé positif', 'Réactions', '0 bravo reçu', 'Dire bravo', 'Commentaires (0)']],
      ['en', ['Elevation gain', 'Reactions', '0 kudos received', 'Give kudos', 'Comments (0)']],
    ] as const) {
      const html = await rendre(langue, ouvrirSortie);
      const lus = textes(corps(html));
      expect(lus.slice(0, 13), langue).toEqual([
        ...chiffres[langue],
        '—',
        ...attendus,
        langue === 'fr' ? 'Aucun commentaire pour l’instant.' : 'No comments yet.',
      ]);
      expect(html).toContain('aria-pressed="false"');
    }
    etat.sortie = { ...SORTIE, nbBravos: 1 };
    expect(textes(await rendre('fr', ouvrirSortie))).toContain('1 bravo reçu');
    expect(textes(await rendre('en', ouvrirSortie))).toContain('1 kudos received');
  });

  it('sa propre sortie, masquée par l’équipe : l’avis mène à la décision ; ni bravo, ni commentaire, ni signalement', async () => {
    etat.sortie = { ...SORTIE, estAuteur: true, masquee: true, peutBravo: false, peutCommenter: false };
    for (const [langue, attendus, moderation] of [
      [
        'fr',
        [
          'Cette sortie a été masquée par l’équipe RUNAX. Elle n’est plus visible des autres membres.',
          'Lire la décision et la contester',
          ...chiffres.fr,
          '—',
          'Dénivelé positif',
          'Réactions',
          '0 bravo reçu',
          'Commentaires (0)',
          'Aucun commentaire pour l’instant.',
        ],
        '/mon-espace/moderation',
      ],
      [
        'en',
        [
          'This run was hidden by the RUNAX team. It is no longer visible to other members.',
          'Read the decision and appeal it',
          ...chiffres.en,
          '—',
          'Elevation gain',
          'Reactions',
          '0 kudos received',
          'Comments (0)',
          'No comments yet.',
        ],
        '/en/mon-espace/moderation',
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirSortie);
      expect(textes(corps(html)), langue).toEqual(attendus);
      expect(liens(corps(html))).toEqual([moderation]);
      if (langue === 'en') verifierAnglais(html);
    }
    // L'équipe qui examine la sortie d'une autre personne ne reçoit pas cet avis, écrit pour son auteur.
    etat.sortie = { ...SORTIE, masquee: true, peutBravo: false, peutCommenter: false };
    expect(await rendre('fr', ouvrirSortie)).not.toContain('masquée par l’équipe');
  });

  it('son propre commentaire se supprime ; masqué par l’équipe, il mène à la décision', async () => {
    const auteur = { id: 'compte-test', pseudo: 'test-coureur', profilOuvert: true };
    const mien = { auteur, estMoi: true, peutSupprimer: true };
    for (const [langue, supprimer, badge, lire, jour, moderation] of [
      [
        'fr',
        'Supprimer ce commentaire',
        'Masqué par RUNAX',
        'Lire la décision',
        '15 juin 2026',
        '/mon-espace/moderation',
      ],
      [
        'en',
        'Delete this comment',
        'Hidden by RUNAX',
        'Read the decision',
        'June 15, 2026',
        '/en/mon-espace/moderation',
      ],
    ] as const) {
      const liste = (html: string) => /<ul class="liste-commentaires">[\s\S]*?<\/ul>/.exec(html)?.[0] ?? '';
      etat.sortie = { ...SORTIE, commentaires: [commentaire(mien)] };
      const visible = liste(await rendre(langue, ouvrirSortie));
      expect(textes(visible), langue).toEqual(['test-coureur', '·', jour, COMMENTAIRE, supprimer]);
      expect(liens(visible)).toEqual([]);
      etat.sortie = { ...SORTIE, commentaires: [commentaire({ ...mien, masque: true })] };
      const masque = liste(await rendre(langue, ouvrirSortie));
      expect(textes(masque), langue).toEqual(['test-coureur', '·', jour, badge, lire, COMMENTAIRE, supprimer]);
      expect(liens(masque)).toEqual([moderation]);
      // L'équipe voit le commentaire masqué d'une autre personne : l'étiquette, sans le lien vers « ma » décision.
      etat.sortie = { ...SORTIE, commentaires: [commentaire({ masque: true, peutSupprimer: true })] };
      const equipe = liste(await rendre(langue, ouvrirSortie));
      expect(textes(equipe).slice(0, 6), langue).toEqual(['test-tiers', '·', jour, badge, COMMENTAIRE, supprimer]);
      expect(liens(equipe)).toEqual([]);
    }
  });

  it('un commentaire suspendu par une reprise : son auteur le lit et sait où le remettre, l’équipe voit l’étiquette', async () => {
    const mien = { estMoi: true, peutSupprimer: true, suspendu: true };
    for (const [langue, badge, remettre, adresse] of [
      ['fr', 'Suspendu', 'Le remettre ou l’effacer', '/mon-espace/confidentialite#suspendus-titre'],
      ['en', 'Suspended', 'Restore or erase it', '/en/mon-espace/confidentialite#suspendus-titre'],
    ] as const) {
      const liste = (html: string) => /<ul class="liste-commentaires">[\s\S]*?<\/ul>/.exec(html)?.[0] ?? '';
      etat.sortie = { ...SORTIE, commentaires: [commentaire(mien)] };
      const auteur = liste(await rendre(langue, ouvrirSortie));
      expect(textes(auteur), langue).toEqual(expect.arrayContaining([badge, remettre, COMMENTAIRE]));
      expect(liens(auteur)).toEqual([adresse]);
      etat.sortie = { ...SORTIE, commentaires: [commentaire({ suspendu: true, peutSupprimer: true })] };
      const equipe = liste(await rendre(langue, ouvrirSortie));
      expect(textes(equipe), langue).toEqual(expect.arrayContaining([badge, COMMENTAIRE]));
      expect(liens(equipe)).toEqual([]);
    }
  });

  it('sans session : une invitation à se connecter, avec le retour à la sortie, et aucun formulaire', async () => {
    etat.usager = null;
    etat.sortie = { ...SORTIE, peutBravo: false, peutCommenter: false, commentaires: [commentaire()] };
    const suite = encodeURIComponent('/communaute/sorties/sortie-test');
    for (const [langue, lien, reste, adresse] of [
      ['fr', 'Connectez-vous', 'pour dire bravo ou commenter.', `/compte/connexion?suite=${suite}`],
      ['en', 'Sign in', 'to give kudos or comment.', `/en/compte/connexion?suite=${suite}`],
    ] as const) {
      const html = corps(await rendre(langue, ouvrirSortie));
      expect(textes(html), langue).toEqual(expect.arrayContaining([lien, reste]));
      expect(liens(html)).toEqual([adresse]);
      expect(html).not.toContain('<form');
      if (langue === 'en') verifierAnglais(html);
    }
    expect(etat.appels[0]).toEqual(['sortie', { usagerId: null, estAdmin: false }, 'sortie-test']);
  });

  it('une sortie invisible est introuvable, et le titre de l’onglet suit la langue, hors indexation', async () => {
    etat.sortie = null;
    await expect(ouvrirSortie()).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    const horsIndex = { index: false, follow: false };
    expect(await pageSortie.generateMetadata()).toEqual({ title: 'Sortie de la communauté', robots: horsIndex });
    expect(await pageProfil.generateMetadata()).toEqual({ title: 'Profil de membre', robots: horsIndex });
    etat.langue = 'en';
    expect(await pageSortie.generateMetadata()).toEqual({ title: 'Community run', robots: horsIndex });
    expect(await pageProfil.generateMetadata()).toEqual({ title: 'Member profile', robots: horsIndex });
  });
});

describe('profil d’un membre, dans chaque langue', () => {
  const PROFIL: ProfilPublic = {
    id: 'membre-test',
    pseudo: 'test-membre',
    biographie: 'BIO-1',
    creeLe: '2026-01-31T15:00:00.000Z',
    estMoi: false,
    sorties: [
      { ...SORTIE, id: 'sortie-1', nbBravos: 1, nbCommentaires: 1 },
      { ...SORTIE, id: 'sortie-2', titre: 'TITRE-2', type: 'facile', nbBravos: 0, nbCommentaires: 3 },
    ],
  };

  it('un membre lit la présentation et les sorties partagées, puis peut signaler ou bloquer', async () => {
    etat.profil = PROFIL;
    for (const [langue, etapes, entete, avant, listees, apres, adresses] of [
      [
        'fr',
        ['Accueil', 'Communauté', 'test-membre'],
        ['Profil', 'BIO-1'],
        ['Membre depuis le 31 janvier 2026.', 'Sorties partagées'],
        [
          [
            ...['Sortie longue ·', '14 juin 2026', 'TITRE-1', 'Distance', '15,25 km', 'Durée', '1:30:00'],
            ...['Allure', '5:54 /km', '1 bravo · 1 commentaire'],
          ],
          [
            ...['Sortie facile ·', '14 juin 2026', 'TITRE-2', 'Distance', '15,25 km', 'Durée', '1:30:00'],
            ...['Allure', '5:54 /km', '0 bravo · 3 commentaires'],
          ],
        ],
        ['Signaler ou bloquer', ...signalement('fr', 'membre'), ...blocage.fr],
        ['/', '/communaute', '/communaute/sorties/sortie-1', '/communaute/sorties/sortie-2'],
      ],
      [
        'en',
        ['Home', 'Community', 'test-membre'],
        ['Profile', 'BIO-1'],
        ['Member since January 31, 2026.', 'Shared runs'],
        [
          [
            ...['Long run ·', 'June 14, 2026', 'TITRE-1', 'Distance', '15.25 km', 'Duration', '1:30:00'],
            ...['Pace', '5:54 /km', '1 kudos · 1 comment'],
          ],
          [
            ...['Easy run ·', 'June 14, 2026', 'TITRE-2', 'Distance', '15.25 km', 'Duration', '1:30:00'],
            ...['Pace', '5:54 /km', '0 kudos · 3 comments'],
          ],
        ],
        ['Report or block', ...signalement('en', 'membre'), ...blocage.en],
        ['/en', '/en/communaute', '/en/communaute/sorties/sortie-1', '/en/communaute/sorties/sortie-2'],
      ],
    ] as const) {
      const html = await rendre(langue, () => ouvrirProfil());
      expect(fil(html)).toEqual(etapes);
      for (const texte of entete) expect(textes(html), langue).toContain(texte);
      expect(cartes(html).map(textes), langue).toEqual(listees);
      expect(textes(corps(html)), langue).toEqual([...avant, ...listees.flat(), ...apres]);
      expect(liens(html)).toEqual(adresses);
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('sa propre page, sans présentation ni sortie : elle le dit, mène à Mon profil et n’offre ni signalement ni blocage', async () => {
    etat.profil = { ...PROFIL, biographie: '', estMoi: true, sorties: [] };
    for (const [langue, sansPresentation, attendus, profil] of [
      [
        'fr',
        'Pas encore de présentation.',
        [
          'Membre depuis le 31 janvier 2026.',
          'C’est votre page publique.',
          'Modifier mon profil',
          'Sorties partagées',
          'Aucune sortie partagée pour l’instant.',
        ],
        '/mon-espace/profil',
      ],
      [
        'en',
        'No bio yet.',
        [
          'Member since January 31, 2026.',
          'This is your public page.',
          'Edit my profile',
          'Shared runs',
          'No shared runs yet.',
        ],
        '/en/mon-espace/profil',
      ],
    ] as const) {
      const html = await rendre(langue, () => ouvrirProfil());
      expect(textes(html), langue).toContain(sansPresentation);
      expect(textes(corps(html)), langue).toEqual(attendus);
      expect(liens(corps(html))).toEqual([profil]);
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('le pseudo de l’adresse est décodé, et un profil fermé est introuvable', async () => {
    etat.profil = null;
    await expect(ouvrirProfil('Test%20membre')).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    expect(etat.appels).toEqual([['profil', { usagerId: 'compte-test', estAdmin: false }, 'Test membre']]);
  });
});

describe('fil : nom de l’auteur d’une sortie', () => {
  it('mène à son profil s’il est ouvert ; fermé, il se lit sans lien', async () => {
    etat.fil = [
      { ...SORTIE, id: 'une', auteur: { id: 'a', pseudo: 'test-ouvert', profilOuvert: true } },
      { ...SORTIE, id: 'deux', auteur: { id: 'b', pseudo: 'test-ferme', profilOuvert: false } },
    ];
    const html = await rendre('en', () => pageFil.default({ searchParams: Promise.resolve({}) }));
    const [ouvert = '', ferme = ''] = cartes(html);
    expect(textes(ouvert)).toContain('test-ouvert');
    expect(liens(ouvert)).toEqual(['/en/communaute/sorties/une', '/en/communaute/membres/test-ouvert']);
    expect(textes(ferme)).toContain('test-ferme');
    expect(liens(ferme)).toEqual(['/en/communaute/sorties/deux']);
  });
});

describe('fil : avis après un blocage', () => {
  const ouvrirFil = (requete: { avis?: string | string[]; page?: string }) => () =>
    pageFil.default({ searchParams: Promise.resolve(requete) });
  const AVIS = {
    fr: [
      'Membre bloqué : vous ne voyez plus ses sorties, ses commentaires ni son profil, et réciproquement. Vous pouvez le débloquer dans',
      'Mon profil',
      '.',
    ],
    en: [
      'Member blocked: you no longer see their runs, comments or profile, and they no longer see yours. You can unblock them in',
      'My profile',
      '.',
    ],
  };
  const avisDe = (html: string) => /<p [^>]*role="status"[^>]*>[\s\S]*?<\/p>/.exec(html)?.[0] ?? '';

  it('confirme le blocage dans la langue et mène à la liste des membres bloqués', async () => {
    for (const langue of LANGUES) {
      const html = await rendre(langue, ouvrirFil({ avis: 'membre-bloque' }));
      expect(textes(avisDe(html)), langue).toEqual(AVIS[langue]);
      const debut = langue === 'fr' ? '' : '/en';
      expect(liens(avisDe(html))).toEqual([`${debut}/mon-espace/profil#bloques-titre`]);
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('un autre code, un code répété ou une visite sans session n’affichent rien', async () => {
    for (const avis of [undefined, '', 'membre-debloque', 'constructor', ['membre-bloque', 'membre-bloque']]) {
      expect(avisDe(await rendre('fr', ouvrirFil(avis === undefined ? {} : { avis }))), String(avis)).toBe('');
    }
    etat.usager = null;
    expect(avisDe(await rendre('fr', ouvrirFil({ avis: 'membre-bloque' })))).toBe('');
  });
});

describe('formulaires d’un signalement et d’un commentaire, tels qu’un refus les laisse', () => {
  const afficherSignalement = (langue: Locale) =>
    rendre(langue, () => createElement(FormulaireSignalement, { cibleType: 'membre', cibleId: 'membre-test' }));
  const afficherCommentaire = (langue: Locale) =>
    rendre(langue, () => createElement(FormulaireCommentaire, { sortieId: 'sortie-test' }));
  /** Champ nommé, avec ce qui le suit jusqu'à la fin de son bloc : c'est là que se lit son erreur. */
  const champ = (html: string, nom: string) =>
    new RegExp(`<(?:select|textarea)[^>]* name="${nom}"[\\s\\S]*?(?=<div class="|$)`).exec(html)?.[0] ?? '';
  const choix = (html: string) =>
    [...champ(html, 'motif').matchAll(/<option ([^>]*)>/g)]
      .filter(([, attributs = '']) => attributs.includes('selected'))
      .map(([, attributs = '']) => /value="([^"]*)"/.exec(attributs)?.[1]);

  it('au départ, aucune raison n’est choisie, et aucun champ n’est en erreur', async () => {
    for (const langue of LANGUES) {
      const html = await afficherSignalement(langue);
      expect(champ(html, 'motif')).toMatch(/<option value="">(Choisissez une raison|Choose a reason)<\/option>/);
      expect(choix(html).filter((valeur) => valeur !== '')).toEqual([]);
      expect(html).not.toContain('aria-invalid');
      expect(html).not.toContain('field__error');
    }
  });

  it('après un refus, la raison choisie et les précisions restent, et l’erreur se lit sous les précisions', async () => {
    etat.formulaire = {
      message: 'MESSAGE-1',
      erreurs: { precision: 'ERREUR-1' },
      valeurs: { motif: 'autre', precision: 'abc' },
    };
    for (const langue of LANGUES) {
      const html = await afficherSignalement(langue);
      expect(html).toContain('role="alert">MESSAGE-1</p>');
      expect(choix(html), langue).toEqual(['autre']);
      expect(champ(html, 'motif')).not.toContain('field__error');
      expect(champ(html, 'motif')).not.toContain('aria-invalid');
      const precision = champ(html, 'precision');
      expect(precision).toContain('aria-invalid="true"');
      expect(precision).toContain('>abc</textarea>');
      const erreur = /<p id="([^"]+)" class="field__error">ERREUR-1<\/p>/.exec(precision)?.[1];
      expect(erreur).toBeDefined();
      expect(precision).toContain(`aria-describedby="${erreur}"`);
    }
    etat.formulaire = { message: 'MESSAGE-1', erreurs: { motif: 'ERREUR-2' }, valeurs: { motif: '', precision: '' } };
    const html = await afficherSignalement('fr');
    expect(champ(html, 'motif')).toContain('ERREUR-2');
    expect(champ(html, 'motif')).toContain('aria-invalid="true"');
    expect(champ(html, 'precision')).not.toContain('field__error');
  });

  it('un commentaire refusé garde son texte, avec l’erreur sous le champ', async () => {
    etat.formulaire = {
      message: 'MESSAGE-1',
      erreurs: { texte: 'ERREUR-1' },
      valeurs: { texte: COMMENTAIRE },
    };
    for (const langue of LANGUES) {
      const html = await afficherCommentaire(langue);
      expect(champ(html, 'texte')).toContain(`>${COMMENTAIRE}</textarea>`);
      expect(champ(html, 'texte')).toContain('ERREUR-1');
      expect(textes(html), langue).toEqual([
        'MESSAGE-1',
        ...formulaireCommentaire[langue].slice(0, 2),
        COMMENTAIRE,
        'ERREUR-1',
        ...formulaireCommentaire[langue].slice(2),
      ]);
    }
  });
});
