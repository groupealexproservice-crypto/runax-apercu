import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EvenementAudit } from '@/lib/domain/audit';
import { RUBRIQUES_AVIS, type TexteAvis } from '@/lib/domain/avis-incident';
import type { AvisPourEquipe, ResumeAvis } from '@/lib/serveur/avis-incident';
import type {
  AffectationEquipe,
  CoachEquipe,
  CoachingAthlete,
  EspaceCoach,
  ProgrammeAthlete,
} from '@/lib/serveur/coaching';
import type { DetailSortie, ProfilPublic, SignalementEquipe } from '@/lib/serveur/communaute';
import type { CompteTrouve } from '@/lib/serveur/equipe';
import type { SortieJournal } from '@/lib/serveur/journal';
import type { ContestationPourEquipe, DecisionPourAuteur, SignalementPourSignaleur } from '@/lib/serveur/moderation';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Jour d'un instant affiché à l'heure de Montréal. Les instants sont gardés en UTC : le soir, à Montréal, leurs dix
 * premiers caractères donnent déjà le lendemain. Chaque page du serveur qui montre le jour d'un instant est rendue ici
 * avec des données du soir : elle doit donner ce jour-là, jamais le lendemain. Le compte connecté, la langue, les
 * données et les actions sont simulés ; les dates données par le navigateur (import d'une sortie) sont vérifiées dans
 * tests/e2e/langues.spec.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  /** Ce que rend chaque fonction du serveur, par nom. */
  donnees: {} as Record<string, unknown>,
}));

