import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import { AVIS_DE_SEMAINE, REGLAGES_PAR_DEFAUT, TYPES_AVIS, type ReglagesAvis } from '@/lib/domain/avis';
import { MOTIFS_SIGNALEMENT, libelleMotif } from '@/lib/domain/communaute';
import type { Locale } from '@/lib/i18n/locales';
import type { AvisAffiche } from '@/lib/serveur/avis';
import type { CarteClub, GestionClub, InvitationLue, PageClub } from '@/lib/serveur/clubs';
import type { PageSortieClub, SortieDeClub } from '@/lib/serveur/sorties-club';
import type { UsagerConnecte } from '@/lib/serveur/vue';
import { cartes, fil, liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Pages des clubs, rendues par le serveur dans chaque langue : catalogue, club, gestion, invitation, sortie, notifications
 * et carte de Mon espace. Chaque personne (visiteur, membre du site, membre du club, encadrement, personne retirée) y lit
 * ce qui la concerne, et rien d'autre ; un geste impossible n'a pas de bouton ; ce qu'une personne a écrit reste tel quel.
 * La session, la langue, les données et les actions sont simulées : règles du serveur dans tests/partages/clubs-serveur.ts,
 * réponses des actions dans tests/unit/actions-clubs.test.ts, parcours complets dans tests/e2e/clubs.spec.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  compte: null as UsagerConnecte | null,
  catalogue: [] as CarteClub[],
  page: null as PageClub | null,
  /** Adresse d'un club dont le lien porte l'identifiant. */
  adresse: null as string | null,
  gestion: null as GestionClub | null,
  invitation: null as InvitationLue | null,
  avis: [] as AvisAffiche[],
  reglages: null as ReglagesAvis | null,
  mesClubs: [] as { id: string; slug: string; nom: string }[],
  prochaines: [] as (SortieDeClub & { club: string })[],
  sortie: null as PageSortieClub | null,
  /** État laissé par l'envoi précédent d'un formulaire (useActionState), par action. */
  reponses: {} as Record<string, EtatForm>,
  appels: [] as unknown[][],
}));

/** Fonction du serveur : note son appel et rend la donnée prévue par le test. */
const serveur = vi.hoisted(() => (nom: string, donnee: () => unknown) => async (...parametres: unknown[]) => {
  etat.appels.push([nom, ...parametres]);
  return donnee();
});
/** Actions sans effet, reconnues par leur nom. */
const actions = vi.hoisted(
  () =>
    (...noms: string[]) =>
      Object.fromEntries(noms.map((nom) => [nom, Object.defineProperty(async () => ({}), 'name', { value: nom })])),
);

vi.mock('server-only', () => ({}));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return { ...react, useActionState: (action: { name: string }) => [etat.reponses[action.name] ?? {}, action, false] };
});
vi.mock('@/lib/i18n/serveur', async () => {
  const { cibleDuLien } = await import('@/lib/i18n/pages');
  return {
    langueDeLaRequete: async () => etat.langue,
    adresseDansLaLangue: async (href: string) => cibleDuLien(etat.langue, href).href,
  };
});
vi.mock('@/lib/serveur/vue', () => ({
  usagerConnecte: async () => etat.compte,
  usagerCourant: async () => (etat.compte?.politiqueAJour ? etat.compte : null),
  exigerUsager: async (suite: string) => {
    if (etat.compte?.politiqueAJour) return etat.compte;
    throw new Error(`connexion, puis ${suite}`);
  },
}));
vi.mock('@/lib/serveur/clubs', () => ({
  catalogueClubs: serveur('catalogue', () => etat.catalogue),
  pageClub: serveur('page', () => etat.page),
  adresseDuClub: serveur('adresse', () => etat.adresse),
  gestionClub: serveur('gestion', () => etat.gestion),
  lireInvitation: serveur('invitation', () => etat.invitation),
  mesClubs: serveur('mesClubs', () => etat.mesClubs),
}));
vi.mock('@/lib/serveur/avis', () => ({
  avisDe: serveur('avis', () => etat.avis),
  reglagesDe: serveur('reglages', () => etat.reglages),
}));
vi.mock('@/lib/serveur/sorties-club', () => ({
  pageSortieClub: serveur('sortie', () => etat.sortie),
  prochainesSortiesDe: serveur('prochaines', () => etat.prochaines),
}));
vi.mock('@/lib/serveur/social', () => ({ pageEvenement: serveur('evenement', () => null) }));
vi.mock('@/lib/actions/clubs', () =>
  actions(
    'actionAccepterInvitation',
    'actionChangerRole',
    'actionClub',
    'actionCreerClub',
    'actionCreerInvitation',
    'actionEcouterClub',
    'actionLeverExclusion',
    'actionModifierClub',
    'actionPublier',
    'actionRetirerInvitation',
    'actionRetirerMembre',
    'actionSupprimerClub',
    'actionSupprimerPublication',
  ),
);
vi.mock('@/lib/actions/sorties-club', () =>
  actions(
    'actionAnnulerSortie',
    'actionModifierSortie',
    'actionProposerSortie',
    'actionRepondreSortie',
    'actionSupprimerSortie',
  ),
);
vi.mock('@/lib/actions/avis', () => actions('actionMarquerAvisLus', 'actionReglagesAvis'));
vi.mock('@/lib/actions/communaute', () => actions('signalerContenu'));
vi.mock('@/lib/actions/social', () =>
  actions(
    'actionChallenge',
    'actionCreerChallenge',
    'actionCreerEvenement',
    'actionEvenement',
    'actionModifierChallenge',
    'actionModifierEvenement',
    'actionSupprimerChallenge',
    'actionSupprimerEvenement',
  ),
);
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { CarteClubsEspace } = await import('@/components/clubs/CarteClubsEspace');
const { NotificationsNonLues } = await import('@/components/espace/NotificationsNonLues');
const pageCatalogue = await import('@/app/clubs/page');
const pageDuClub = await import('@/app/clubs/[slug]/page');
const pageGestion = await import('@/app/clubs/[slug]/gestion/page');
const pageInvitation = await import('@/app/clubs/invitation/[jeton]/page');
const pageNotifications = await import('@/app/mon-espace/notifications/page');
const pageEvenement = await import('@/app/communaute/evenements/[id]/page');

const LANGUES = ['fr', 'en'] as const;

/** Rendu dans une langue, sans les séparateurs de React, espaces insécables compris comme des espaces. */
async function rendre(langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.langue = langue;
  const contenu = await page();
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu)).replace(
    /[\u00a0\u202f]/g,
    ' ',
  );
}

const avec = (avis?: string) => Promise.resolve(avis === undefined ? {} : { avis });
const ouvrirCatalogue = (avis?: string) => pageCatalogue.default({ searchParams: avec(avis) });
const PARAMETRES = { params: Promise.resolve({ slug: 'foulees' }) };
const ouvrirClub = (avis?: string) => pageDuClub.default({ ...PARAMETRES, searchParams: avec(avis) });
const ouvrirGestion = () => pageGestion.default(PARAMETRES);
const JETON = 'J'.repeat(43);
const ouvrirInvitation = (jeton = JETON) => pageInvitation.default({ params: Promise.resolve({ jeton }) });
const ouvrirSortie = () => pageEvenement.default({ params: Promise.resolve({ id: 'sortie-test' }) });

/** En-tête d'une page après son fil d'Ariane, puis tout ce qui le suit. */
const entete = (html: string) => textes(html.slice(html.indexOf('<h1>'), html.indexOf('</header>')));
const corps = (html: string) => html.slice(html.indexOf('</header>'));
/** Boutons d'une page, avec le nom que lit un lecteur d'écran s'il en a un à lui. */
const boutons = (html: string) =>
  [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].map(
    ([, attributs = '', texte = '']) => /aria-label="([^"]*)"/.exec(attributs)?.[1] ?? texte,
  );
