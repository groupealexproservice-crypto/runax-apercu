import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DECISION_HUMAINE, descriptionRegle, libelleRegle } from '@/lib/domain/moderation';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '@/lib/domain/validation';
import { remplir } from '@/lib/i18n/remplir';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';
import type { AthleteDeCoach, EspaceCoach, ProgrammeCoach } from '@/lib/serveur/coaching';
import type { SignalementEquipe } from '@/lib/serveur/communaute';
import type { SortieJournal } from '@/lib/serveur/journal';
import type { AlerteSuiviStockee, BilanRecuperationStocke } from '@/lib/serveur/modele';
import type { ContestationPourEquipe, DecisionPourAuteur, SignalementPourSignaleur } from '@/lib/serveur/moderation';
import type { Locale } from '@/lib/i18n/locales';
import { cartes, fil, liens, textes, verifierAnglais } from '../partages/pages-rendues';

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
  /** Alertes ouvertes de chaque suivi, par affectation ; journal, bilans et plans de la personne ouverte. */
  alertes: new Map<string, unknown[]>(),
  sorties: [] as unknown[] | null,
  /** Vue d'ensemble : une ligne par suivi actif. */
  ensemble: new Map<string, unknown>(),
  bilans: [] as unknown[],
  plans: [] as unknown[],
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
vi.mock('@/lib/serveur/pilotage', () => ({
  alertesDesAthletes: serveur('alertes', () => etat.alertes),
  postePourCoach: serveur('poste', () => ({
    synthese: null,
    alertes: [...etat.alertes.values()].flat(),
    preference: null,
    rappels: [],
  })),
}));
vi.mock('@/lib/serveur/acces-coach', () => ({
  empreinteAcces: serveur('acces', () => 'fixe'),
  empreinteDesAcces: serveur('accesDeTous', () => 'fixe'),
}));
vi.mock('@/lib/serveur/journal', () => ({
  ensemblePourCoach: serveur('ensemble', () => etat.ensemble),
  journalPourCoach: serveur('journal', () => etat.sorties),
}));
vi.mock('@/lib/serveur/performance-lab', () => ({
  selectionPourCoach: serveur('selectionLab', () => [
    { id: 'sortie-lab', date: '2026-06-10', metres: 10_000, dureeS: 2400 },
  ]),
  avisLabPourCoach: serveur('avisLab', () => []),
  coursePourCoach: serveur('courseLab', () => null),
  testsPourCoach: serveur('testsLab', () => [
    {
      id: 'test-lab',
      date: '2026-06-10',
      protocole: '10km',
      distanceM: 10_000,
      dureeS: 2520,
      valideHumain: false,
    },
  ]),
}));
vi.mock('@/lib/actions/performance-lab', () => ({
  proposerAvisCoachLab: async () => ({}),
  publierAvisCoachLab: async () => ({}),
  validerTestCoachLab: async () => ({}),
}));
vi.mock('@/lib/serveur/recuperation', () => ({
  bilansDe: serveur('bilans', () => etat.bilans),
  bilansPourCoach: serveur('bilans', () => etat.bilans),
}));
vi.mock('@/lib/serveur/plans-enregistres', () => ({ plansPourCoach: serveur('plans', () => etat.plans) }));
vi.mock('@/lib/serveur/references-allure', () => ({ referencePourCoach: serveur('reference', () => null) }));
vi.mock('@/lib/actions/pilotage', () => ({ deciderAlerteCoach: async () => ({}) }));
vi.mock('@/lib/actions/plans', () => ({
  proposerEcartCoach: async () => ({}),
  repondreReference: async () => ({}),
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

beforeEach(() => {
  etat.langue = 'fr';
  etat.decisions = [];
  etat.signalements = [];
  etat.contestationsEquipe = [];
  etat.signalementsEquipe = [];
  etat.estCoach = true;
  etat.athletes = [];
  etat.espace = null;
  etat.alertes = new Map();
  etat.sorties = [];
  etat.ensemble = new Map();
  etat.bilans = [];
  etat.plans = [];
  etat.appels.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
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
          avant: ['Décision du 1er juin 2026 · Contenu masqué', 'Commentaire sur « TITRE-1 »', 'EXTRAIT-1'],
          apres: [
            'Vous pouvez contester cette décision jusqu’au 1er décembre 2026 à 10 h 00 (heure de Montréal).',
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
          avant: ['Décision du 1er juin 2026 · Contenu masqué', 'TITRE-1'],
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
          avant: ['Décision du 1er juin 2026 · Contenu masqué', 'TITRE-1'],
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
          avant: ['Décision du 1er juin 2026 · Contenu rétabli le 20 juin 2026', 'TITRE-1'],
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
          avant: ['Décision du 1er juin 2026 · Contenu masqué', 'TITRE-1'],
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
          avant: ['Décision du 1er juin 2026 · Contenu masqué', 'TITRE-1'],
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
            'Décision du 1er juin 2026 · Mesure en vigueur sur votre profil',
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
            'Décision du 1er juin 2026 · Mesure levée le 20 juin 2026',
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
            'Décision du 1er juin 2026 · Mesure levée le 20 juin 2026',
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

  const athlete = (autres: Partial<AthleteDeCoach>): AthleteDeCoach => ({
    affectationId: 'affectation-test',
    athleteId: 'compte-athlete',
    athletePseudo: 'test-athlete',
    statut: 'active',
    proposeeLe: '2026-06-01T15:00:00.000Z',
    debut: '2026-01-01',
    nbProgrammesPublies: 0,
    ...autres,
  });
  const alerte = (autres: Partial<AlerteSuiviStockee>): AlerteSuiviStockee => ({
    id: 'alerte-test',
    athleteId: 'compte-athlete',
    code: 'silence',
    statut: 'a_valider_coach',
    fenetreFin: '2026-06-10',
    detail: 'Aucune séance sur 7 jours alors qu’un programme est publié.',
    detecteeLe: '2026-06-10T15:00:00.000Z',
    decideeLe: null,
    motifDecision: null,
    ...autres,
  });
  const ouvrirListe =
    (parametres: { athlete?: string | string[]; q?: string | string[] } = {}) =>
    () =>
      athletes.default({ searchParams: Promise.resolve(parametres) });
  /** Résumé de la personne choisie, à droite de la liste. */
  const resume = (html: string) => /<section [^>]*aria-labelledby="resume-titre"[\s\S]*$/.exec(html)?.[0] ?? '';

  it('la liste des athlètes : suivi ouvert quand il est actif, attente de l’accord sinon ; les nombres sont accordés', async () => {
    etat.athletes = [
      athlete({ nbProgrammesPublies: 2 }),
      athlete({ affectationId: 'affectation-un', athletePseudo: 'test-seconde', nbProgrammesPublies: 1 }),
      athlete({ affectationId: 'affectation-proposee', athletePseudo: 'test-troisieme', statut: 'proposee' }),
    ];
    etat.alertes = new Map([['affectation-un', [alerte({})]]]);
    for (const [langue, etapes, titre, attendus, adresses] of [
      [
        'fr',
        ['Accueil', 'Mon espace', 'Espace coach'],
        'Mes athlètes',
        [
          ['Active · 2 programmes publiés', 'test-athlete', 'Aucune alerte à examiner', 'Ouvrir le suivi'],
          ['Active · 1 programme publié', 'test-seconde', '1 alerte à examiner', 'Ouvrir le suivi'],
          [
            'En attente de l’accord · 0 programme publié',
            'test-troisieme',
            'En attente de l’accord de l’athlète : vous pourrez rédiger un programme après son accord.',
          ],
        ],
        [
          '/mon-espace/coach?athlete=affectation-test',
          '/mon-espace/coach/athletes/affectation-test',
          '/mon-espace/coach?athlete=affectation-un',
          '/mon-espace/coach/athletes/affectation-un',
        ],
      ],
      [
        'en',
        ['Home', 'My space', 'Coach area'],
        'My athletes',
        [
          ['Active · 2 published programs', 'test-athlete', 'No alerts to review', 'Open the coaching page'],
          ['Active · 1 published program', 'test-seconde', '1 alert to review', 'Open the coaching page'],
          [
            'Awaiting acceptance · 0 published programs',
            'test-troisieme',
            'Waiting for the athlete to accept: you can write a program after that.',
          ],
        ],
        [
          '/en/mon-espace/coach?athlete=affectation-test',
          '/en/mon-espace/coach/athletes/affectation-test',
          '/en/mon-espace/coach?athlete=affectation-un',
          '/en/mon-espace/coach/athletes/affectation-un',
        ],
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirListe());
      expect(fil(html)).toEqual(etapes);
      expect(html).toContain(`<h1>${titre}</h1>`);
      expect(cartes(html).map(textes), langue).toEqual(attendus);
      expect(cartes(html).flatMap(liens), langue).toEqual(adresses);
      // Sans choix dans l'adresse, le résumé est celui du premier suivi actif, marqué dans la liste.
      expect(cartes(html).map((carte) => carte.includes('aria-current="true"'))).toEqual([true, false, false]);
      expect(textes(resume(html))[0]).toBe('test-athlete');
      // L'onglet nomme l'espace, comme la dernière étape du fil ; le titre de la page nomme la liste.
      expect(await athletes.generateMetadata()).toEqual({
        title: etapes[2],
        robots: { index: false, follow: false },
      });
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('un suivi trop récent : données insuffisantes, jamais « aucune alerte », et le jour où chaque signal se lira', async () => {
    // 10 h à Montréal, le 1er janvier 2027 : les dates lues portent le « 1er ».
    vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
    const debut = dateDuJour(new Date());
    expect(debut).toBe('2027-01-01');
    etat.athletes = [athlete({ debut })];
    etat.alertes = new Map();
    for (const langue of ['fr', 'en'] as const) {
      const t = textesEspaceCoach[langue].alertes;
      const html = textes(await rendre(langue, ouvrirListe()))
        .join(' ')
        .replaceAll('\u00a0', ' ');
      expect(html).toContain(t.insuffisant);
      expect(html).not.toContain(t.aucune);
      for (const [texte, jours] of [
        [t.debut, 0],
        [t.silenceDes, 7],
        [t.chargeDes, 14],
      ] as const) {
        expect(html).toContain(
          remplir(texte, { date: formaterDateLongue(ajouterJoursIso(debut, jours), langue) }).replaceAll('\u00a0', ' '),
        );
      }
      etat.athletes = [athlete({ debut: ajouterJoursIso(debut, -14) })];
      expect(textes(await rendre(langue, ouvrirListe())).join(' ')).not.toContain(t.insuffisant);
      etat.athletes = [athlete({ debut })];
    }
  });

  it('le résumé d’une personne suivie : chiffres de la semaine, sommeil saisi, alerte à décider, semaine et dernière sortie', async () => {
    // Le mercredi 10 juin 2026 à Montréal.
    vi.useFakeTimers({ now: new Date('2026-06-10T16:00:00.000Z'), toFake: ['Date'] });
    const sortie = (autres: Partial<SortieJournal>): SortieJournal => ({
      id: 'sortie-test',
      date: '2026-06-09',
      type: 'facile',
      typeLibelle: 'TYPE-1',
      sport: 'course',
      terrain: null,
      debutLe: null,
      fuseau: null,
      distincte: false,
      titre: 'SORTIE-1',
      distanceM: 10_000,
      dureeS: 3600,
      deniveleM: null,
      notes: '',
      fcMoyenne: null,
      fcMax: null,
      cadenceMoyenne: null,
      tours: null,
      passages: null,
      ressenti: '',
      rpe: 4,
      effortDe: null,
      traceGps: null,
      traceMasquee: true,
      charge: 240,
      origine: 'fichier',
      partage: 'prive',
      partageLe: null,
      masquee: false,
      allure: '6:00',
      vitesseKmh: 10,
      nbBravos: 0,
      nbCommentaires: 0,
      doublonDe: null,
      ...autres,
    });
    const bilan = (dateBilan: string): BilanRecuperationStocke & { date: string } => ({
      athleteId: 'compte-athlete',
      dateBilan,
      date: dateBilan,
      fatigue: null,
      sommeilMin: 450,
      qualiteSommeil: null,
      note: null,
      saisiLe: `${dateBilan}T12:00:00.000Z`,
    });
    etat.athletes = [athlete({}), athlete({ affectationId: 'affectation-deux', athletePseudo: 'test-seconde' })];
    etat.sorties = [
      sortie({}),
      sortie({ id: 'sortie-deux', date: '2026-06-09', titre: 'SORTIE-2', distanceM: 2500, dureeS: 900, rpe: null }),
      sortie({ id: 'sortie-ancienne', date: '2026-05-01', titre: 'SORTIE-3' }),
    ];
    etat.bilans = [bilan('2026-06-10'), bilan('2026-06-09'), bilan('2026-06-08')];
    etat.alertes = new Map([['affectation-deux', [alerte({}), alerte({ id: 'alerte-deux', code: 'rpe-eleve' })]]]);
    for (const [langue, attendus, adresses] of [
      [
        'fr',
        [
          'test-seconde',
          ...['Rédiger un programme', 'Ouvrir les messages'],
          ...['240 (charge partielle connue)', 'Charge des 7 derniers jours', '12,5 km', 'Volume des 7 derniers jours'],
          ...['3', 'Sorties au journal'],
          'Sommeil : 7 h 30 par nuit en moyenne, sur 3 nuits saisies en 7 jours.',
          'Alertes à examiner',
          '« Valider » envoie à l’athlète un message qui cite l’alerte. « Ajuster » ouvre un message à écrire vous-même. « Ignorer » demande un motif. Aucune de ces décisions ne change un programme, et une alerte n’est pas un diagnostic.',
          'Aucune séance sur 7 jours alors qu’un programme est publié.',
          ...['Valider', 'Ajuster', 'Motif pour ignorer', 'Choisir un motif'],
          ...['Déjà vu avec l’athlète', 'Hors sujet', 'Données insuffisantes', 'Ignorer'],
          '2 alertes à examiner',
          textesEspaceCoach.fr.alertes.limite,
          'Semaine en cours',
          ...['lundi', 'Aucune sortie', 'mardi', 'SORTIE-1, SORTIE-2', 'mercredi', 'Aucune sortie'],
          ...['jeudi', 'Aucune sortie', 'vendredi', 'Aucune sortie', 'samedi', 'Aucune sortie'],
          ...['dimanche', 'Aucune sortie'],
          'Dernière sortie',
          ...['SORTIE-1', '· 9 juin 2026 · 10 km'],
          'Tracé masqué pour confidentialité',
        ],
        [
          '/mon-espace/coach/athletes/affectation-deux',
          '/mon-espace/messages/compte-athlete',
          '/mon-espace/coach/athletes/affectation-deux#alertes-titre',
          '/mon-espace/sorties/sortie-test',
        ],
      ],
      [
        'en',
        [
          'test-seconde',
          ...['Write a program', 'Open messages'],
          ...['240 (known partial load)', 'Load over the last 7 days', '12.5 km', 'Volume over the last 7 days'],
          ...['3', 'Runs in the log'],
          'Sleep: 7 h 30 min per night on average, over 3 nights entered in 7 days.',
          'Alerts to review',
          '“Confirm” sends the athlete a message that quotes the alert. “Adjust” opens a message for you to write. “Ignore” asks for a reason. None of these decisions changes a program, and an alert is not a diagnosis.',
          'No session in 7 days while a program is published.',
          ...['Confirm', 'Adjust', 'Reason for ignoring', 'Choose a reason'],
          ...['Already discussed with the athlete', 'Not relevant', 'Not enough data', 'Ignore'],
          '2 alerts to review',
          textesEspaceCoach.en.alertes.limite,
          'Current week',
          ...['Monday', 'No run', 'Tuesday', 'SORTIE-1, SORTIE-2', 'Wednesday', 'No run'],
          ...['Thursday', 'No run', 'Friday', 'No run', 'Saturday', 'No run'],
          ...['Sunday', 'No run'],
          'Latest run',
          ...['SORTIE-1', '· June 9, 2026 · 10 km'],
          'Route hidden for privacy',
        ],
        [
          '/en/mon-espace/coach/athletes/affectation-deux',
          '/en/mon-espace/messages/compte-athlete',
          '/en/mon-espace/coach/athletes/affectation-deux#alertes-titre',
          '/en/mon-espace/sorties/sortie-test',
        ],
      ],
    ] as const) {
      etat.appels.length = 0;
      const html = await rendre(langue, ouvrirListe({ athlete: 'affectation-deux' }));
      expect(textes(resume(html)), langue).toEqual(attendus);
      expect(liens(resume(html)), langue).toEqual(adresses);
      // Un motif envoyé reste le texte français, seule valeur gardée.
      expect(html).toContain('<option value="Hors sujet">');
      // Le détail d'un journal ne se lit que pour la personne choisie ; les autres n'ont que leurs totaux.
      expect(etat.appels).toEqual([
        ['exiger', '/mon-espace/coach'],
        ['estCoach', 'compte-test'],
        ['accesDeTous', 'compte-test'],
        ['athletes', 'compte-test'],
        ['journal', 'compte-test', 'compte-athlete'],
        ['bilans', 'compte-test', 'compte-athlete'],
        ['ensemble', 'compte-test'],
        ['alertes', 'compte-test'],
        ['estCoach', 'compte-test'],
        ['athletes', 'compte-test'],
        // La vérification des accès est la dernière lecture : rien ne se lit après elle.
        ['accesDeTous', 'compte-test'],
      ]);
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('la recherche garde les pseudos trouvés et passe d’une personne à l’autre ; un choix inconnu ou répété est ignoré', async () => {
    etat.athletes = [
      athlete({}),
      athlete({ affectationId: 'affectation-deux', athletePseudo: 'test-Seconde' }),
      athlete({ affectationId: 'affectation-proposee', athletePseudo: 'test-attente', statut: 'proposee' }),
    ];
    const trouves = await rendre('fr', ouvrirListe({ q: ' seconde ' }));
    expect(cartes(trouves).flatMap(liens)).toEqual([
      '/mon-espace/coach?athlete=affectation-deux&amp;q=seconde',
      '/mon-espace/coach/athletes/affectation-deux',
    ]);
    expect(trouves).toMatch(/<input [^>]*name="q"[^>]*value="seconde"/);
    expect(textes(resume(trouves))[0]).toBe('test-Seconde');
    // Une affectation d'un autre coach, un paramètre répété : la première personne suivie est montrée.
    for (const choix of ['affectation-ailleurs', ['affectation-deux', 'affectation-deux'], 'affectation-proposee']) {
      expect(textes(resume(await rendre('fr', ouvrirListe({ athlete: choix }))))[0]).toBe('test-athlete');
    }
    // Aucun pseudo trouvé, ou seulement une personne qui n'a pas encore accepté : aucun résumé, aucune lecture.
    for (const [langue, q, message, sansSuivi] of [
      ['fr', 'inconnu', 'Aucun athlète ne correspond à cette recherche.', 'Aucun suivi actif à montrer ici.'],
      ['fr', 'attente', 'En attente de l’accord de l’athlète', 'Aucun suivi actif à montrer ici.'],
      ['en', 'inconnu', 'No athlete matches this search.', 'No active coaching to show here.'],
      ['en', 'attente', 'Waiting for the athlete to accept', 'No active coaching to show here.'],
    ] as const) {
      etat.appels.length = 0;
      const html = await rendre(langue, ouvrirListe({ q }));
      expect(textes(html).join('\n'), `${langue} ${q}`).toContain(message);
      expect(textes(html), `${langue} ${q}`).toContain(sansSuivi);
      expect(resume(html)).toBe('');
      expect(etat.appels.map(([nom]) => nom)).toEqual([
        'exiger',
        'estCoach',
        'accesDeTous',
        'athletes',
        'ensemble',
        'alertes',
        'estCoach',
        'athletes',
        'accesDeTous',
      ]);
    }
  });

  it('sans athlète, la page le dit ; sans le rôle coach, elle n’existe pas', async () => {
    for (const [langue, vide] of [
      ['fr', 'Aucun athlète rattaché pour l’instant. L’équipe RUNAX rattache les athlètes à chaque coach.'],
      ['en', 'No athletes assigned yet. The RUNAX team assigns athletes to each coach.'],
    ] as const) {
      etat.estCoach = true;
      const html = await rendre(langue, ouvrirListe());
      expect(textes(html), langue).toContain(vide);
      expect(html).not.toContain('<article');
      etat.estCoach = false;
      etat.appels.length = 0;
      await introuvable(ouvrirListe());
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
    athleteId: 'compte-athlete',
    athletePseudo: 'test-athlete',
    programmes,
    debut: '2026-01-01',
    programmesPrecedents: 0,
    partages: [],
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
        [
          'Suivi de test-athlete',
          'Séances partagées pour le laboratoire',
          '10 juin 2026 · 10 km · 40:00',
          'Nouveau programme',
          'Programmes',
          'Créer le brouillon',
        ],
        [
          ['Brouillon · modifié le 2 juin 2026', 'Publier', 'Archiver'],
          [
            'Publié · modifié le 2 juin 2026 · dernière publication le 1er juin 2026',
            'Repasser en brouillon',
            'Archiver',
          ],
          [
            'Archivé · modifié le 2 juin 2026 · dernière publication le 1er juin 2026',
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
        [
          'Coaching for test-athlete',
          'Sessions shared for the lab',
          'June 10, 2026 · 10 km · 40:00',
          'New program',
          'Programs',
          'Create the draft',
        ],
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
      // Le fil d'Ariane mène à la liste des athlètes, la mention santé à l'avertissement et le laboratoire à la comparaison de
      // deux périodes, dans la langue.
      const prefixe = langue === 'en' ? '/en' : '';
      expect(liens(html)).toEqual([
        prefixe || '/',
        `${prefixe}/mon-espace/coach`,
        `${prefixe}/legal/avertissement-sante`,
        `${prefixe}/mon-espace/coach/athletes/affectation-test/periodes`,
      ]);
      expect(html).not.toContain('role="status"');
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('les alertes ouvertes et l’écart d’allure : le coach décide de chaque alerte, l’athlète garde la décision sur l’allure', async () => {
    etat.espace = espace([]);
    etat.alertes = new Map([
      [
        'affectation-test',
        [alerte({}), alerte({ id: 'alerte-close', code: 'rpe-eleve', statut: 'validee', detail: 'DETAIL-CLOS' })],
      ],
    ]);
    const plan = (id: string, seances: number, proposition: string | null) => ({
      id,
      creeLe: '2026-06-01T15:00:00.000Z',
      titre: `PLAN-${id}`,
      plan: {
        parametres: {},
        seancesStructurees: Array.from({ length: seances }, () => ({})),
        proposition: proposition ? { statut: proposition } : null,
      },
      ecarts: [],
    });
    for (const [langue, titres, alertes, sansAlerte, ecart, sansSeance] of [
      [
        'fr',
        [
          'Alertes à examiner',
          'Proposer un écart d’allure',
          'Séances partagées pour le laboratoire',
          'Course visée par l’athlète',
          'Rapports partagés',
          'Tests saisis par l’athlète',
          'Avis du laboratoire',
          'Nouveau programme',
          'Programmes',
        ],
        ['Aucune séance sur 7 jours alors qu’un programme est publié.', 'Valider', 'Ajuster', 'Ignorer'],
        'Aucune alerte à examiner',
        [
          'L’écart n’est appliqué que si l’athlète l’accepte. Les séances déjà passées ne changent pas.',
          'PLAN-un',
          'PLAN-deux · proposition en attente',
          'Au plus 60. Un nombre positif ralentit, un nombre négatif accélère.',
          'Proposer l’écart',
        ],
        'Aucune séance à répétitions dans les plans que vous pouvez lire ici.',
      ],
      [
        'en',
        [
          'Alerts to review',
          'Suggest a pace change',
          'Sessions shared for the lab',
          'Race targeted by the athlete',
          'Shared reports',
          'Tests entered by the athlete',
          'Lab note',
          'New program',
          'Programs',
        ],
        ['No session in 7 days while a program is published.', 'Confirm', 'Adjust', 'Ignore'],
        'No alerts to review',
        [
          'The change applies only if the athlete accepts it. Past sessions do not change.',
          'PLAN-un',
          'PLAN-deux · suggestion pending',
          'At most 60. A positive number slows down, a negative number speeds up.',
          'Suggest the change',
        ],
        'No interval sessions in the plans you can read here.',
      ],
    ] as const) {
      etat.plans = [plan('un', 2, null), plan('deux', 1, 'proposee'), plan('vide', 0, null)];
      const html = await rendre(langue, ouvrir());
      expect(
        [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map(([, titre]) => titre),
        langue,
      ).toEqual(titres);
      for (const texte of [...alertes, ...ecart]) expect(textes(html), langue).toContain(texte);
      expect(textes(html), langue).not.toContain(sansAlerte);
      // Une alerte déjà décidée n'est plus montrée ; un plan sans séance à répétitions ne peut pas recevoir d'écart.
      expect(html).not.toContain('DETAIL-CLOS');
      expect(html.match(/name="alerteId"/g)).toHaveLength(1);
      expect([...html.matchAll(/<option value="(un|deux|vide)"/g)].map(([, valeur]) => valeur)).toEqual(['un', 'deux']);
      if (langue === 'en') verifierAnglais(html.replaceAll('PLAN-deux', '').replaceAll('PLAN-un', ''));
      etat.plans = [plan('vide', 0, null)];
      const sans = await rendre(langue, ouvrir());
      expect(textes(sans), langue).toContain(sansSeance);
      expect(sans).not.toContain('name="deltaSecKm"');
    }
    etat.alertes = new Map();
    expect(textes(await rendre('fr', ouvrir()))).toContain('Aucune alerte à examiner');
    expect(textes(await rendre('en', ouvrir()))).toContain('No alerts to review');
    expect(textes(await rendre('fr', ouvrir()))).toContain('Valider ce test');
    expect(textes(await rendre('en', ouvrir()))).toContain('Validate this test');
    // Rien à lire ne veut pas dire que rien n'existe : la page dit les deux raisons possibles, et n'affirme ni l'une ni l'autre.
    expect(textes(await rendre('fr', ouvrir()))).toContain(
      'Aucune course visée à lire ici : l’athlète n’en a pas noté, ou ne la partage pas avec vous.',
    );
    expect(textes(await rendre('en', ouvrir()))).toContain(
      'No target race to read here: the athlete has not entered one, or does not share it with you.',
    );
    // Les alertes et les plans lus sont ceux de la personne suivie, par ce coach seulement.
    expect(etat.appels.slice(-10)).toEqual([
      ['acces', 'compte-test', 'affectation-test'],
      ['espace', 'compte-test', 'affectation-test'],
      ['poste', 'compte-test', 'compte-athlete'],
      ['plans', 'compte-test', 'affectation-test'],
      ['reference', 'compte-test', 'affectation-test'],
      ['selectionLab', 'compte-test', 'compte-athlete'],
      ['avisLab', 'compte-test', 'compte-athlete'],
      ['testsLab', 'compte-test', 'compte-athlete'],
      ['courseLab', 'compte-test', 'compte-athlete'],
      ['acces', 'compte-test', 'affectation-test'],
    ]);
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
      ['acces', 'compte-test', 'affectation-test'],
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
