import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DECISION_HUMAINE, descriptionRegle, libelleRegle } from '@/lib/domain/moderation';
import type { AthleteDeCoach, EspaceCoach, ProgrammeCoach } from '@/lib/serveur/coaching';
import type { SignalementEquipe } from '@/lib/serveur/communaute';
import type { ContestationPourEquipe, DecisionPourAuteur, SignalementPourSignaleur } from '@/lib/serveur/moderation';
import type { Locale } from '@/lib/i18n/locales';
import { RESTE_FRANCAIS } from '../partages/reste-francais';

/**
 * Pages « Modération » et espace coach de Mon espace, rendues par le serveur dans chaque langue. Chaque cas possible
 * (décision en vigueur, levée, contestée, hors délai, contenu supprimé, mesures sur un profil ; suivi proposé ou actif,
 * programme à chaque statut) donne ses textes dans l'ordre, et rien d'autre ; les liens suivent la langue. Les deux
 * pages françaises de l'équipe qui s'adressent à l'auteur d'un contenu sont aussi rendues, pour vérifier que chaque
 * carte demande la bonne langue. Le compte connecté, la langue, les données et les actions sont simulés : les règles du
 * serveur sont dans tests/partages (moderation.ts, coaching-serveur.ts), les parcours complets dans
 * tests/e2e/langues.spec.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  decisions: [] as unknown[],
  signalements: [] as unknown[],
  contestationsEquipe: [] as unknown[],
  signalementsEquipe: [] as unknown[],
  estCoach: true,
  athletes: [] as unknown[],
  espace: null as unknown,
  /** Appels reçus par le serveur : nom de la fonction, puis ses arguments. */
  appels: [] as unknown[][],
}));

/** Fonction du serveur : note son appel et rend la donnée prévue par le test. */
const serveur = vi.hoisted(() => (nom: string, donnee: () => unknown) => async (...parametres: unknown[]) => {
  etat.appels.push([nom, ...parametres]);
  return donnee();
});

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', () => ({
  exigerUsager: serveur('exiger', () => ({ id: 'compte-test' })),
  usagerCourant: async () => ({ id: 'equipe-test', estAdmin: true }),
  vueDe: (usager: { id: string; estAdmin: boolean }) => ({ usagerId: usager.id, estAdmin: usager.estAdmin }),
}));
vi.mock('@/lib/serveur/moderation', () => ({
  decisionsPourAuteur: serveur('decisions', () => etat.decisions),
  signalementsDe: serveur('signalements', () => etat.signalements),
  contestationsPourEquipe: serveur('contestationsEquipe', () => etat.contestationsEquipe),
}));
vi.mock('@/lib/serveur/communaute', () => ({
  signalementsPourEquipe: serveur('signalementsEquipe', () => etat.signalementsEquipe),
}));
vi.mock('@/lib/serveur/coaching', () => ({
  estCoach: serveur('estCoach', () => etat.estCoach),
  athletesDeCoach: serveur('athletes', () => etat.athletes),
  espaceCoachPour: serveur('espace', () => etat.espace),
}));
vi.mock('@/lib/actions/moderation', () => ({ contesterUneDecision: async () => ({}) }));
vi.mock('@/lib/actions/administration', () => ({
  appliquerDecision: async () => ({}),
  repondreAContestation: async () => ({}),
}));
vi.mock('@/lib/actions/coaching', () => ({
  changerStatutProgrammeCoach: async () => ({}),
  enregistrerProgrammeCoach: async () => ({}),
}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const moderation = await import('@/app/mon-espace/moderation/page');
const athletes = await import('@/app/mon-espace/coach/page');
const suivi = await import('@/app/mon-espace/coach/athletes/[id]/page');
const signalementsEquipe = await import('@/app/administration/signalements/page');
const contestationsEquipe = await import('@/app/administration/contestations/page');

const LANGUES = ['fr', 'en'] as const;

/** Rendu d'une page dans une langue, sans les séparateurs de React, espaces insécables compris comme des espaces. */
async function rendre(langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.langue = langue;
  const contenu = await page();
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu)).replace(
    /[\u00a0\u202f]/g,
    ' ',
  );
}

const decoder = (texte: string) =>
  texte.replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&amp;', '&');