/** Valeurs envoyées par les champs cachés d'un morceau de page. */
const caches = (html: string) =>
  [...html.matchAll(/<input type="hidden" name="([^"$]*)" value="([^"]*)"/g)].map(
    ([, nom, valeur]) => `${nom}=${valeur}`,
  );

const COMPTE: UsagerConnecte = {
  id: 'compte-test',
  pseudo: 'test-coureur',
  pseudoNormalise: 'test-coureur',
  courriel: 'coureur@example.test',
  estAdmin: false,
  politiqueAJour: true,
  adresseConfirmee: true,
};
// Ce que les membres écrivent : montré tel quel, sans mot d'une langue pour ne pas brouiller la vérification.
const PRESENTATION = 'LIGNE-1\nLIGNE-2';
const CLUB: PageClub['club'] = {
  id: 'club-test',
  slug: 'foulees',
  nom: 'NOM-CLUB',
  description: PRESENTATION,
  acces: 'public',
  publication: 'equipe',
  fuseau: 'America/Montreal',
};
/** Une sortie telle qu'un visiteur la lit : son titre et son jour. */
const SORTIE_VISIBLE: SortieDeClub = {
  id: 'sortie-test',
  titre: 'TITRE-1',
  debutLe: '2026-12-27',
  heure: null,
  fuseau: 'America/Montreal',
  lieu: null,
  annulee: false,
  oui: null,
  maReponse: null,
};
/** La même, pour un membre du club. */
const SORTIE_DE_MEMBRE: SortieDeClub = { ...SORTIE_VISIBLE, heure: '09:00', lieu: 'LIEU-1', oui: 2, maReponse: 'oui' };
const VISITE: PageClub = {
  club: CLUB,
  rang: -1,
  estMembre: false,
  estCreateur: false,
  estSeulMembre: false,
  exclu: false,
  avis: false,
  effectif: null,
  sorties: [SORTIE_VISIBLE],
  membres: [],
  publications: [],
  regularite: [],
  challenges: [],
};
const MEMBRE: PageClub = {
  ...VISITE,
  rang: 0,
  estMembre: true,
  avis: true,
  effectif: 3,
  sorties: [SORTIE_DE_MEMBRE],
  membres: [
    { pseudo: 'test-bo', profilOuvert: true, role: 'admin', estCreateur: true },
    { pseudo: 'test-ana', profilOuvert: false, role: 'animateur', estCreateur: false },
    { pseudo: 'test-coureur', profilOuvert: false, role: 'membre', estCreateur: false },
  ],
  publications: [
    {
      id: 'nouvelle-1',
      pseudo: 'test-bo',
      profilOuvert: true,
      texte: 'NOUVELLE-1\nNOUVELLE-2',
      creeLe: '2026-12-20T15:00:00.000Z',
      estAuteur: false,
      supprimable: false,
    },
  ],
  regularite: [
    { pseudo: 'test-bo', profilOuvert: true, semaines: 4, sorties: 9 },
    { pseudo: 'test-ana', profilOuvert: false, semaines: 1, sorties: 1 },
  ],
  challenges: [{ id: 'challenge-1', titre: 'CHALLENGE-1', debut: '2026-12-01', fin: '2026-12-31' }],
};
const encadrant = (rang: number, role: 'admin' | 'animateur', autres: Partial<PageClub> = {}): PageClub => ({
  ...MEMBRE,
  rang,
  membres: [{ pseudo: 'test-coureur', profilOuvert: false, role, estCreateur: rang === 3 }],
  estCreateur: rang === 3,
  ...autres,
});