/** Fonction du serveur : rend la donnée prévue par le test ; une donnée oubliée échoue au lieu de rendre une page vide. */
const serveur = vi.hoisted(() => (nom: string) => async () => {
  if (!(nom in etat.donnees)) throw new Error(`Donnée non prévue par le test : ${nom}`);
  return etat.donnees[nom];
});
const actions = vi.hoisted(
  () =>
    (...noms: string[]) =>
      Object.fromEntries(noms.map((nom) => [nom, async () => ({})])),
);
const compte = vi.hoisted(() => ({
  id: 'compte-test',
  pseudo: 'test-coureur',
  pseudoNormalise: 'test-coureur',
  courriel: 'test-coureur@example.test',
  estAdmin: true,
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => compte,
  exigerUsager: async () => compte,
  vueDe: () => ({ usagerId: compte.id, estAdmin: compte.estAdmin }),
}));
vi.mock('@/lib/serveur/moderation', () => ({
  decisionsPourAuteur: serveur('decisions'),
  signalementsDe: serveur('mesSignalements'),
  contestationsPourEquipe: serveur('contestations'),
}));
vi.mock('@/lib/serveur/communaute', () => ({
  signalementsPourEquipe: serveur('signalements'),
  profilPublic: serveur('profilPublic'),
  sortieCommunautaire: serveur('sortiePartagee'),
}));
vi.mock('@/lib/serveur/coaching', () => ({
  affectationsPourEquipe: serveur('affectations'),
  coachsPourEquipe: serveur('coachs'),
  coachingDeAthlete: serveur('coaching'),
  programmesPubliesPour: serveur('programmes'),
  espaceCoachPour: serveur('espaceCoach'),
  estCoach: async () => false,
}));
vi.mock('@/lib/serveur/equipement', () => ({
  equipementDe: async () => ({ chaussures: [], sansPaire: [], paireDe: {} }),
}));
vi.mock('@/lib/serveur/objectifs', () => ({
  objectifsDeLaSortie: async () => ({ conclus: [], possibles: [] }),
}));
vi.mock('@/lib/serveur/journal', () => ({
  sortiePourLecteur: serveur('sortie'),
  journalDe: serveur('journal'),
}));
vi.mock('@/lib/serveur/pilotage', () => ({ posteDe: serveur('poste'), postePourCoach: serveur('poste') }));
vi.mock('@/lib/serveur/acces-coach', async (original) => ({
  ...(await original<typeof import('@/lib/serveur/acces-coach')>()),
  empreinteAcces: async () => 'fixe',
}));
vi.mock('@/lib/serveur/plans-enregistres', () => ({
  plansDe: serveur('plans'),
  plansPourCoach: serveur('plansDuCoach'),
  alluresDe: serveur('allures'),
}));
vi.mock('@/lib/serveur/references-allure', () => ({ referencePourCoach: serveur('demandeReference') }));
vi.mock('@/lib/serveur/second-facteur', () => ({ etatSecondFacteur: serveur('secondFacteur') }));
vi.mock('@/lib/serveur/audit', () => ({ journalPourEquipe: serveur('journalEquipe') }));
vi.mock('@/lib/serveur/avis-incident', () => ({
  avisRecents: serveur('avisRecents'),
  avisPourEquipe: serveur('avis'),
  coordonneesResponsable: () => null,
  PSEUDOS_AFFICHES: 100,
}));
vi.mock('@/lib/serveur/comptes', () => ({ profilDe: serveur('profil') }));
vi.mock('@/lib/actions/administration', () =>
  actions('appliquerDecision', 'repondreAContestation', 'chercherCompteEquipe', 'supprimerCompteEquipe'),
);
vi.mock('@/lib/actions/avis-incident', () =>
  actions('abandonnerAvisEquipe', 'envoyerAvisEquipe', 'preparerAvisEquipe'),
);
vi.mock('@/lib/actions/moderation', () => actions('contesterUneDecision'));
vi.mock('@/lib/actions/communaute', () =>
  actions(
    'basculerBravo',
    'commenterSortie',
    'supprimerCommentaire',
    'signalerContenu',
    'bloquerMembre',
    'debloquerMembre',
  ),
);
vi.mock('@/lib/actions/coaching', () =>
  actions(
    'accorderRole',
    'retirerRoleCoachAction',
    'proposerAffectationEquipe',
    'terminerAffectationEquipe',
    'repondreProposition',
    'terminerMonSuivi',
    'enregistrerProgrammeCoach',
    'changerStatutProgrammeCoach',
  ),
);
vi.mock('@/lib/actions/journal', () => actions('changerPartage', 'supprimerMaSortie', 'supprimerTraceSortie'));
vi.mock('@/lib/actions/pilotage', () => actions('deciderAlerteCoach'));
vi.mock('@/lib/actions/social', () => actions('actionDeciderSocial'));
vi.mock('@/lib/actions/plans', () =>
  actions('ajouterSeanceAuPlan', 'comparerSeance', 'deciderProposition', 'proposerEcartCoach', 'repondreReference'),
);
vi.mock('@/lib/actions/second-facteur', () =>
  actions('preparerMonSecondFacteur', 'activerMonSecondFacteur', 'retirerMonSecondFacteur'),
);
vi.mock('@/lib/actions/securite', () =>
  actions(
    'annulerMonChangementAdresse',
    'changerMonMotDePasse',
    'choisirLangueCourriels',
    'demanderMonChangementAdresse',
    'renvoyerMaConfirmation',
  ),
);
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));
// Le compte trouvé par l'équipe est la réponse d'une action : le formulaire est rendu comme après cette réponse.
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return {
    ...react,
    useActionState: (action: unknown, initial: unknown, lien?: string) => {
      const [reponse, envoyer, enCours] = react.useActionState(action as () => unknown, initial, lien);
      return [action === etat.donnees.actionRecherche ? etat.donnees.recherche : reponse, envoyer, enCours];
    },
  };
});

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { ajouterJoursIso, bornesSansRedite, formaterDateHeure, formaterDateLongue, formaterJour, premierDuMois } =
  await import('@/lib/domain/validation');

/** Un soir à Montréal, ce jour-là : 20 h 30 en hiver, 21 h 30 en été. En UTC, c'est déjà le lendemain. */
const soirDu = (jour: string) => `${ajouterJoursIso(jour, 1)}T01:30:00.000Z`;

/** Rendu d'une page dans une langue, espaces insécables compris comme des espaces. */
async function rendre(langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.langue = langue;
  const contenu = await page();
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu)).replace(
    /[\u00a0\u202f]/g,
    ' ',
  );
}