/** Textes d'un morceau de page, dans l'ordre, un par élément ; les noms donnés aux lecteurs d'écran d'abord. */
function textes(html: string): string[] {
  const noms = [...html.matchAll(/aria-label="([^"]*)"/g)].map(([, nom = '']) => nom);
  const visibles = html.split(/<[^>]*>/).map((texte) => texte.trim());
  return [...noms, ...visibles].filter((texte) => texte !== '').map(decoder);
}

/** Cartes d'une liste (décisions, athlètes, programmes). */
function cartes(html: string): string[] {
  return [...html.matchAll(/<article [\s\S]*?<\/article>/g)].map(([carte]) => carte);
}

const liens = (html: string) =>
  [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>/g)].map(([balise, href = '']) =>
    balise.includes('hrefLang') ? `${href} (autre langue)` : href,
  );

/** Étapes du fil d'Ariane, dans l'ordre. */
const fil = (html: string) => textes(/<ol class="crumbs">[\s\S]*?<\/ol>/.exec(html)?.[0] ?? '');

/** Aucun texte de la page anglaise n'est resté en français. */
function verifierAnglais(html: string) {
  for (const texte of textes(html)) expect(texte).not.toMatch(RESTE_FRANCAIS);
}

beforeEach(() => {
  etat.langue = 'fr';
  etat.decisions = [];
  etat.signalements = [];
  etat.contestationsEquipe = [];
  etat.signalementsEquipe = [];
  etat.estCoach = true;
  etat.athletes = [];
  etat.espace = null;
  etat.appels.length = 0;
});