/** Textes d'un signalement replié : son titre, ses champs, chaque raison et son bouton. */
const signalement = (langue: Locale, type: 'club' | 'publication' | 'evenement') => {
  const titres = {
    fr: { club: 'Signaler ce club', publication: 'Signaler cette nouvelle', evenement: 'Signaler cet événement' },
    en: { club: 'Report this club', publication: 'Report this post', evenement: 'Report this event' },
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

beforeEach(() => {
  Object.assign(etat, {
    langue: 'fr',
    compte: COMPTE,
    catalogue: [],
    page: VISITE,
    adresse: null,
    gestion: null,
    invitation: null,
    avis: [],
    reglages: REGLAGES_PAR_DEFAUT,
    mesClubs: [],
    prochaines: [],
    sortie: null,
    reponses: {},
  });
  etat.appels.length = 0;
});

describe('catalogue des clubs', () => {
  const carte = (autres: Partial<CarteClub>): CarteClub => ({
    slug: 'foulees',
    nom: 'NOM-CLUB',
    description: PRESENTATION,
    acces: 'public',
    effectif: null,
    role: null,
    estCreateur: false,
    ...autres,
  });

  it('un visiteur voit les clubs publics, puis où se connecter et créer un compte, sans perdre sa place', async () => {
    etat.compte = null;
    etat.catalogue = [carte({ effectif: 12 }), carte({ slug: 'piste', nom: 'NOM-2', description: '' })];
    for (const [langue, attendus, prefixe] of [
      [
        'fr',
        [
          'Clubs ouverts',
          ...['NOM-CLUB', PRESENTATION, 'Public', '12 membres'],
          ...['NOM-2', 'Ce club n’a pas encore de présentation.', 'Public'],
          ...['Certains clubs ne se montrent qu’aux membres du site :', 'connectez-vous', 'pour les voir.'],
          'Créer un club',
          'Un compte gratuit suffit pour créer un club ou en rejoindre un.',
          'Créer un compte',
        ],
        '',
      ],
      [
        'en',
        [
          'Open clubs',
          ...['NOM-CLUB', PRESENTATION, 'Public', '12 members'],
          ...['NOM-2', 'This club has not introduced itself yet.', 'Public'],
          ...['Some clubs are only shown to site members:', 'sign in', 'to see them.'],
          'Create a club',
          'A free account is all you need to create or join a club.',
          'Create an account',
        ],
        '/en',
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirCatalogue);
      expect(textes(corps(html)), langue).toEqual(attendus);
      expect(liens(corps(html))).toEqual([
        `${prefixe}/clubs/foulees`,
        `${prefixe}/clubs/piste`,
        `${prefixe}/compte/connexion?suite=%2Fclubs`,
        `${prefixe}/compte/inscription?suite=%2Fclubs`,
      ]);
      if (langue === 'en') verifierAnglais(html);
    }
    expect(etat.appels[0]).toEqual(['catalogue', null]);
  });

  it('un membre du site lit d’abord ses clubs, avec son rôle, puis les autres, et peut en créer un', async () => {
    etat.catalogue = [
      carte({ role: 'admin', estCreateur: true, effectif: 1, acces: 'prive' }),
      carte({ slug: 'deux', nom: 'NOM-2', role: 'animateur', effectif: 7, acces: 'membres' }),
      carte({ slug: 'trois', nom: 'NOM-3', acces: 'membres' }),
    ];
    for (const [langue, titres, metas, creer] of [
      [
        'fr',
        ['Mes clubs', 'Clubs à découvrir'],
        [
          ['Responsable', 'Sur invitation', '1 membre'],
          ['Animation', 'Membres du site', '7 membres'],
          ['Membres du site'],
        ],
        'Créer le club',
      ],
      [
        'en',
        ['My clubs', 'Clubs to discover'],
        [['Owner', 'By invitation', '1 member'], ['Leader', 'Site members', '7 members'], ['Site members']],
        'Create the club',
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirCatalogue);
      for (const titre of titres) expect(textes(html), langue).toContain(titre);
      expect(cartes(html).map((c) => textes(c).slice(2))).toEqual(metas);
      expect(boutons(html)).toEqual([creer]);
      if (langue === 'en') verifierAnglais(html);
    }
    expect(etat.appels[0]).toEqual(['catalogue', 'compte-test']);
  });

  it('sans adresse confirmée, le formulaire laisse place à ce qui manque', async () => {
    etat.compte = { ...COMPTE, adresseConfirmee: false };
    for (const [langue, aucun, lien] of [
      ['fr', 'Aucun autre club pour l’instant. Le prochain peut être le vôtre.', '/mon-espace/securite'],
      ['en', 'No other club yet. The next one could be yours.', '/en/mon-espace/securite'],
    ] as const) {
      const html = await rendre(langue, ouvrirCatalogue);
      expect(textes(html)).toContain(aucun);
      expect(boutons(html)).toEqual([]);
      expect(liens(corps(html))).toEqual([lien]);
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('un départ se confirme en haut du catalogue ; un code inconnu ne montre rien', async () => {
    expect(textes(corps(await rendre('fr', () => ouvrirCatalogue('club-supprime'))))[0]).toMatch(/club/i);
    const html = await rendre('fr', () => ouvrirCatalogue('<b>forgé</b>'));
    expect(textes(corps(html))[0]).toBe('Clubs à découvrir');
    expect(html).not.toContain('forgé');
  });
});

describe('page d’un club', () => {
  it('un visiteur lit la présentation et le jour des sorties : ni lieu, ni heure, ni nom, ni petit effectif', async () => {
    etat.compte = null;
    for (const [langue, haut, bas, prefixe] of [
      [
        'fr',
        [
          ...[
            'NOM-CLUB',
            PRESENTATION,
            'Accès',
            'Public',
            'Membres',
            'Affichés à partir de 5',
            'Heure locale',
            'Montréal',
          ],
          ...['Créer un compte et rejoindre', 'J’ai déjà un compte'],
        ],
        [
          ...['Prochaines sorties', 'dim.', '27', 'déc.', 'TITRE-1', 'dimanche 27 décembre 2026'],
          'Le lieu et l’heure sont donnés aux membres du club.',
        ],
        '',
      ],
      [
        'en',
        [
          ...['NOM-CLUB', PRESENTATION, 'Access', 'Public', 'Members', 'Shown from 5', 'Local time', 'Montréal'],
          ...['Create an account and join', 'I already have an account'],
        ],
        [
          ...['Upcoming runs', 'Sun', '27', 'Dec', 'TITRE-1', 'Sunday, December 27, 2026'],
          'The place and time are given to club members.',
        ],
        '/en',
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirClub);
      expect(entete(html), langue).toEqual(haut);
      expect(textes(corps(html)), langue).toEqual(bas);
      expect(liens(html)).toEqual([
        prefixe || '/',
        `${prefixe}/clubs`,
        `${prefixe}/compte/inscription?suite=%2Fclubs%2Ffoulees`,
        `${prefixe}/compte/connexion?suite=%2Fclubs%2Ffoulees`,
      ]);
      if (langue === 'en') verifierAnglais(html);
    }
    expect(etat.appels[0]).toEqual(['page', null, 'foulees']);
  });

  it('un membre du site peut rejoindre le club ou le signaler ; la présentation garde ses lignes', async () => {
    etat.page = { ...VISITE, effectif: 8, sorties: [] };
    for (const [langue, rejoindre, vide, reserve] of [
      [
        'fr',
        'Rejoindre le club',
        ['Prochaines sorties', 'Aucune sortie prévue pour l’instant.'],
        'Le lieu et l’heure sont donnés aux membres du club.',
      ],
      [
        'en',
        'Join the club',
        ['Upcoming runs', 'No run planned yet.'],
        'The place and time are given to club members.',
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirClub);
      expect(html).toContain(`<p class="texte-libre">${PRESENTATION}</p>`);
      expect(entete(html).slice(4, 6)).toEqual([langue === 'fr' ? 'Membres' : 'Members', '8']);
      expect(boutons(html)[0]).toBe(rejoindre);
      expect(textes(corps(html)), langue).toEqual([...vide, reserve, ...signalement(langue, 'club')]);
      expect(caches(html)).toEqual(['clubId=club-test', 'slug=foulees', 'cibleType=club', 'cibleId=club-test']);
      if (langue === 'en') verifierAnglais(html);
    }
    expect(etat.appels[0]).toEqual(['page', 'compte-test', 'foulees']);
  });

  it('jamais un bouton qui échouerait : politique à accepter, adresse à confirmer ou retrait remplacent « Rejoindre »', async () => {
    for (const [compte, vue, texte, lien] of [
      [
        { ...COMPTE, politiqueAJour: false },
        VISITE,
        'Pour rejoindre ce club,',
        '/compte/politique?suite=%2Fclubs%2Ffoulees',
      ],
      [{ ...COMPTE, adresseConfirmee: false }, VISITE, 'Pour rejoindre un club, ouvrez', '/mon-espace/securite'],
      [COMPTE, { ...VISITE, exclu: true }, 'Un responsable vous a retiré de ce club', null],
    ] as const) {
      etat.compte = compte;
      etat.page = vue;
      const html = await rendre('fr', ouvrirClub);
      expect(boutons(html)).not.toContain('Rejoindre le club');
      expect(textes(html).some((t) => t.startsWith(texte))).toBe(true);
      expect(liens(html)).toEqual(['/', '/clubs', ...(lien ? [lien] : [])]);
      verifierAnglais(await rendre('en', ouvrirClub));
    }
    // Sans accord à la politique en vigueur, la page se lit comme un visiteur la lit : rien à signaler non plus.
    etat.compte = { ...COMPTE, politiqueAJour: false };
    etat.appels.length = 0;
    expect(boutons(await rendre('fr', ouvrirClub))).toEqual([]);
    expect(etat.appels[0]).toEqual(['page', null, 'foulees']);
  });

  it('un membre lit l’heure, le lieu, les réponses, les nouvelles, la régularité et les noms', async () => {
    etat.page = MEMBRE;
    for (const [langue, haut, bas] of [
      [
        'fr',
        ['Heure locale', 'Montréal', 'Votre rôle', 'Membre'],
        [
          ...['Prochaines sorties', 'dim.', '27', 'déc.', 'TITRE-1', 'dimanche 27 décembre 2026 à 09 h 00', 'LIEU-1'],
          ...['Vous y allez', '2 personnes y vont'],
          ...['Nouvelles', 'test-bo', '20 décembre 2026 à 10 h 00', 'NOUVELLE-1\nNOUVELLE-2'],
          ...signalement('fr', 'publication'),
          ...signalement('fr', 'club'),
          'Régularité',
          'Les quatre dernières semaines. Une course partagée suffit pour valider la sienne ; les kilomètres ne comptent pas.',
          ...['test-bo', '4 semaines sur 4', 'test-ana', '1 semaine sur 4'],
          ...['Challenges du club', 'CHALLENGE-1', 'du 1er décembre 2026 au 31 décembre 2026'],
          ...['Membres', 'test-bo', 'Responsable', 'test-ana', 'Animation', 'test-coureur'],
          ...['Mon adhésion', 'Les sorties et les nouvelles de ce club arrivent dans', 'vos notifications', '.'],
          'Couper les notifications du club',
          'Quitter le club',
          'Vos nouvelles, vos invitations et vos réponses aux sorties partent avec vous. Les sorties que vous avez proposées restent au club.',
          'Quitter le club',
        ],
      ],
      [
        'en',
        ['Local time', 'Montréal', 'Your role', 'Member'],
        [
          ...['Upcoming runs', 'Sun', '27', 'Dec', 'TITRE-1', 'Sunday, December 27, 2026 at 9:00 a.m.', 'LIEU-1'],
          ...['You are going', '2 people going'],
          ...['News', 'test-bo', 'December 20, 2026 at 10:00 a.m.', 'NOUVELLE-1\nNOUVELLE-2'],
          ...signalement('en', 'publication'),
          ...signalement('en', 'club'),
          'Consistency',
          'The last four weeks. One shared run is enough for a week to count; kilometres do not matter.',
          ...['test-bo', '4 weeks out of 4', 'test-ana', '1 week out of 4'],
          ...['Club challenges', 'CHALLENGE-1', 'from December 1, 2026 to December 31, 2026'],
          ...['Members', 'test-bo', 'Owner', 'test-ana', 'Leader', 'test-coureur'],
          ...['My membership', 'This club’s runs and news appear in', 'your notifications', '.'],
          'Mute the club’s notifications',
          'Leave the club',
          'Your posts, your invitations and your replies to runs leave with you. The runs you proposed stay with the club.',
          'Leave the club',
        ],
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirClub);
      expect(entete(html).slice(-4), langue).toEqual(haut);
      expect(textes(corps(html)), langue).toEqual(bas);
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('un nom ne mène à un profil que si la personne l’a ouvert', async () => {
    etat.page = MEMBRE;
    expect(liens(corps(await rendre('fr', ouvrirClub)))).toEqual([
      '/communaute/evenements/sortie-test',
      '/communaute/membres/test-bo',
      '/communaute/membres/test-bo',
      '/communaute/challenges/challenge-1',
      '/communaute/membres/test-bo',
      '/mon-espace/notifications',
    ]);
  });

  it('une sortie annulée le dit ; sans réponse, elle le dit aussi, et n’invente pas un compte', async () => {
    etat.page = {
      ...MEMBRE,
      sorties: [
        { ...SORTIE_DE_MEMBRE, annulee: true },
        { ...SORTIE_DE_MEMBRE, id: 'sortie-2', oui: 0, maReponse: null },
      ],
    };
    for (const [langue, annulee, sansReponse] of [
      ['fr', 'Annulée', 'Vous n’avez pas répondu'],
      ['en', 'Cancelled', 'You have not replied'],
    ] as const) {
      const lus = textes(corps(await rendre(langue, ouvrirClub)));
      expect(lus.slice(6, 8)).toEqual(['LIEU-1', annulee]);
      expect(lus.slice(14, 16)).toEqual([sansReponse, langue === 'fr' ? 'Nouvelles' : 'News']);
    }
  });

  it('l’encadrement propose et gère ; un simple membre, non ; publier suit le réglage du club', async () => {
    const PUBLIER = 'Publier';
    for (const [vue, gere, publie] of [
      [MEMBRE, false, false],
      [{ ...MEMBRE, club: { ...CLUB, publication: 'membres' } }, false, true],
      [encadrant(1, 'animateur'), true, true],
      [encadrant(2, 'admin'), true, true],
      [encadrant(3, 'admin'), true, true],
    ] as const) {
      etat.page = vue;
      const html = await rendre('fr', ouvrirClub);
      expect(liens(html).filter((href) => href.includes('/gestion'))).toEqual(
        gere ? ['/clubs/foulees/gestion#proposer', '/clubs/foulees/gestion'] : [],
      );
      expect(boutons(html).includes(PUBLIER)).toBe(publie);
    }
  });

  it('une personne ne signale ni son club, ni sa nouvelle ; elle retire la sienne, en deux temps', async () => {
    const mienne = { ...MEMBRE.publications[0]!, estAuteur: true, supprimable: true };
    etat.page = encadrant(3, 'admin', { publications: [mienne] });
    for (const [langue, retrait] of [
      ['fr', ['Retirer cette nouvelle', 'Le retrait est définitif.', 'Retirer définitivement']],
      ['en', ['Remove this post', 'Removing it is final.', 'Remove permanently']],
    ] as const) {
      const html = await rendre(langue, ouvrirClub);
      const lus = textes(corps(html));
      const debut = lus.indexOf(retrait[0]);
      expect(lus.slice(debut, debut + 3)).toEqual(retrait);
      expect(html).not.toContain('name="cibleType"');
    }
  });

  it('avant de quitter, la personne apprend ce que devient le club', async () => {
    for (const [vue, francais, anglais] of [
      [
        { ...encadrant(3, 'admin'), estSeulMembre: true },
        // Rien ne reste au club : il part aussi. La phrase s'arrête là.
        /^Vous êtes le seul membre : si vous partez, le club est supprimé, avec ses sorties, ses nouvelles et ses challenges\.$/,
        /^You are the only member: if you leave, the club is deleted, with its runs, its posts and its challenges\.$/,
      ],
      [
        encadrant(3, 'admin'),
        /^Si vous partez, le club passe au membre du plus haut rôle, puis au plus ancien\. Vos nouvelles, .* restent au club\.$/,
        /^If you leave, the club passes .* Your posts, .* stay with the club\.$/,
      ],
      [encadrant(2, 'admin'), /^Vos nouvelles, vos invitations/, /^Your posts, your invitations/],
    ] as const) {
      etat.page = vue;
      expect(textes(await rendre('fr', ouvrirClub)).at(-2)).toMatch(francais);
      expect(textes(await rendre('en', ouvrirClub)).at(-2)).toMatch(anglais);
    }
  });

  it('un club coupé se rétablit du même endroit', async () => {
    etat.page = { ...MEMBRE, avis: false };
    for (const [langue, texte, bouton] of [
      [
        'fr',
        'Les notifications de ce club sont coupées, sauf pour une sortie où vous avez répondu.',
        'Recevoir les notifications du club',
      ],
      [
        'en',
        'This club’s notifications are muted, except about a run you replied to.',
        'Receive the club’s notifications',
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirClub);
      expect(textes(html)).toContain(texte);
      expect(/<button[^>]*name="avis"[^>]*>[^<]*<\/button>/.exec(html)?.[0]).toMatch(
        new RegExp(`value="oui"[^>]*>${bouton}<`),
      );
    }
  });

  it('le message d’une arrivée ne se lit que par un membre, celui d’un départ que par qui est parti', async () => {
    for (const [vue, code, attendu] of [
      [MEMBRE, 'bienvenue', true],
      [VISITE, 'bienvenue', false],
      [VISITE, 'club-quitte', true],
      [MEMBRE, 'club-quitte', false],
      [MEMBRE, 'supprime', true],
      [MEMBRE, 'inconnu', false],
    ] as const) {
      etat.page = vue;
      const html = await rendre('fr', () => ouvrirClub(code));
      expect(html.includes('id="avis-social"'), `${code}, ${vue.estMembre ? 'membre' : 'autre'}`).toBe(attendu);
    }
  });

  it('un club fermé répond comme un club inconnu : la connexion à un visiteur, introuvable à un membre du site', async () => {
    etat.page = null;
    await expect(ouvrirClub()).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    etat.compte = null;
    await expect(ouvrirClub()).rejects.toThrow('connexion, puis /clubs/foulees');
    for (const langue of LANGUES) {
      etat.langue = langue;
      expect(await pageDuClub.generateMetadata(PARAMETRES)).toEqual({
        title: langue === 'fr' ? 'Club' : 'Running club',
        robots: { index: false, follow: false },
      });
    }
  });

  it('un ancien lien, qui porte l’identifiant du club, mène à son adresse pour de bon, dans la langue de la page', async () => {
    etat.page = null;
    etat.adresse = 'foulees-du-parc';
    await expect(ouvrirClub()).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;replace;/clubs/foulees-du-parc;308;' });
    etat.langue = 'en';
    await expect(ouvrirClub()).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;replace;/en/clubs/foulees-du-parc;308;',
    });
    expect(etat.appels.filter(([nom]) => nom === 'adresse')[0]).toEqual(['adresse', 'compte-test', 'foulees']);
  });

  it('hors des moteurs de recherche ; l’aperçu de partage ne présente qu’un club public', async () => {
    const metadonnees = (club: Partial<PageClub['club']>) => {
      etat.page = { ...VISITE, club: { ...CLUB, ...club } };
      return pageDuClub.generateMetadata(PARAMETRES);
    };
    const robots = { index: false, follow: false };
    expect(await metadonnees({})).toMatchObject({
      title: 'NOM-CLUB',
      description: PRESENTATION,
      robots,
      openGraph: { title: 'NOM-CLUB', description: PRESENTATION },
    });
    expect((await metadonnees({ description: '' })).description).toBe('Ce club n’a pas encore de présentation.');
    for (const acces of ['membres', 'prive'] as const) {
      expect(await metadonnees({ acces })).toEqual({ title: 'NOM-CLUB', robots });
    }
  });
});

describe('gestion d’un club', () => {
  const invitation = (autres: Partial<GestionClub['invitations'][number]> = {}) => ({
    id: 'invitation-1',
    creeLe: '2026-12-20T15:00:00.000Z',
    // 23 h 30 à Montréal le 31 décembre : le jour est celui du club, pas celui de Londres.
    expireLe: '2027-01-01T04:30:00.000Z',
    places: 10,
    utilisees: 3,
    pseudo: 'test-coureur',
    etat: 'valable' as const,
    ...autres,
  });
  const ANIMATEUR: GestionClub = {
    club: CLUB,
    rang: 1,
    administre: false,
    estCreateur: false,
    membres: [],
    exclus: [],
    invitations: [],
  };
  const membre = (id: string, autres: Partial<GestionClub['membres'][number]> = {}) => ({
    usagerId: id,
    pseudo: `test-${id}`,
    role: 'membre' as const,
    estCreateur: false,
    modifiable: true,
    ...autres,
  });
  const ADMINISTRATION: GestionClub = {
    ...ANIMATEUR,
    rang: 2,
    administre: true,
    membres: [
      membre('bo', { role: 'admin', estCreateur: true, modifiable: false }),
      membre('compte-test', { pseudo: 'test-coureur', role: 'admin', modifiable: false }),
      membre('ana', { role: 'animateur' }),
    ],
  };

  it('l’animation propose et invite, sans voir ni les membres, ni les réglages', async () => {
    etat.gestion = { ...ANIMATEUR, invitations: [invitation(), invitation({ id: 'invitation-2', etat: 'complete' })] };
    for (const [langue, etapes, titres, lignes, retirer] of [
      [
        'fr',
        ['Accueil', 'Clubs de course', 'NOM-CLUB', 'Gérer le club'],
        ['Proposer une sortie', 'Inviter'],
        [
          'Ouverte',
          '3 sur 10 · jusqu’au 31 décembre 2026',
          'Créée par test-coureur',
          'Retirer l’invitation',
          'Complète',
        ],
        'Retirer l’invitation (3 sur 10 · jusqu’au 31 décembre 2026)',
      ],
      [
        'en',
        ['Home', 'Running clubs', 'NOM-CLUB', 'Manage the club'],
        ['Propose a run', 'Invite people'],
        ['Open', '3 of 10 · until December 31, 2026', 'Created by test-coureur', 'Remove the invitation', 'Full'],
        'Remove the invitation (3 of 10 · until December 31, 2026)',
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirGestion);
      expect(fil(html)).toEqual(etapes);
      expect([...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map(([, titre]) => titre)).toEqual(titres);
      const liste = textes(html.slice(html.indexOf('<ul class="liste-gestion">'))).filter((t) => t !== retirer);
      expect(liste.slice(0, 5)).toEqual(lignes);
      expect(boutons(html)).toContain(retirer);
      if (langue === 'en') verifierAnglais(html);
    }
    expect(etat.appels[0]).toEqual(['gestion', 'compte-test', 'foulees']);
  });

  it('l’administration nomme et retire qui est sous elle, jamais elle-même ni la personne responsable', async () => {
    etat.gestion = {
      ...ADMINISTRATION,
      exclus: [{ usagerId: 'dan', pseudo: 'test-dan', excluLe: '2026-12-20T15:00:00.000Z' }],
    };
    for (const [langue, membres, exclus] of [
      [
        'fr',
        [
          ...['test-bo', 'Responsable', 'test-coureur', '(vous)', 'Administration', 'test-ana', 'Animation'],
          ...['Rôle et retrait', '(test-ana)', 'Rôle', 'Animation', 'Membre', 'Enregistrer le rôle'],
          'Cette personne quitte le club et ne peut pas revenir, même invitée, tant que son retrait n’est pas levé. Elle en est prévenue.',
          'Retirer du club',
        ],
        [
          'Lever le retrait (test-dan)',
          'Personnes retirées',
          'test-dan',
          'Retrait du 20 décembre 2026',
          'Lever le retrait',
        ],
      ],
      [
        'en',
        [
          ...['test-bo', 'Owner', 'test-coureur', '(you)', 'Administration', 'test-ana', 'Leader'],
          ...['Role and removal', '(test-ana)', 'Role', 'Leader', 'Member', 'Save the role'],
          'This person leaves the club and cannot come back, even if invited, until the removal is lifted. They are told about it.',
          'Remove from the club',
        ],
        [
          'Lift the removal (test-dan)',
          'People removed',
          'test-dan',
          'Removed on December 20, 2026',
          'Lift the removal',
        ],
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirGestion);
      const section = (id: string) =>
        new RegExp(`<section aria-labelledby="${id}">[\\s\\S]*?</section>`).exec(html)?.[0] ?? '';
      expect(textes(section('membres')).slice(2), langue).toEqual(membres);
      const lus = textes(section('retires'));
      expect(lus.filter((t) => exclus.some((attendu) => attendu === t))).toEqual(exclus);
      // Une seule personne à gérer : le rôle « Administration » ne se donne que par la personne responsable.
      expect(html.match(/name="role"/g)).toHaveLength(1);
      // Seule la personne responsable supprime le club.
      expect(textes(html)).not.toContain(langue === 'fr' ? 'Supprimer le club' : 'Delete the club');
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('la personne responsable peut nommer à l’administration et supprimer le club, en deux temps', async () => {
    etat.gestion = { ...ADMINISTRATION, rang: 3, estCreateur: true };
    const francais = await rendre('fr', ouvrirGestion);
    expect(/<select[^>]*name="role"[\s\S]*?<\/select>/.exec(francais)?.[0].match(/value="[^"]*"/g)).toEqual([
      'value="admin"',
      'value="animateur"',
      'value="membre"',
    ]);
    expect(textes(francais).slice(-3)).toEqual([
      'Supprimer le club',
      'La suppression est définitive : les membres, les sorties, les nouvelles et les challenges du club partent avec.',
      'Supprimer définitivement',
    ]);
    // Personne n'a été retiré : la section n'existe pas.
    expect(textes(francais)).not.toContain('Personnes retirées');
    const anglais = await rendre('en', ouvrirGestion);
    expect(textes(anglais).slice(-3)[0]).toBe('Delete the club');
    verifierAnglais(anglais);
  });

  it('le lien d’une invitation se lit une fois, tant que l’invitation existe', async () => {
    const adresse = `https://essai.example.test/clubs/invitation/${JETON}`;
    etat.reponses.actionCreerInvitation = {
      reussi: true,
      message: 'REPONSE',
      lien: { adresse, invitationId: 'invitation-1' },
    } as EtatForm;
    etat.gestion = { ...ANIMATEUR, invitations: [invitation()] };
    const avant = await rendre('fr', ouvrirGestion);
    expect(avant).toContain(`value="${adresse}"`);
    expect(avant).toContain('REPONSE');
    // Retirée, elle emporte son lien, et la réponse qui l'annonçait.
    etat.gestion = ANIMATEUR;
    const apres = await rendre('fr', ouvrirGestion);
    expect(apres).not.toContain(adresse);
    expect(apres).not.toContain('REPONSE');
    expect(textes(apres)).toContain('Aucune invitation en cours.');
  });

  it('un formulaire refusé garde ce qui a été écrit, avec l’erreur sous son champ', async () => {
    etat.gestion = { ...ADMINISTRATION, club: { ...CLUB, fuseau: 'Asia/Tokyo' } };
    etat.reponses.actionProposerSortie = {
      message: 'REFUS',
      erreurs: { heure: 'ERREUR-HEURE' },
      valeurs: { titre: 'ECRIT-1', lieu: 'ECRIT-2', debutLe: '2026-12-27', heure: '', description: 'ECRIT-3' },
    };
    const html = await rendre('fr', ouvrirGestion);
    for (const ecrit of ['value="ECRIT-1"', 'value="ECRIT-2"', 'value="2026-12-27"', '>ECRIT-3</textarea>', 'REFUS']) {
      expect(html).toContain(ecrit);
    }
    expect(/<input[^>]*name="heure"[^>]*>/.exec(html)?.[0]).toContain('aria-invalid="true"');
    expect(html).toContain('ERREUR-HEURE');
    // Un fuseau hors de la liste reste proposé : enregistrer le nom ne le change pas. L'heure locale est la sienne.
    expect(html).toContain('<option value="Asia/Tokyo" selected="">Tokyo</option>');
    expect(textes(html)).toContain('Heure locale : Tokyo.');
  });

  it('fermée à toute autre personne', async () => {
    etat.gestion = null;
    await expect(ouvrirGestion()).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    etat.compte = null;
    await expect(ouvrirGestion()).rejects.toThrow('connexion, puis /clubs/foulees/gestion');
    expect(await pageGestion.generateMetadata()).toEqual({
      title: 'Gérer un club',
      robots: { index: false, follow: false },
    });
  });
});

describe('invitation à un club', () => {
  const invitation = (autres: Partial<InvitationLue> = {}): InvitationLue => ({
    club: { nom: 'NOM-CLUB', description: PRESENTATION },
    etat: 'valable',
    slug: null,
    ...autres,
  });

  it('l’ouvrir n’inscrit personne : la page présente le club et ce que l’entrée montre, puis un bouton', async () => {
    etat.invitation = invitation();
    for (const [langue, haut, bas] of [
      [
        'fr',
        ['Rejoindre NOM-CLUB', 'Ouvrir ce lien ne vous engage à rien : c’est à vous de choisir.'],
        [
          PRESENTATION,
          'En entrant, votre pseudo se montre aux membres du club, et vous voyez le lieu et l’heure des sorties.',
          'Rejoindre le club',
        ],
      ],
      [
        'en',
        ['Join NOM-CLUB', 'Opening this link commits you to nothing: the choice is yours.'],
        [
          PRESENTATION,
          'If you join, club members see your username, and you see the place and time of the runs.',
          'Join the club',
        ],
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirInvitation);
      expect(entete(html), langue).toEqual(haut);
      expect(textes(corps(html)), langue).toEqual(bas);
      expect(caches(html)).toEqual([`jeton=${JETON}`]);
      if (langue === 'en') verifierAnglais(html);
    }
    expect(etat.appels).toEqual([
      ['invitation', 'compte-test', JETON],
      ['invitation', 'compte-test', JETON],
    ]);
  });

  it('sans compte, sans accord ou sans adresse confirmée, la personne revient à l’invitation après l’étape', async () => {
    etat.invitation = invitation();
    const suite = `%2Fclubs%2Finvitation%2F${JETON}`;
    for (const [compte, attendus] of [
      [null, [`/compte/inscription?suite=${suite}`, `/compte/connexion?suite=${suite}`]],
      [{ ...COMPTE, politiqueAJour: false }, [`/compte/politique?suite=${suite}`]],
      [{ ...COMPTE, adresseConfirmee: false }, ['/mon-espace/securite']],
    ] as const) {
      etat.compte = compte;
      const html = await rendre('fr', ouvrirInvitation);
      expect(liens(corps(html))).toEqual(attendus);
      expect(boutons(html)).toEqual([]);
      expect(
        textes(html).includes('Créez un compte gratuit ou connectez-vous : vous reviendrez à cette invitation.'),
      ).toBe(compte === null);
      verifierAnglais(await rendre('en', ouvrirInvitation));
    }
  });

  it('chaque invitation qui ne sert plus le dit, sans présenter le club', async () => {
    for (const [lue, francais, anglais, lien] of [
      [
        invitation({ etat: 'expiree' }),
        'Cette invitation a expiré. Demandez un nouveau lien au club.',
        'This invitation has expired. Ask the club for a new link.',
        '/clubs',
      ],
      [
        invitation({ etat: 'complete' }),
        'Toutes les places de cette invitation sont prises. Demandez un nouveau lien au club.',
        'All the places on this invitation are taken. Ask the club for a new link.',
        '/clubs',
      ],
      [
        invitation({ etat: 'exclu' }),
        'Un responsable vous a retiré de ce club : vous ne pouvez pas le rejoindre.',
        'Someone running this club removed you from it: you cannot join it.',
        '/clubs',
      ],
      [
        invitation({ etat: 'deja', slug: 'foulees' }),
        'Vous êtes déjà membre de ce club.',
        'You are already a member of this club.',
        '/clubs/foulees',
      ],
      [
        null,
        'Cette invitation a expiré ou a été retirée. Demandez un nouveau lien au club.',
        'This invitation has expired or was removed. Ask the club for a new link.',
        '/clubs',
      ],
    ] as const) {
      etat.invitation = lue;
      const html = await rendre('fr', ouvrirInvitation);
      expect(textes(corps(html))[0]).toBe(francais);
      expect(liens(corps(html))).toEqual([lien]);
      expect(boutons(html)).toEqual([]);
      expect(html).not.toContain(PRESENTATION);
      expect(entete(html)).toEqual([lue ? 'Rejoindre NOM-CLUB' : 'Invitation à un club']);
      const enAnglais = await rendre('en', ouvrirInvitation);
      expect(textes(corps(enAnglais))[0]).toBe(anglais);
      expect(liens(corps(enAnglais))).toEqual([`/en${lien}`]);
      verifierAnglais(enAnglais);
    }
  });

  it('un jeton mal formé n’interroge pas les données ; l’onglet ne nomme jamais le club', async () => {
    etat.invitation = invitation();
    for (const jeton of ['court', 'J'.repeat(44), `${'J'.repeat(42)}%`]) {
      expect(entete(await rendre('fr', () => ouvrirInvitation(jeton)))).toEqual(['Invitation à un club']);
    }
    expect(etat.appels).toEqual([]);
    expect(await pageInvitation.generateMetadata()).toEqual({
      title: 'Invitation à un club',
      robots: { index: false, follow: false },
    });
  });
});

describe('page d’une sortie de club', () => {
  const VUE: PageSortieClub = {
    sortie: {
      id: 'sortie-test',
      titre: 'TITRE-1',
      lieu: 'LIEU-1',
      debutLe: '2026-12-27',
      heure: '09:00',
      fuseau: 'America/Montreal',
      description: PRESENTATION,
    },
    club: { nom: 'NOM-CLUB', slug: 'foulees' },
    annulee: false,
    commencee: false,
    estAuteur: false,
    gerable: false,
    maReponse: 'peut-etre',
    oui: [
      { pseudo: 'test-bo', profilOuvert: true },
      { pseudo: 'test-ana', profilOuvert: false },
    ],
    peutEtre: [{ pseudo: 'test-coureur', profilOuvert: false }],
    non: 1,
  };

  it('un membre lit quand, où et qui vient, répond d’un geste, et sait à qui il a affaire', async () => {
    etat.sortie = VUE;
    for (const [langue, haut, bas] of [
      [
        'fr',
        [
          ...['TITRE-1', 'dimanche 27 décembre 2026 à 09 h 00', 'Rendez-vous', 'LIEU-1', 'Heure locale', 'Montréal'],
          ...['Club', 'NOM-CLUB'],
        ],
        [
          ...['Y allez-vous ?', PRESENTATION, 'Y allez-vous ?', 'Oui', 'Peut-être', 'Non'],
          'Vous pouvez changer d’avis jusqu’au départ. Une réponse annonce une présence, personne ne la contrôle.',
          ...['Qui vient', '2 personnes y vont', 'test-bo', 'test-ana', '1 personne y va peut-être', 'test-coureur'],
          '1 personne n’y va pas',
          'Cette sortie est organisée par un membre, pas par l’équipe du site. Retrouvez-vous dans un lieu public, et prévenez un proche si vous n’y connaissez personne.',
          ...signalement('fr', 'evenement'),
        ],
      ],
      [
        'en',
        [
          ...['TITRE-1', 'Sunday, December 27, 2026 at 9:00 a.m.', 'Meeting place', 'LIEU-1', 'Local time', 'Montréal'],
          ...['Run by', 'NOM-CLUB'],
        ],
        [
          ...['Are you going?', PRESENTATION, 'Are you going?', 'Yes', 'Maybe', 'No'],
          'You can change your mind until the start. A reply only says you plan to come: nobody checks it.',
          ...['Who is coming', '2 people going', 'test-bo', 'test-ana', '1 person may go', 'test-coureur'],
          '1 person not going',
          'This run is organized by a member, not by the site’s team. Meet in a public place, and tell someone close to you if you do not know anyone there.',
          ...signalement('en', 'evenement'),
        ],
      ],
    ] as const) {
      const html = await rendre(langue, ouvrirSortie);
      expect(entete(html), langue).toEqual(haut);
      expect(textes(corps(html)), langue).toEqual(bas);
      // Sa réponse, et elle seule, est enfoncée.
      expect(
        [...html.matchAll(/value="([a-z-]+)"[^>]*aria-pressed="(true|false)"/g)].map(([, v, p]) => `${v}:${p}`),
      ).toEqual(['oui:false', 'peut-etre:true', 'non:false']);
      if (langue === 'en') verifierAnglais(html);
    }
    expect(etat.appels[0]).toEqual(['sortie', 'compte-test', 'sortie-test']);
  });

  it('annulée ou commencée, elle ne prend plus de réponse ni de correction ; elle peut être supprimée', async () => {
    for (const [autres, francais, anglais] of [
      [{ annulee: true }, 'Cette sortie est annulée.', 'This run is cancelled.'],
      [
        { commencee: true },
        'Cette sortie a commencé : les réponses sont closes.',
        'This run has started: replies are closed.',
      ],
    ] as const) {
      etat.sortie = { ...VUE, ...autres, estAuteur: true, gerable: true };
      const html = await rendre('fr', ouvrirSortie);
      expect(textes(html)).toContain(francais);
      expect(html).not.toContain('aria-pressed');
      expect(boutons(html)).toEqual(['Supprimer définitivement']);
      const enAnglais = await rendre('en', ouvrirSortie);
      expect(textes(enAnglais)).toContain(anglais);
      verifierAnglais(enAnglais);
    }
  });

  it('à venir, elle se corrige et s’annule par qui la gère, et ne se supprime pas ; sans réponse, elle le dit', async () => {
    etat.sortie = { ...VUE, gerable: true, estAuteur: true, maReponse: null, oui: [], peutEtre: [], non: 0 };
    const html = await rendre('fr', ouvrirSortie);
    expect(boutons(html)).toEqual(['Oui', 'Peut-être', 'Non', 'Enregistrer la sortie', 'Annuler la sortie']);
    expect(textes(html)).toContain('Aucune réponse pour l’instant.');
    for (const valeur of ['TITRE-1', 'LIEU-1', '2026-12-27', '09:00']) expect(html).toContain(`value="${valeur}"`);
    verifierAnglais(await rendre('en', ouvrirSortie));
  });

  it('l’onglet dit « Sortie de club », sans son titre ; une autre personne n’y trouve rien', async () => {
    etat.sortie = VUE;
    const parametres = { params: Promise.resolve({ id: 'sortie-test' }) };
    expect((await pageEvenement.generateMetadata(parametres)).title).toBe('Sortie de club');
    etat.sortie = null;
    expect((await pageEvenement.generateMetadata(parametres)).title).not.toBe('Sortie de club');
    await expect(ouvrirSortie()).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  });
});

describe('notifications', () => {
  const SEMAINE = { debut: '2026-12-07', fin: '2026-12-13' };
  const avis = (type: AvisAffiche['type'], autres: Partial<AvisAffiche> = {}): AvisAffiche => ({
    id: `avis-${type}`,
    type,
    creeLe: '2026-12-20T15:00:00.000Z',
    lu: true,
    club: type.startsWith('challenge-') ? null : { nom: 'NOM-CLUB', slug: 'foulees' },
    sortie: type.startsWith('sortie-')
      ? { id: 'sortie-test', titre: 'TITRE-1', debutLe: '2026-12-27', heure: '09:00' }
      : null,
    challenge: type.startsWith('challenge-')
      ? {
          slug: 'essai',
          titreFr: 'TITRE-FR',
          titreEn: 'TITLE-EN',
          semaine: AVIS_DE_SEMAINE.includes(type) ? SEMAINE : null,
        }
      : null,
    ...autres,
  });
  /** Phrases de la liste, sans les balises. */
  const phrases = (html: string) =>
    [...html.matchAll(/<li[^>]*><p>([\s\S]*?)<\/p>/g)].map(([, phrase = '']) => phrase.replace(/<[^>]*>/g, ''));

  it('chaque sorte de notification fait une phrase entière, avec ce dont elle parle à ouvrir', async () => {
    etat.avis = TYPES_AVIS.map((type) =>
      avis(type, type === 'club-retrait' ? { club: { nom: 'NOM-CLUB', slug: null } } : {}),
    );
    const francais = await rendre('fr', pageNotifications.default);
    const jour = 'dimanche 27 décembre 2026 à 09 h 00';
    expect(phrases(francais)).toEqual([
      `NOM-CLUB propose TITRE-1, ${jour}.`,
      `Le lieu, le jour ou l’heure a changé pour TITRE-1, ${jour}. Club : NOM-CLUB.`,
      `TITRE-1, ${jour}, est annulée. Club : NOM-CLUB.`,
      `C’est bientôt : TITRE-1, ${jour}. Club : NOM-CLUB.`,
      'Du nouveau dans NOM-CLUB.',
      'Votre rôle a changé dans NOM-CLUB.',
      'Un responsable vous a retiré du club NOM-CLUB.',
      'C’est parti : TITRE-FR a commencé.',
      'Du 7 au 13 décembre 2026 : semaine validée dans TITRE-FR.',
      'Nouveau règlement pour TITRE-FR : ce qui change, et quand.',
      'Du 7 au 13 décembre 2026 : la semaine se termine bientôt dans TITRE-FR. C’est le rappel que vous avez demandé.',
    ]);
    const anglais = await rendre('en', pageNotifications.default);
    const day = 'Sunday, December 27, 2026 at 9:00 a.m.';
    expect(phrases(anglais)).toEqual([
      `NOM-CLUB is proposing TITRE-1, ${day}.`,
      `The place, day or time has changed for TITRE-1, ${day}. Club: NOM-CLUB.`,
      `TITRE-1, ${day}, is cancelled. Club: NOM-CLUB.`,
      `Coming up: TITRE-1, ${day}. Club: NOM-CLUB.`,
      'News from NOM-CLUB.',
      'Your role has changed in NOM-CLUB.',
      'Someone running the club NOM-CLUB removed you from it.',
      'It’s on: TITLE-EN has started.',
      'From December 7 to 13, 2026: week completed in TITLE-EN.',
      'New rules for TITLE-EN: what changes, and when.',
      'From December 7 to 13, 2026: the week ends soon in TITLE-EN. This is the reminder you asked for.',
    ]);
    verifierAnglais(anglais);
    // Un club quitté n'a plus de lien : sa page ne s'ouvrirait pas.
    const liensDesAvis = liens(francais.slice(francais.indexOf('<ul class="liste-avis">')));
    expect(liensDesAvis.filter((href) => href === '/clubs/foulees')).toHaveLength(6);
    expect(liensDesAvis.filter((href) => href === '/communaute/evenements/sortie-test')).toHaveLength(4);
    expect(liensDesAvis.filter((href) => href === '/challenges/essai')).toHaveLength(4);
    expect(liensDesAvis.filter((href) => href === '/challenges/essai/reglement')).toHaveLength(1);
  });

  it('les nouvelles sont signalées par un mot ; le bouton « lu » n’existe que s’il en reste', async () => {
    etat.avis = [avis('publication', { lu: false }), avis('club-role')];
    for (const [langue, nouveau, marquer] of [
      ['fr', 'Nouveau', 'Tout marquer comme lu'],
      ['en', 'New', 'Mark everything as read'],
    ] as const) {
      const html = await rendre(langue, pageNotifications.default);
      expect(textes(html).filter((t) => t === nouveau)).toHaveLength(1);
      expect(boutons(html)[0]).toBe(marquer);
    }
    etat.avis = [avis('publication')];
    etat.reponses.actionMarquerAvisLus = { reussi: true, message: 'REPONSE' };
    const html = await rendre('fr', pageNotifications.default);
    expect(boutons(html)).toEqual(['Enregistrer mes choix']);
    expect(textes(html)).toContain('REPONSE');
  });

  it('sans notification, la page dit ce qui viendra ; les réglages sont ceux de la personne', async () => {
    etat.reglages = { ...REGLAGES_PAR_DEFAUT, publications: false };
    const html = await rendre('fr', pageNotifications.default);
    expect(textes(corps(html))[0]).toMatch(/^Aucune notification pour l’instant/);
    expect(liens(corps(html))).toEqual(['/clubs', '/challenges']);
    expect([...html.matchAll(/type="checkbox"([^>]*)name="(\w+)"|name="(\w+)" type="checkbox"([^>]*)/g)]).toHaveLength(
      7,
    );
    expect([...html.matchAll(/<legend[^>]*>([^<]*)</g)].map(([, legende]) => legende)).toEqual([
      'Mes clubs',
      'Mes challenges',
      'Par courriel',
    ]);
    const coches = [...html.matchAll(/<input[^>]*type="checkbox"[^>]*>/g)]
      .filter(([balise]) => balise.includes('checked'))
      .map(([balise]) => /name="(\w+)"/.exec(balise)?.[1]);
    expect(coches).toEqual(['nouvellesSorties', 'changements', 'rappels', 'challenges']);
    const anglais = await rendre('en', pageNotifications.default);
    verifierAnglais(anglais);
    expect(await pageNotifications.generateMetadata()).toEqual({
      title: 'Notifications',
      robots: { index: false, follow: false },
    });
  });
});

describe('notifications non lues, en tête de Mon espace', () => {
  it('compte celles des clubs et des challenges ensemble ; tout lu, elle ne montre rien', async () => {
    const non = (type: AvisAffiche['type'], lu: boolean): AvisAffiche => ({
      ...{ id: `${type}-${lu}`, type, creeLe: '2026-12-20T15:00:00.000Z', lu, club: null, sortie: null },
      challenge: null,
    });
    const ligne = () => NotificationsNonLues({ usagerId: 'compte-test', langue: etat.langue });
    etat.avis = [non('publication', false), non('challenge-semaine', false), non('publication', true)];
    for (const [langue, dits, adresse] of [
      ['fr', ['2 notifications non lues', 'Lire mes notifications'], '/mon-espace/notifications'],
      ['en', ['2 unread notifications', 'Read my notifications'], '/en/mon-espace/notifications'],
    ] as const) {
      const html = await rendre(langue, ligne);
      expect(textes(html)).toEqual(dits);
      expect(liens(html)).toEqual([adresse]);
    }
    etat.avis = [non('publication', false)];
    expect(textes(await rendre('fr', ligne))[0]).toBe('1 notification non lue');
    etat.avis = [non('publication', true)];
    expect(await rendre('fr', ligne)).toBe('');
  });
});

describe('« Mes clubs », dans Mon espace', () => {
  const carte = () => CarteClubsEspace({ usagerId: 'compte-test', langue: etat.langue });
  const club = { id: 'club-test', slug: 'foulees', nom: 'NOM-CLUB' };

  it('montre les trois prochaines sorties, chacune avec son club', async () => {
    etat.mesClubs = [club];
    etat.prochaines = [1, 2, 3, 4].map((n) => ({
      ...SORTIE_DE_MEMBRE,
      id: `sortie-${n}`,
      titre: `TITRE-${n}`,
      club: 'NOM-CLUB',
    }));
    for (const [langue, prefixe] of [
      ['fr', ''],
      ['en', '/en'],
    ] as const) {
      const html = await rendre(langue, carte);
      expect(liens(html)).toEqual([
        ...[1, 2, 3].map((n) => `${prefixe}/communaute/evenements/sortie-${n}`),
        `${prefixe}/clubs/foulees`,
      ]);
      expect(textes(html).filter((t) => t === 'NOM-CLUB')).toHaveLength(4);
      if (langue === 'en') verifierAnglais(html);
    }
  });

  it('sans sortie prévue, elle le dit ; sans club, elle mène au catalogue et ne cherche pas de sortie', async () => {
    etat.mesClubs = [club];
    expect(textes(await rendre('fr', carte))).toEqual([
      'Mes clubs',
      'Aucune sortie prévue dans vos clubs.',
      'NOM-CLUB',
    ]);
    etat.mesClubs = [];
    etat.appels.length = 0;
    const html = await rendre('fr', carte);
    expect(textes(html)).toEqual([
      'Mes clubs',
      'Courir à plusieurs, à heure dite : rejoignez un club, ou créez le vôtre.',
      'Voir les clubs',
    ]);
    expect(liens(html)).toEqual(['/clubs']);
    expect(etat.appels.map(([nom]) => nom)).not.toContain('prochaines');
    verifierAnglais(await rendre('en', carte));
  });
});