/** Le rendu donne chacun de ces jours, et le lendemain d'aucun. */
function verifierJours(html: string, langue: Locale, jours: readonly string[]) {
  for (const jour of jours) {
    expect(html).toContain(formaterDateLongue(jour, langue));
    expect(html).not.toContain(formaterDateLongue(ajouterJoursIso(jour, 1), langue));
  }
}

beforeEach(() => {
  etat.langue = 'fr';
  etat.donnees = {};
});

afterEach(() => {
  vi.useRealTimers();
});

describe('premier jour d’un mois', () => {
  it('s’écrit « 1er » en français, avec ou sans l’heure ; les autres jours et l’anglais ne changent pas', () => {
    expect(formaterDateLongue('2027-03-01', 'fr')).toBe('1er mars 2027');
    expect(formaterDateLongue('2027-03-01', 'en')).toBe('March 1, 2027');
    for (const jour of ['11', '21', '31']) expect(formaterDateLongue(`2027-03-${jour}`)).toBe(`${jour} mars 2027`);
    expect(formaterJour('2026-08-01T12:00:00.000Z', 'fr')).toBe('1er août 2026');
    expect(formaterDateHeure('2026-07-01T16:05:00.000Z', 'fr')).toBe('1er juillet 2026 à 12\u00a0h\u00a005');
    expect(formaterDateHeure('2026-07-02T05:05:00.000Z', 'fr')).toBe('2 juillet 2026 à 01\u00a0h\u00a005');
    expect(premierDuMois('vendredi 1 janvier', 'fr')).toBe('vendredi 1er janvier');
    expect(premierDuMois('1 déc.', 'fr')).toBe('1er déc.');
    expect(premierDuMois('Friday, January 1', 'en')).toBe('Friday, January 1');
  });

  it('une période ne répète ni son mois ni son année', () => {
    const du = (debut: string, fin: string, langue: Locale) => {
      const bornes = bornesSansRedite(debut, fin, langue);
      return langue === 'fr' ? `Du ${bornes.debut} au ${bornes.fin}` : `From ${bornes.debut} to ${bornes.fin}`;
    };
    expect(du('2026-12-07', '2026-12-13', 'fr')).toBe('Du 7 au 13 décembre 2026');
    expect(du('2026-12-07', '2026-12-13', 'en')).toBe('From December 7 to 13, 2026');
    expect(du('2026-12-01', '2026-12-31', 'fr')).toBe('Du 1er au 31 décembre 2026');
    expect(du('2026-09-28', '2026-10-01', 'fr')).toBe('Du 28 septembre au 1er octobre 2026');
    expect(du('2026-09-28', '2026-10-01', 'en')).toBe('From September 28 to October 1, 2026');
    expect(du('2026-12-28', '2027-01-03', 'fr')).toBe('Du 28 décembre 2026 au 3 janvier 2027');
    expect(du('2026-12-28', '2027-01-03', 'en')).toBe('From December 28, 2026 to January 3, 2027');
  });
});