describe('« Modération », dans chaque langue', () => {
  // Textes écrits par des personnes : montrés tels quels, sans mot d'une langue pour ne pas brouiller la vérification.
  const EXPLICATION = 'EXPLICATION-1';
  const CONTESTATION = 'CONTESTATION-1';
  const REPONSE = 'REPONSE-1';
  const NEUTRE = 'membre-0a1b2c';

  const decision = (langue: Locale, autres: Partial<DecisionPourAuteur>): DecisionPourAuteur => ({
    id: 'decision-test',
    contenu: { type: 'sortie', disponible: true, titre: 'TITRE-1', extrait: null },
    lienSortie: null,
    regle: libelleRegle('spam', langue),
    regleDescription: descriptionRegle('spam', langue),
    explication: EXPLICATION,
    decideLe: '2026-06-01T15:00:00.000Z',
    etat: 'en-vigueur',
    leveeLe: null,
    contestation: 'aucune',
    contestationTexte: '',
    contesteLe: null,
    reponse: '',
    reponduLe: null,
    contestable: false,
    finDelai: '2026-12-01T15:00:00.000Z',
    ...autres,
  });

  /** Ce que toute décision donne : la règle, l'explication telle qu'écrite et la façon dont elle a été prise. */
  const motifs = {
    fr: [
      'Règle appliquée :',
      'Ni spam ni publicité. Pas de messages répétés, de liens commerciaux ni de promotion non sollicitée.',
      'Explication de l’équipe :',
      EXPLICATION,
      DECISION_HUMAINE.fr,
    ],
    en: [
      'Rule applied:',
      'No spam or advertising. No repeated messages, commercial links or unsolicited promotion.',
      'Explanation from the team:',
      EXPLICATION,
      DECISION_HUMAINE.en,
    ],
  };
  const profil = (autres: object, extrait: string | null = null) => ({
    type: 'membre' as const,
    disponible: true,
    extrait,
    profil: { pseudoRemplace: false, ancienPseudo: '', pseudoAttribue: '', presentationRetiree: false, ...autres },
  });
  const levee = { etat: 'levee' as const, leveeLe: '2026-06-20T15:00:00.000Z' };
  const contestee = { contestationTexte: CONTESTATION, contesteLe: '2026-06-05T15:00:00.000Z' };
  const repondue = { reponse: REPONSE, reponduLe: '2026-06-19T15:00:00.000Z' };

  /** Chaque cas : la décision, puis ses textes avant et après les motifs communs, par langue. */
  const CAS: [
    string,
    Record<Locale, Partial<DecisionPourAuteur>>,
    Record<Locale, { avant: string[]; apres: string[]; liens: string[] }>,
  ][] = [
    [
      'commentaire masqué, contestable : le délai à l’heure près, puis la contestation',
      {
        fr: {
          contenu: {
            type: 'commentaire',
            disponible: true,
            titre: 'Commentaire sur « TITRE-1 »',
            extrait: 'EXTRAIT-1',
          },
          contestable: true,
        },
        en: {
          contenu: { type: 'commentaire', disponible: true, titre: 'Comment on “TITRE-1”', extrait: 'EXTRAIT-1' },
          contestable: true,
        },
      },
      {
        fr: {
          avant: ['Décision du 1 juin 2026 · Contenu masqué', 'Commentaire sur « TITRE-1 »', 'EXTRAIT-1'],
          apres: [
            'Vous pouvez contester cette décision jusqu’au 1 décembre 2026 à 10 h 00 (heure de Montréal).',
            'Contester cette décision',
            'Pourquoi contestez-vous cette décision ?',
            'Une personne de l’équipe RUNAX réexamine le contenu et vous répond sur cette page. Vous ne pouvez contester qu’une fois.',
            'Envoyer la contestation',
          ],
          liens: [],
        },
        en: {
          avant: ['Decision of June 1, 2026 · Content hidden', 'Comment on “TITRE-1”', 'EXTRAIT-1'],
          apres: [
            'You can appeal this decision until December 1, 2026 at 10:00 a.m. (Montréal time).',
            'Appeal this decision',
            'Why are you appealing this decision?',
            'A person on the RUNAX team re-examines the content and answers you on this page. You can appeal only once.',
            'Send the appeal',
          ],
          liens: [],
        },
      },
    ],
    [
      'sortie masquée, délai passé : plus de formulaire',
      { fr: { lienSortie: '/mon-espace/sorties/abc' }, en: { lienSortie: '/mon-espace/sorties/abc' } },
      {
        fr: {
          avant: ['Décision du 1 juin 2026 · Contenu masqué', 'TITRE-1'],
          apres: ['Le délai pour contester cette décision est passé.'],
          liens: ['/mon-espace/sorties/abc'],
        },
        en: {
          avant: ['Decision of June 1, 2026 · Content hidden', 'TITRE-1'],
          apres: ['The time limit to appeal this decision has passed.'],
          liens: ['/en/mon-espace/sorties/abc'],
        },
      },
    ],
    [
      'contenu supprimé depuis : plus rien à contester',
      {
        fr: { contenu: { type: 'sortie', disponible: false, titre: 'TITRE-1', extrait: null } },
        en: { contenu: { type: 'sortie', disponible: false, titre: 'TITRE-1', extrait: null } },
      },
      {
        fr: {
          avant: ['Décision du 1 juin 2026 · Contenu masqué', 'TITRE-1'],
          apres: ['Le contenu a été supprimé : il n’y a plus rien à contester.'],
          liens: [],
        },
        en: {
          avant: ['Decision of June 1, 2026 · Content hidden', 'TITRE-1'],
          apres: ['The content has been deleted: there is nothing left to appeal.'],
          liens: [],
        },
      },
    ],
    [
      'contenu rétabli par l’équipe, sans contestation',
      { fr: levee, en: levee },
      {
        fr: {
          avant: ['Décision du 1 juin 2026 · Contenu rétabli le 20 juin 2026', 'TITRE-1'],
          apres: ['La décision a été levée : le contenu est de nouveau visible.'],
          liens: [],
        },
        en: {
          avant: ['Decision of June 1, 2026 · Content restored on June 20, 2026', 'TITRE-1'],
          apres: ['The decision has been lifted: the content is visible again.'],
          liens: [],
        },
      },
    ],
    [
      'contestation en cours : le texte envoyé, sans réponse ni formulaire',
      { fr: { contestation: 'ouverte', ...contestee }, en: { contestation: 'ouverte', ...contestee } },
      {
        fr: {
          avant: ['Décision du 1 juin 2026 · Contenu masqué', 'TITRE-1'],
          apres: ['Votre contestation du 5 juin 2026 :', CONTESTATION, 'Contestation en cours d’examen'],
          liens: [],
        },
        en: {
          avant: ['Decision of June 1, 2026 · Content hidden', 'TITRE-1'],
          apres: ['Your appeal of June 5, 2026:', CONTESTATION, 'Appeal under review'],
          liens: [],
        },
      },
    ],
    [
      'contestation rejetée : la réponse de l’équipe',
      {
        fr: { contestation: 'rejetee', ...contestee, ...repondue },
        en: { contestation: 'rejetee', ...contestee, ...repondue },
      },
      {
        fr: {
          avant: ['Décision du 1 juin 2026 · Contenu masqué', 'TITRE-1'],
          apres: [
            'Votre contestation du 5 juin 2026 :',
            CONTESTATION,
            'Contestation examinée : décision maintenue',
            'Réponse de l’équipe du 19 juin 2026 :',
            REPONSE,
          ],
          liens: [],
        },
        en: {
          avant: ['Decision of June 1, 2026 · Content hidden', 'TITRE-1'],
          apres: [
            'Your appeal of June 5, 2026:',
            CONTESTATION,
            'Appeal reviewed: decision maintained',
            'Answer from the team on June 19, 2026:',
            REPONSE,
          ],
          liens: [],
        },
      },
    ],
    [
      'mesures sur un profil : ancien pseudo et présentation gardés le temps de la contestation',
      {
        fr: {
          contenu: {
            titre: 'Votre profil',
            ...profil(
              { pseudoRemplace: true, ancienPseudo: 'test-ancien', pseudoAttribue: NEUTRE, presentationRetiree: true },
              'EXTRAIT-1',
            ),
          },
        },
        en: {
          contenu: {
            titre: 'Your profile',
            ...profil(
              { pseudoRemplace: true, ancienPseudo: 'test-ancien', pseudoAttribue: NEUTRE, presentationRetiree: true },
              'EXTRAIT-1',
            ),
          },
        },
      },
      {
        fr: {
          avant: [
            'Décision du 1 juin 2026 · Mesure en vigueur sur votre profil',
            'Votre profil',
            `Pseudo « test-ancien » remplacé par « ${NEUTRE} ».`,
            'Présentation retirée du profil ; la voici, gardée le temps de la contestation :',
            'EXTRAIT-1',
          ],
          apres: ['Le délai pour contester cette décision est passé.'],
          liens: ['/mon-espace/profil'],
        },
        en: {
          avant: [
            'Decision of June 1, 2026 · Measure in effect on your profile',
            'Your profile',
            `Username “test-ancien” replaced with “${NEUTRE}”.`,
            'Bio removed from the profile; here it is, kept for the time allowed to appeal:',
            'EXTRAIT-1',
          ],
          apres: ['The time limit to appeal this decision has passed.'],
          liens: ['/en/mon-espace/profil'],
        },
      },
    ],
    [
      'mesure levée sur un profil, sans contestation : l’ancien pseudo n’est plus gardé',
      {
        fr: {
          contenu: { titre: 'Votre profil', ...profil({ pseudoRemplace: true, pseudoAttribue: NEUTRE }) },
          ...levee,
        },
        en: {
          contenu: { titre: 'Your profile', ...profil({ pseudoRemplace: true, pseudoAttribue: NEUTRE }) },
          ...levee,
        },
      },
      {
        fr: {
          avant: [
            'Décision du 1 juin 2026 · Mesure levée le 20 juin 2026',
            'Votre profil',
            `Pseudo remplacé par « ${NEUTRE} ».`,
          ],
          apres: ['La décision a été levée.'],
          liens: ['/mon-espace/profil'],
        },
        en: {
          avant: [
            'Decision of June 1, 2026 · Measure lifted on June 20, 2026',
            'Your profile',
            `Username replaced with “${NEUTRE}”.`,
          ],
          apres: ['The decision has been lifted.'],
          liens: ['/en/mon-espace/profil'],
        },
      },
    ],
    [
      'contestation acceptée sur un profil : ce qui a été rendu',
      {
        fr: {
          contenu: { titre: 'Votre profil', ...profil({ presentationRetiree: true }) },
          ...levee,
          contestation: 'acceptee',
          ...contestee,
          ...repondue,
        },
        en: {
          contenu: { titre: 'Your profile', ...profil({ presentationRetiree: true }) },
          ...levee,
          contestation: 'acceptee',
          ...contestee,
          ...repondue,
        },
      },
      {
        fr: {
          avant: [
            'Décision du 1 juin 2026 · Mesure levée le 20 juin 2026',
            'Votre profil',
            'Présentation retirée du profil.',
          ],
          apres: [
            'Votre contestation du 5 juin 2026 :',
            CONTESTATION,
            'Contestation acceptée : décision levée',
            'Ce qui avait été retiré vous a été rendu, sauf si vous l’aviez remplacé entre-temps : votre nouveau choix a été gardé, et votre ancien pseudo peut de nouveau être choisi dans Mon profil.',
            'Réponse de l’équipe du 19 juin 2026 :',
            REPONSE,
          ],
          liens: ['/mon-espace/profil'],
        },
        en: {
          avant: [
            'Decision of June 1, 2026 · Measure lifted on June 20, 2026',
            'Your profile',
            'Bio removed from the profile.',
          ],
          apres: [
            'Your appeal of June 5, 2026:',
            CONTESTATION,
            'Appeal accepted: decision lifted',
            'What had been removed was given back to you, unless you had replaced it in the meantime: your new choice was kept, and your previous username can be chosen again in My profile.',
            'Answer from the team on June 19, 2026:',
            REPONSE,
          ],
          liens: ['/en/mon-espace/profil'],
        },
      },
    ],
  ];

  it.each(CAS)('%s', async (_nom, donnees, attendus) => {
    for (const langue of LANGUES) {
      etat.decisions = [decision(langue, donnees[langue])];
      const html = await rendre(langue, () => moderation.default());
      const [carte = '', ...autres] = cartes(html);
      expect(autres).toEqual([]);
      const { avant, apres, liens: adresses } = attendus[langue];
      expect(textes(carte), langue).toEqual([...avant, ...motifs[langue], ...apres]);
      expect(liens(carte), langue).toEqual(adresses);
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('sans décision ni signalement : la page le dit, avec son titre, son fil et ses liens dans la langue', async () => {
    for (const [langue, etapes, decisions, signalements, adresses] of [
      [
        'fr',
        ['Accueil', 'Mon espace', 'Modération'],
        'Aucune décision ne concerne vos contenus.',
        'Vous n’avez envoyé aucun signalement.',
        ['/', '/mon-espace', '/mon-espace/profil'],
      ],
      [
        'en',
        ['Home', 'My space', 'Moderation'],
        'No decision concerns your content.',
        'You have not sent any reports.',
        ['/en', '/en/mon-espace', '/en/mon-espace/profil'],
      ],
    ] as const) {
      const html = await rendre(langue, () => moderation.default());
      const titre = etapes[2];
      expect(fil(html)).toEqual(etapes);
      for (const texte of [decisions, signalements]) expect(textes(html), langue).toContain(texte);
      expect(html).toContain(`<h1>${titre}</h1>`);
      expect(liens(html)).toEqual(adresses);
      expect(html).not.toContain('<table');
      expect(html).not.toContain('<article');
      // Hors indexation dans chaque langue ; le titre de l'onglet suit la langue.
      expect(await moderation.generateMetadata()).toEqual({ title: titre, robots: { index: false, follow: false } });
      // Le serveur reçoit la langue de la page ; la connexion demandée garde la page française comme retour.
      expect(etat.appels.splice(0)).toEqual([
        ['exiger', '/mon-espace/moderation'],
        ['decisions', 'compte-test', langue],
        ['signalements', 'compte-test', langue],
      ]);
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('les signalements envoyés : un tableau nommé, sa date de fermeture seulement quand il est fermé', async () => {
    const signalement = (autres: Partial<SignalementPourSignaleur>): SignalementPourSignaleur => ({
      id: 'signalement-test',
      type: 'TYPE-1',
      motif: 'MOTIF-1',
      creeLe: '2026-08-03T15:00:00.000Z',
      statut: 'STATUT-1',
      fermeLe: null,
      ...autres,
    });
    etat.signalements = [
      signalement({}),
      signalement({ id: 'signalement-ferme', statut: 'STATUT-2', fermeLe: '2026-08-05T15:00:00.000Z' }),
    ];
    for (const [langue, attendus] of [
      [
        'fr',
        [
          'Signalements envoyés, du plus récent au plus ancien',
          ...['Envoyé le', 'Contenu', 'Raison', 'Suite donnée'],
          ...['3 août 2026', 'TYPE-1', 'MOTIF-1', 'STATUT-1'],
          ...['3 août 2026', 'TYPE-1', 'MOTIF-1', 'STATUT-2 (le 5 août 2026)'],
        ],
      ],
      [
        'en',
        [
          'Reports sent, most recent first',
          ...['Sent on', 'Content', 'Reason', 'Outcome'],
          ...['August 3, 2026', 'TYPE-1', 'MOTIF-1', 'STATUT-1'],
          ...['August 3, 2026', 'TYPE-1', 'MOTIF-1', 'STATUT-2 (on August 5, 2026)'],
        ],
      ],
    ] as const) {
      const html = await rendre(langue, () => moderation.default());
      expect(textes(/<table[\s\S]*<\/table>/.exec(html)?.[0] ?? ''), langue).toEqual(attendus);
      if (langue === 'en') verifierAnglais(html);
    }
  });
});

describe('espace coach, dans chaque langue', () => {
  /** Une page introuvable s'arrête avec l'erreur 404 de Next.js. */
  const introuvable = (page: () => Promise<ReactNode>) =>
    expect(page()).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);

  it('la liste des athlètes : suivi ouvert quand il est actif, attente de l’accord sinon ; le nombre est accordé', async () => {
    const athlete = (autres: Partial<AthleteDeCoach>): AthleteDeCoach => ({
      affectationId: 'affectation-test',
      athletePseudo: 'test-athlete',
      statut: 'active',
      proposeeLe: '2026-06-01T15:00:00.000Z',
      nbProgrammesPublies: 0,
      ...autres,
    });
    etat.athletes = [
      athlete({ nbProgrammesPublies: 2 }),
      athlete({ affectationId: 'affectation-un', nbProgrammesPublies: 1 }),
      athlete({ affectationId: 'affectation-proposee', statut: 'proposee' }),
    ];
    for (const [langue, etapes, titre, attendus, adresses] of [
      [
        'fr',
        ['Accueil', 'Mon espace', 'Espace coach'],
        'Mes athlètes',
        [
          ['Active · 2 programmes publiés', 'test-athlete', 'Ouvrir le suivi'],
          ['Active · 1 programme publié', 'test-athlete', 'Ouvrir le suivi'],
          [
            'En attente de l’accord · 0 programme publié',
            'test-athlete',
            'En attente de l’accord de l’athlète : vous pourrez rédiger un programme après son accord.',
          ],
        ],
        ['/mon-espace/coach/athletes/affectation-test', '/mon-espace/coach/athletes/affectation-un'],
      ],
      [
        'en',
        ['Home', 'My space', 'Coach area'],
        'My athletes',
        [
          ['Active · 2 published programs', 'test-athlete', 'Open the coaching page'],
          ['Active · 1 published program', 'test-athlete', 'Open the coaching page'],
          [
            'Awaiting acceptance · 0 published programs',
            'test-athlete',
            'Waiting for the athlete to accept: you can write a program after that.',
          ],
        ],
        ['/en/mon-espace/coach/athletes/affectation-test', '/en/mon-espace/coach/athletes/affectation-un'],
      ],
    ] as const) {
      const html = await rendre(langue, () => athletes.default());
      expect(fil(html)).toEqual(etapes);
      expect(html).toContain(`<h1>${titre}</h1>`);
      expect(cartes(html).map(textes), langue).toEqual(attendus);
      expect(cartes(html).flatMap(liens), langue).toEqual(adresses);
      // L'onglet nomme l'espace, comme la dernière étape du fil ; le titre de la page nomme la liste.
      expect(await athletes.generateMetadata()).toEqual({
        title: etapes[2],
        robots: { index: false, follow: false },
      });
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('sans athlète, la page le dit ; sans le rôle coach, elle n’existe pas', async () => {
    for (const [langue, vide] of [
      ['fr', 'Aucun athlète rattaché pour l’instant. L’équipe RUNAX rattache les athlètes à chaque coach.'],
      ['en', 'No athletes assigned yet. The RUNAX team assigns athletes to each coach.'],
    ] as const) {
      etat.estCoach = true;
      const html = await rendre(langue, () => athletes.default());
      expect(textes(html), langue).toContain(vide);
      expect(html).not.toContain('<article');
      etat.estCoach = false;
      etat.appels.length = 0;
      await introuvable(() => athletes.default());
      // Rien n'est lu pour une personne sans le rôle.
      expect(etat.appels).toEqual([
        ['exiger', '/mon-espace/coach'],
        ['estCoach', 'compte-test'],
      ]);
    }
  });

  const params = Promise.resolve({ id: 'affectation-test' });
  const ouvrir = (avis?: string | string[]) => () =>
    suivi.default({ params, searchParams: Promise.resolve(avis === undefined ? {} : { avis }) });
  const espace = (programmes: ProgrammeCoach[]): EspaceCoach => ({
    affectationId: 'affectation-test',
    athletePseudo: 'test-athlete',
    programmes,
  });

  it('le suivi d’une personne : chaque statut a son nom, ses dates et ses boutons ; le programme reste tel qu’écrit', async () => {
    const programme = (autres: Partial<ProgrammeCoach>): ProgrammeCoach => ({
      id: 'programme-test',
      titre: 'TITRE-1',
      contenu: 'PROGRAMME-1',
      statut: 'brouillon',
      modifieLe: '2026-06-02T15:00:00.000Z',
      publieLe: null,
      ...autres,
    });
    etat.espace = espace([
      programme({}),
      programme({ id: 'programme-publie', statut: 'publie', publieLe: '2026-06-01T15:00:00.000Z' }),
      programme({ id: 'programme-archive', statut: 'archive', publieLe: '2026-06-01T15:00:00.000Z' }),
    ]);
    for (const [langue, etapes, page, meta, fin] of [
      [
        'fr',
        ['Accueil', 'Espace coach', 'test-athlete'],
        ['Suivi de test-athlete', 'Nouveau programme', 'Programmes', 'Créer le brouillon'],
        [
          ['Brouillon · modifié le 2 juin 2026', 'Publier', 'Archiver'],
          [
            'Publié · modifié le 2 juin 2026 · dernière publication le 1 juin 2026',
            'Repasser en brouillon',
            'Archiver',
          ],
          [
            'Archivé · modifié le 2 juin 2026 · dernière publication le 1 juin 2026',
            'Repasser en brouillon',
            'Publier',
          ],
        ],
        [
          'Modifier ce programme',
          'Un programme publié se modifie en direct : l’athlète voit tout de suite la nouvelle version.',
          'Titre du programme',
          'Contenu',
          'Texte libre : séances, consignes, durées. Il ne remplace pas un avis médical.',
          'PROGRAMME-1',
          'Enregistrer les modifications',
        ],
      ],
      [
        'en',
        ['Home', 'Coach area', 'test-athlete'],
        ['Coaching for test-athlete', 'New program', 'Programs', 'Create the draft'],
        [
          ['Draft · edited on June 2, 2026', 'Publish', 'Archive'],
          ['Published · edited on June 2, 2026 · last published on June 1, 2026', 'Move back to draft', 'Archive'],
          ['Archived · edited on June 2, 2026 · last published on June 1, 2026', 'Move back to draft', 'Publish'],
        ],
        [
          'Edit this program',
          'A published program is edited live: the athlete sees the new version right away.',
          'Program title',
          'Content',
          'Free text: sessions, instructions, durations. It does not replace medical advice.',
          'PROGRAMME-1',
          'Save changes',
        ],
      ],
    ] as const) {
      const html = await rendre(langue, ouvrir());
      expect(fil(html)).toEqual(etapes);
      for (const texte of page) expect(textes(html), langue).toContain(texte);
      expect(
        cartes(html).map((carte) => {
          const [entete = '', titre = '', contenu = '', ...suite] = textes(carte);
          expect([titre, contenu]).toEqual(['TITRE-1', 'PROGRAMME-1']);
          expect(suite.slice(-fin.length), langue).toEqual(fin);
          return [entete, ...suite.slice(0, -fin.length)];
        }),
      ).toEqual(meta);
      // Le fil d'Ariane mène à la liste des athlètes et la mention santé à l'avertissement, dans la langue.
      const prefixe = langue === 'en' ? '/en' : '';
      expect(liens(html)).toEqual([
        prefixe || '/',
        `${prefixe}/mon-espace/coach`,
        `${prefixe}/legal/avertissement-sante`,
      ]);
      expect(html).not.toContain('role="status"');
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('un avis connu s’affiche dans la langue, un code inventé ou répété n’affiche rien ; hors d’un suivi actif, la page n’existe pas', async () => {
    etat.espace = espace([]);
    for (const [langue, titre, avis, vide] of [
      [
        'fr',
        'Suivi athlète',
        'Programme publié. L’athlète le voit pendant que le suivi est actif.',
        'Aucun programme pour l’instant.',
      ],
      [
        'en',
        'Athlete coaching',
        'Program published. The athlete sees it while the coaching is active.',
        'No programs yet.',
      ],
    ] as const) {
      const html = await rendre(langue, ouvrir('programme-publie'));
      expect(html).toMatch(/<p [^>]*role="status"[^>]*>|<div [^>]*role="status"[^>]*>/);
      expect(textes(html), langue).toContain(avis);
      expect(textes(html), langue).toContain(vide);
      for (const code of ['texte-invente', ['programme-publie', 'programme-publie']]) {
        const sans = await rendre(langue, ouvrir(code));
        expect(sans).not.toContain('role="status"');
        expect(sans).not.toContain('texte-invente');
      }
      expect(await suivi.generateMetadata()).toEqual({ title: titre, robots: { index: false, follow: false } });
      if (langue === 'en') verifierAnglais(html);
    }
    etat.espace = null;
    etat.appels.length = 0;
    await introuvable(ouvrir());
    expect(etat.appels).toEqual([
      ['exiger', '/mon-espace/coach/athletes/affectation-test'],
      ['espace', 'compte-test', 'affectation-test'],
    ]);
  });
});

describe('pages de l’équipe, en français : chaque carte suit la langue de la personne visée', () => {
  /** Langue demandée par chaque carte : « en » si elle demande d'écrire en anglais et marque le champ ainsi. */
  const languesDemandees = (html: string, champ: string) =>
    cartes(html).map((carte) => {
      const demande = carte.includes('Cette personne reçoit ses courriels en anglais.');
      const zone = new RegExp(`<textarea [^>]*name="${champ}"[^>]*>`).exec(carte)?.[0] ?? '';
      expect(zone, carte).not.toBe('');
      expect(zone.includes(' lang="en"')).toBe(demande);
      return demande ? 'en' : 'fr';
    });

  it('Signalements : l’explication d’un masquage', async () => {
    const signalement = (langueAuteur: Locale): SignalementEquipe => ({
      id: `signalement-${langueAuteur}`,
      motif: 'MOTIF-1',
      precision: '',
      creeLe: '2026-08-03T15:00:00.000Z',
      statut: 'ouvert',
      fermeLe: null,
      cible: {
        type: 'sortie',
        disponible: true,
        titre: 'TITRE-1',
        detail: '',
        auteur: 'test-coureur',
        langueAuteur,
        masquee: false,
      },
    });
    etat.signalementsEquipe = [signalement('en'), signalement('fr'), signalement('en')];
    const html = await rendre('fr', () => signalementsEquipe.default());
    expect(languesDemandees(html, 'explication')).toEqual(['en', 'fr', 'en']);
    expect(etat.appels).toEqual([['signalementsEquipe', { usagerId: 'equipe-test', estAdmin: true }]]);
  });

  it('Contestations : la réponse à l’auteur', async () => {
    const contestation = (langueAuteur: Locale): ContestationPourEquipe => ({
      decisionId: `decision-${langueAuteur}`,
      contenu: { type: 'sortie', disponible: true, titre: 'TITRE-1', extrait: null },
      auteur: 'test-coureur',
      langueAuteur,
      regle: 'REGLE-1',
      explication: 'EXPLICATION-1',
      decideLe: '2026-06-01T15:00:00.000Z',
      contestationTexte: 'CONTESTATION-1',
      contesteLe: '2026-06-10T15:00:00.000Z',
    });
    etat.contestationsEquipe = [contestation('fr'), contestation('en')];
    const html = await rendre('fr', () => contestationsEquipe.default());
    expect(languesDemandees(html, 'reponse')).toEqual(['fr', 'en']);
    expect(etat.appels).toEqual([['contestationsEquipe', { usagerId: 'equipe-test', estAdmin: true }]]);
  });
});