describe('jour d’un instant, à l’heure de Montréal', () => {
  it('le soir à Montréal reste ce jour-là, en hiver comme en été ; minuit ouvre le jour suivant', () => {
    // Hiver : cinq heures de moins qu'en UTC. 21 décembre à 23 h 59, puis minuit.
    expect(formaterJour('2026-12-22T04:59:59.999Z', 'fr')).toBe('21 décembre 2026');
    expect(formaterJour('2026-12-22T05:00:00.000Z', 'fr')).toBe('22 décembre 2026');
    expect(formaterJour('2026-12-22T04:59:59.999Z', 'en')).toBe('December 21, 2026');
    expect(formaterJour('2026-12-22T05:00:00.000Z', 'en')).toBe('December 22, 2026');
    // Été : quatre heures de moins. 30 juin à 23 h 59, puis minuit.
    expect(formaterJour('2026-07-01T03:59:59.999Z', 'fr')).toBe('30 juin 2026');
    expect(formaterJour('2026-07-01T04:00:00.000Z', 'fr')).toBe('1er juillet 2026');
    expect(formaterJour('2026-07-01T03:59:59.999Z', 'en')).toBe('June 30, 2026');
    // L'année aussi suit Montréal.
    expect(formaterJour('2027-01-01T02:00:00.000Z', 'en')).toBe('December 31, 2026');
  });

  it('une date sans heure garde son jour ; un texte qui n’est pas une date est rendu tel quel', () => {
    expect(formaterJour('2026-12-21', 'fr')).toBe('21 décembre 2026');
    expect(formaterJour('2026-12-21', 'en')).toBe('December 21, 2026');
    expect(formaterJour('pas une date', 'en')).toBe('pas une date');
    // La date du calendrier, elle, refuse un instant : il se verrait à l'écran au lieu de donner un mauvais jour.
    expect(formaterDateLongue('2026-12-22T01:30:00.000Z', 'fr')).toBe('2026-12-22T01:30:00.000Z');
  });

  it('aucune page ni aucun composant ne prend les dix premiers caractères d’un instant ; chaque format nomme son fuseau', () => {
    const sources = (dossier: string): string[] =>
      readdirSync(dossier, { withFileTypes: true }).flatMap((entree) => {
        const chemin = path.join(dossier, entree.name);
        if (entree.isDirectory()) return sources(chemin);
        return /\.tsx?$/.test(entree.name) ? [chemin] : [];
      });
    const pages = [...sources('app'), ...sources('components')];
    expect(pages.length).toBeGreaterThan(100);
    const coupe = /\.(?:slice|substring|substr)\(0, 10\)|\.split\('T'\)/;
    // Sans fuseau, une date suivrait la machine : UTC sur le serveur, le fuseau de l'appareil dans le navigateur.
    const machine = /\.get(?:FullYear|Month|Date|Day|Hours|Minutes)\(|\.toLocale(?:Date|Time)String\(/;
    for (const fichier of pages) {
      const source = readFileSync(fichier, 'utf8');
      expect(coupe.test(source), fichier).toBe(false);
      expect(machine.test(source), fichier).toBe(false);
    }
    let formats = 0;
    for (const fichier of [...pages, ...sources('lib')]) {
      for (const [, options = ''] of readFileSync(fichier, 'utf8').matchAll(/DateTimeFormat\(([^;]*)/g)) {
        // Le fuseau de l'appareil est lu, rien n'est écrit (fuseauDeLAppareil, lib/domain/fuseaux.ts).
        if (options.startsWith(').resolvedOptions()')) continue;
        formats++;
        // `fuseau` : nommé par l'appelant (lib/domain/fuseaux.ts, le fuseau d'un challenge).
        expect(options, fichier).toMatch(/timeZone: (?:'(?:America\/Montreal|UTC)'|fuseau\b)/);
      }
    }
    expect(formats).toBeGreaterThan(5);
  });
});

describe('pages qui donnent le jour d’un instant : un soir à Montréal, jamais le lendemain', () => {
  const contenu = { type: 'membre', disponible: true, titre: 'Votre profil', extrait: null } as const;
  const decision: DecisionPourAuteur = {
    id: 'decision-test',
    contenu,
    lienSortie: null,
    regle: 'Règle de test',
    regleDescription: 'Description de test.',
    explication: 'Explication de test.',
    decideLe: soirDu('2026-06-01'),
    etat: 'en-vigueur',
    leveeLe: null,
    contestation: 'aucune',
    contestationTexte: '',
    contesteLe: null,
    reponse: '',
    reponduLe: null,
    contestable: true,
    finDelai: '2026-12-02T01:30:00.000Z',
  };

  it.each([
    [
      'fr',
      'Vous pouvez contester cette décision jusqu’au 1er décembre 2026 à 20 h 30 (heure de Montréal).',
      '2 décembre 2026',
    ],
    ['en', 'You can appeal this decision until December 1, 2026 at 8:30 p.m. (Montréal time).', 'December 2, 2026'],
  ] as const)(
    'Modération (%s) : décision, levée, contestation, réponse et signalements ; le délai finit à une heure dite',
    async (langue, delai, jourUtc) => {
      const { default: Page } = await import('@/app/mon-espace/moderation/page');
      const signalement: SignalementPourSignaleur = {
        id: 'signalement-test',
        type: 'Un profil',
        motif: 'Motif de test',
        creeLe: soirDu('2026-08-03'),
        statut: 'Traité',
        fermeLe: soirDu('2026-08-05'),
      };
      etat.donnees = {
        decisions: [
          decision,
          {
            ...decision,
            id: 'decision-levee',
            decideLe: soirDu('2026-02-10'),
            etat: 'levee',
            leveeLe: soirDu('2026-02-20'),
            contestation: 'acceptee',
            contestationTexte: 'Contestation de test.',
            contesteLe: soirDu('2026-02-12'),
            reponse: 'Réponse de test.',
            reponduLe: soirDu('2026-02-18'),
            contestable: false,
          } satisfies DecisionPourAuteur,
        ],
        mesSignalements: [signalement],
      };
      const html = await rendre(langue, () => Page());
      verifierJours(html, langue, [
        '2026-06-01',
        '2026-02-10',
        '2026-02-20',
        '2026-02-12',
        '2026-02-18',
        '2026-08-03',
        '2026-08-05',
      ]);
      // Dernier instant pour contester : le jour UTC (2 décembre) promettrait un jour de trop.
      expect(html).toContain(delai);
      expect(html).not.toContain(jourUtc);
    },
  );

  it('Contestations, pour l’équipe', async () => {
    const { default: Page } = await import('@/app/administration/contestations/page');
    const contestation: ContestationPourEquipe = {
      decisionId: 'decision-test',
      contenu,
      auteur: 'test-coureur',
      langueAuteur: 'fr',
      regle: 'Règle de test',
      explication: 'Explication de test.',
      decideLe: soirDu('2026-06-01'),
      contestationTexte: 'Contestation de test.',
      contesteLe: soirDu('2026-06-10'),
    };
    etat.donnees = { contestations: [contestation] };
    verifierJours(await rendre('fr', () => Page()), 'fr', ['2026-06-01', '2026-06-10']);
  });

  it('Signalements, pour l’équipe', async () => {
    const { default: Page } = await import('@/app/administration/signalements/page');
    const signalement: SignalementEquipe = {
      id: 'signalement-test',
      motif: 'Motif de test',
      precision: '',
      creeLe: soirDu('2026-08-03'),
      statut: 'classe',
      fermeLe: soirDu('2026-08-05'),
      cible: {
        type: 'sortie',
        disponible: true,
        titre: 'Sortie de test',
        detail: '',
        auteur: 'test-coureur',
        langueAuteur: 'fr',
        masquee: false,
      },
    };
    etat.donnees = { signalements: [signalement] };
    verifierJours(await rendre('fr', () => Page()), 'fr', ['2026-08-03', '2026-08-05']);
  });

  it('Coachs et affectations, pour l’équipe', async () => {
    const { default: Page } = await import('@/app/administration/coachs/page');
    const coach: CoachEquipe = {
      usagerId: 'coach-test',
      pseudo: 'test-coach',
      accordeLe: soirDu('2026-03-02'),
      nbAthletesActifs: 1,
    };
    const affectation: AffectationEquipe = {
      id: 'affectation-test',
      statut: 'proposee',
      coachPseudo: 'test-coach',
      athletePseudo: 'test-coureur',
      proposeeLe: soirDu('2026-03-14'),
      repondueLe: null,
      termineeLe: null,
    };
    etat.donnees = { coachs: [coach], affectations: [affectation] };
    const html = await rendre('fr', () => Page({ searchParams: Promise.resolve({}) }));
    verifierJours(html, 'fr', ['2026-03-02', '2026-03-14']);
  });

  it('Comptes, pour l’équipe : le jour de création du compte trouvé', async () => {
    const { GestionCompte } = await import('@/components/administration/GestionCompte');
    const { chercherCompteEquipe } = await import('@/lib/actions/administration');
    const trouve: CompteTrouve = {
      id: 'compte-trouve',
      pseudo: 'test-coureur',
      creeLe: soirDu('2026-04-07'),
      pays: 'CA',
      ageMinimum: 14,
      nbSorties: 0,
      estCoach: false,
      estAdministrateur: false,
    };
    etat.donnees = { actionRecherche: chercherCompteEquipe, recherche: { reussi: true, compte: trouve } };
    const html = await rendre('fr', async () => createElement(GestionCompte));
    expect(html).toContain('Créé le 7 avril 2026');
    verifierJours(html, 'fr', ['2026-04-07']);
  });

  it('Journal des décisions, pour l’équipe : heures de Montréal, dites en tête de page', async () => {
    const { default: Page } = await import('@/app/administration/journal/page');
    const evenement: EvenementAudit = {
      id: 'evenement-test',
      creeLe: soirDu('2026-12-21'),
      action: 'contenu.masquer',
      acteurId: 'compte-test',
      acteurRole: 'administrateur',
      cibleType: 'sortie',
      cibleId: 'sortie-test',
      signalementId: null,
    };
    etat.donnees = { journalEquipe: [evenement] };
    const html = await rendre('fr', () => Page());
    expect(html).toContain('<time dateTime="2026-12-22T01:30:00.000Z">21 décembre 2026 à 20 h 30</time>');
    expect(html).toContain('Les heures sont celles de Montréal.');
  });

  it('Avis d’incident, pour l’équipe : préparation, envoi et délai à l’heure de Montréal, qui est dite', async () => {
    const [{ default: Liste }, { default: Avis }] = await Promise.all([
      import('@/app/administration/avis/page'),
      import('@/app/administration/avis/[id]/page'),
    ]);
    const prepare: ResumeAvis = {
      id: 'avis-prepare',
      creeLe: soirDu('2026-12-01'),
      statut: 'brouillon',
      cible: 'tous',
      envoyeLe: null,
      nombre: null,
      nonRecus: 0,
      perime: false,
      apercu: 'Texte de test.',
    };
    const envoye: ResumeAvis = {
      ...prepare,
      id: 'avis-envoye',
      creeLe: soirDu('2026-07-01'),
      statut: 'envoye',
      envoyeLe: soirDu('2026-07-03'),
      nombre: 2,
      nonRecus: 1,
    };
    etat.donnees = { avisRecents: [prepare, envoye] };
    const liste = await rendre('fr', () => Liste({ searchParams: Promise.resolve({}) }));
    expect(liste).toContain('Préparé le 1er décembre 2026 à 20 h 30');
    expect(liste).toContain('Préparé le 1er juillet 2026 à 21 h 30');
    expect(liste).toContain('Envoyé le 3 juillet 2026 à 21 h 30 · 2 messages, dont 1 en échec ou annulé');
    expect(liste).toContain('Les heures sont celles de Montréal ; le registre des incidents les note en heure UTC.');

    const texte = Object.fromEntries(RUBRIQUES_AVIS.map((r) => [r, 'Texte de test.'])) as TexteAvis;
    const relu: AvisPourEquipe = {
      id: 'avis-prepare',
      creeLe: soirDu('2026-12-01'),
      statut: 'brouillon',
      cible: 'tous',
      contenu: { fr: texte, en: texte },
      envoyeLe: null,
      envoyerAvant: soirDu('2026-12-08'),
      perime: false,
      nombre: 2,
      pseudos: [],
      bilan: null,
    };
    const page = () => Avis({ params: Promise.resolve({ id: 'avis' }), searchParams: Promise.resolve({}) });
    etat.donnees = { avis: relu };
    const relecture = await rendre('fr', page);
    expect(relecture).toContain('Préparé le 1er décembre 2026 à 20 h 30 (heure de Montréal)');
    expect(relecture).toContain('À envoyer avant le 8 décembre 2026 à 20 h 30 (heure de Montréal)');
    etat.donnees = {
      avis: {
        ...relu,
        statut: 'envoye',
        envoyeLe: soirDu('2026-12-03'),
        envoyerAvant: null,
      } satisfies AvisPourEquipe,
    };
    expect(await rendre('fr', page)).toContain('Envoyé le 3 décembre 2026 à 20 h 30 (heure de Montréal) : 2 message');
  });

  it.each([
    ['fr', 'modifié le 4 mai 2026', 'dernière publication le 6 mai 2026'],
    ['en', 'edited on May 4, 2026', 'last published on May 6, 2026'],
  ] as const)('Espace coach (%s) : modification et publication d’un programme', async (langue, modifie, publie) => {
    const { default: Page } = await import('@/app/mon-espace/coach/athletes/[id]/page');
    const espace: EspaceCoach = {
      affectationId: 'affectation-test',
      athleteId: 'athlete-test',
      athletePseudo: 'test-coureur',
      debut: '2026-01-01',
      programmesPrecedents: 0,
      partages: [],
      programmes: [
        {
          id: 'programme-test',
          titre: 'Programme de test',
          contenu: 'Contenu de test.',
          statut: 'publie',
          modifieLe: soirDu('2026-05-04'),
          publieLe: soirDu('2026-05-06'),
        },
      ],
    };
    etat.donnees = { espaceCoach: espace, poste: { alertes: [] }, plansDuCoach: [], demandeReference: null };
    const html = await rendre(langue, () =>
      Page({ params: Promise.resolve({ id: 'affectation-test' }), searchParams: Promise.resolve({}) }),
    );
    // La version lue du programme part avec le formulaire, en champ caché : c'est un instant complet, pas un jour.
    expect(html).toContain(modifie);
    expect(html).toContain(publie);
    verifierJours(html, langue, ['2026-05-04', '2026-05-06']);
  });

  it.each(['fr', 'en'] as const)('Mon coaching (%s) : proposition et publication', async (langue) => {
    const { default: Page } = await import('@/app/mon-espace/coaching/page');
    const proposition: CoachingAthlete = {
      id: 'affectation-test',
      coachPseudo: 'test-coach',
      statut: 'proposee',
      proposeeLe: soirDu('2026-10-12'),
    };
    const programme: ProgrammeAthlete = {
      id: 'programme-test',
      titre: 'Programme de test',
      contenu: 'Contenu de test.',
      coachPseudo: 'test-coach',
      publieLe: soirDu('2026-10-20'),
    };
    etat.donnees = {
      coaching: { propositions: [proposition], actifs: [] },
      programmes: [programme],
      plans: [],
      allures: [],
    };
    const html = await rendre(langue, () => Page({ searchParams: Promise.resolve({}) }));
    verifierJours(html, langue, ['2026-10-12', '2026-10-20']);
  });

  it.each(['fr', 'en'] as const)('Sécurité (%s) : adresse confirmée, changement demandé', async (langue) => {
    const { default: Page } = await import('@/app/mon-espace/securite/page');
    etat.donnees = {
      profil: {
        langue: 'fr',
        courrielVerifieLe: soirDu('2026-09-01'),
        courrielEnAttente: 'nouvelle@example.test',
        courrielEnAttenteLe: soirDu('2026-09-15'),
      },
      secondFacteur: 'inactif',
    };
    const page = () => Page({ searchParams: Promise.resolve({}) });
    verifierJours(await rendre(langue, page), langue, ['2026-09-01', '2026-09-15']);
  });

  it.each(['fr', 'en'] as const)('Page d’une sortie de Mon espace (%s) : jour du partage', async (langue) => {
    const { default: Page } = await import('@/app/mon-espace/sorties/[id]/page');
    const sortie: SortieJournal = {
      id: 'sortie-test',
      date: '2026-11-08',
      type: 'facile',
      typeLibelle: 'Course facile',
      sport: 'course',
      terrain: null,
      debutLe: null,
      fuseau: null,
      distincte: false,
      titre: 'Sortie de test',
      distanceM: 5000,
      dureeS: 1800,
      deniveleM: null,
      notes: '',
      fcMoyenne: null,
      fcMax: null,
      cadenceMoyenne: null,
      tours: null,
      passages: null,
      ressenti: '',
      rpe: null,
      effortDe: null,
      traceGps: null,
      traceMasquee: false,
      charge: null,
      origine: 'saisie',
      partage: 'membres',
      partageLe: soirDu('2026-11-14'),
      masquee: false,
      allure: '6:00 /km',
      vitesseKmh: 10,
      nbBravos: 0,
      nbCommentaires: 0,
      doublonDe: null,
    };
    etat.donnees = { sortie: { sortie, proprietaire: true }, journal: [sortie] };
    const html = await rendre(langue, () => Page({ params: Promise.resolve({ id: 'sortie-test' }) }));
    // La date de la sortie, choisie par la personne, est un jour sans heure : elle ne bouge pas.
    verifierJours(html, langue, ['2026-11-08', '2026-11-14']);
  });

  it('Pied de page : l’année change à minuit à Montréal, pas à 19 h', async () => {
    const { SiteFooter } = await import('@/components/layout/SiteFooter');
    const pied = (instant: string) => {
      vi.useFakeTimers({ now: new Date(instant), toFake: ['Date'] });
      return rendre('fr', async () => createElement(SiteFooter, { langue: 'fr' }));
    };
    expect(await pied('2027-01-01T01:30:00.000Z')).toContain('© 2026 ');
    expect(await pied('2027-01-01T05:00:00.000Z')).toContain('© 2027 ');
  });

  it.each(['fr', 'en'] as const)('Profil d’un membre (%s) : jour d’inscription', async (langue) => {
    const { default: Page } = await import('@/app/communaute/membres/[pseudo]/page');
    const profil: ProfilPublic = {
      id: 'membre-test',
      pseudo: 'test-membre',
      biographie: '',
      creeLe: soirDu('2026-01-31'),
      estMoi: false,
      sorties: [],
    };
    etat.donnees = { profilPublic: profil };
    const html = await rendre(langue, () => Page({ params: Promise.resolve({ pseudo: 'test-membre' }) }));
    expect(html).toContain(langue === 'fr' ? 'Membre depuis le 31 janvier 2026.' : 'Member since January 31, 2026.');
    verifierJours(html, langue, ['2026-01-31']);
  });

  it.each(['fr', 'en'] as const)(
    'Sortie partagée (%s) : jour d’un commentaire, avec l’instant exact',
    async (langue) => {
      const { default: Page } = await import('@/app/communaute/sorties/[id]/page');
      const sortie: DetailSortie = {
        id: 'sortie-test',
        titre: 'Sortie de test',
        type: 'facile',
        sport: 'course',
        date: '2026-11-08',
        distanceM: 5000,
        dureeS: 1800,
        allure: '6:00 /km',
        auteur: { id: 'membre-test', pseudo: 'test-membre', profilOuvert: false },
        nbBravos: 0,
        nbCommentaires: 1,
        aBravo: false,
        partageLe: soirDu('2026-11-14'),
        notes: '',
        deniveleM: null,
        masquee: false,
        estAuteur: false,
        peutBravo: true,
        peutCommenter: true,
        commentaires: [
          {
            id: 'commentaire-test',
            texte: 'Commentaire de test.',
            creeLe: soirDu('2026-11-20'),
            auteur: { id: 'membre-test', pseudo: 'test-membre', profilOuvert: false },
            masque: false,
            suspendu: false,
            estMoi: false,
            peutSupprimer: false,
          },
        ],
      };
      etat.donnees = { sortiePartagee: sortie };
      const html = await rendre(langue, () => Page({ params: Promise.resolve({ id: 'sortie-test' }) }));
      const jour = langue === 'fr' ? '20 novembre 2026' : 'November 20, 2026';
      expect(html).toContain(`<time dateTime="2026-11-21T01:30:00.000Z">${jour}</time>`);
      verifierJours(html, langue, ['2026-11-08', '2026-11-20']);
    },
  );
});
