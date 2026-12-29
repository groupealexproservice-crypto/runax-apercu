import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import { REGLAGES_PAR_DEFAUT } from '@/lib/domain/avis';
import type { RoleOrganisation } from '@/lib/domain/organisations';
import type { Locale } from '@/lib/i18n/locales';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';
import type { MesOrganisations, OrganisationPourEquipe, PageOrganisation } from '@/lib/serveur/organisations';
import type { UsagerConnecte } from '@/lib/serveur/vue';
import { liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Écrans des organisations, rendus par le serveur : 404 tant que l'espace est fermé ; ouvert, chacun lit sa part, dans
 * chaque langue, et un geste que le rôle ne permet pas n'a pas de bouton. Session, données et actions sont simulées : règles
 * du serveur dans tests/partages/organisations-serveur.ts, gestes dans tests/unit/actions-organisations.test.ts, parcours
 * complets dans tests/e2e/organisations-ouvertes.spec.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  compte: null as UsagerConnecte | null,
  miennes: { membre: [], invitations: [], fermees: [] } as MesOrganisations,
  page: null as PageOrganisation | null,
  equipe: [] as OrganisationPourEquipe[],
  reponses: {} as Record<string, EtatForm>,
  lectures: [] as string[],
}));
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
  usagerCourant: async () => etat.compte,
  vueDe: ({ id, estAdmin }: UsagerConnecte) => ({ usagerId: id, estAdmin }),
  exigerUsager: async (suite: string) => {
    if (etat.compte) return etat.compte;
    throw new Error(`connexion, puis ${suite}`);
  },
}));
vi.mock('@/lib/serveur/avis', () => ({
  avisDe: async () => [],
  reglagesDe: async () => REGLAGES_PAR_DEFAUT,
}));
vi.mock('@/lib/actions/avis', () => actions('actionMarquerAvisLus', 'actionReglagesAvis'));
vi.mock('@/lib/serveur/organisations', async (importOriginal) => {
  const lire =
    (nom: string, donnee: () => unknown) =>
    async (...parametres: unknown[]) => {
      etat.lectures.push([nom, ...parametres.filter((p) => typeof p === 'string')].join(' '));
      return donnee();
    };
  return {
    organisationsOuvertes: (await importOriginal<typeof import('@/lib/serveur/organisations')>()).organisationsOuvertes,
    mesOrganisations: lire('mesOrganisations', () => etat.miennes),
    pageOrganisation: lire('pageOrganisation', () => etat.page),
    organisationsPourEquipe: lire('organisationsPourEquipe', () => etat.equipe),
  };
});
vi.mock('@/lib/actions/organisations', () =>
  actions(
    'actionAccepterOrganisation',
    'actionRefuserOrganisation',
    'actionQuitterOrganisation',
    'actionInviterOrganisation',
    'actionRetirerInvitationOrganisation',
    'actionChangerRoleOrganisation',
    'actionRetirerDeOrganisation',
    'actionRenommerOrganisation',
  ),
);
vi.mock('@/lib/actions/organisations-equipe', () =>
  actions('actionCreerOrganisation', 'actionDesignerAdministration', 'actionFermerOrganisation'),
);

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const espace = await import('@/app/organisations/page');
const fiche = await import('@/app/organisations/[id]/page');
const equipe = await import('@/app/administration/organisations/page');
const administration = await import('@/app/administration/page');
const notifications = await import('@/app/mon-espace/notifications/page');

const ID = '0b6f4c1e-1f5a-4a51-9d0f-3f0c2f6d7e8a';
const LE = '2026-12-20T15:00:00.000Z';
const FIN = '2027-01-03T15:30:00.000Z';

async function rendre(page: () => Promise<ReactNode>): Promise<string> {
  const contenu = await page();
  return renderToStaticMarkup(
    createElement(FournisseurLangue, { langue: etat.langue, langues: ['fr', 'en'] }, contenu),
  ).replace(/[\u00a0\u202f]/g, ' ');
}
const avec = (avis?: string) => Promise.resolve(avis ? { avis } : {});
const rendreEspace = (avis?: string) => rendre(() => espace.default({ searchParams: avec(avis) }));
const rendreFiche = (avis?: string) =>
  rendre(() => fiche.default({ params: Promise.resolve({ id: ID }), searchParams: avec(avis) }));
const rendreEquipe = () => rendre(() => equipe.default());

/** Textes des boutons, avec leur nom complet s'ils en ont un. */
const boutons = (html: string) =>
  [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(
    ([, attributs = '', contenu = '']) =>
      /aria-label="([^"]*)"/.exec(attributs)?.[1] ?? contenu.replace(/<[^>]*>/g, ''),
  );
const titres = (html: string) => [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map(([, titre]) => titre);
const dit = (html: string) => textes(html).join(' ');
const compte = (id: string, plus: Partial<UsagerConnecte> = {}): UsagerConnecte => ({
  id,
  pseudo: `test-${id}`,
  pseudoNormalise: `test-${id}`,
  courriel: `${id}@example.test`,
  estAdmin: false,
  politiqueAJour: true,
  adresseConfirmee: true,
  ...plus,
});
/** Page d'une organisation telle que le service la donne à ce rôle : voir tests/partages/organisations-serveur.ts. */
function page(role: RoleOrganisation, plus: Partial<PageOrganisation> = {}): PageOrganisation {
  const gestion = role !== 'membre';
  return {
    id: ID,
    nom: 'Organisation fictive',
    role,
    rejointLe: LE,
    administration: ['test-alix'],
    membres: gestion
      ? [
          { usagerId: 'alix', pseudo: 'test-alix', role: 'administration', rejointLe: LE },
          { usagerId: 'gina', pseudo: 'test-gina', role: 'gestion', rejointLe: LE },
          { usagerId: 'maud', pseudo: 'test-maud', role: 'membre', rejointLe: LE },
        ]
      : null,
    invitations: gestion
      ? [
          { usagerId: 'nora', pseudo: 'test-nora', role: 'gestion', expireLe: FIN },
          { usagerId: 'omar', pseudo: 'test-omar', role: 'membre', expireLe: FIN },
        ]
      : null,
    journal:
      role === 'administration'
        ? [
            { geste: 'depart', acteur: null, cible: null, role: 'membre', creeLe: LE },
            { geste: 'invitation', acteur: 'test-alix', cible: 'test-maud', role: 'membre', creeLe: LE },
          ]
        : null,
    ...plus,
  };
}

beforeEach(() => {
  Object.assign(etat, {
    langue: 'fr',
    compte: compte('maud'),
    miennes: { membre: [], invitations: [], fermees: [] },
    page: null,
    equipe: [],
    reponses: {},
    lectures: [],
  });
  vi.stubEnv('RUNAX_ORGANISATIONS', 'true');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('espace fermé', () => {
  it.each([undefined, '', 'false', '1', 'TRUE'])(
    'avec « %s », les pages neuves n’existent pour personne',
    async (valeur) => {
      vi.stubEnv('RUNAX_ORGANISATIONS', valeur);
      etat.page = page('administration');
      for (const qui of [null, compte('maud'), compte('equipe', { estAdmin: true })]) {
        etat.compte = qui;
        await expect(rendreFiche()).rejects.toThrow('page introuvable');
        // Comme chaque page de l'équipe : un visiteur se connecte d'abord, et rien n'est lu avant.
        await expect(rendreEquipe()).rejects.toThrow(
          qui ? 'page introuvable' : 'redirection vers /compte/connexion?suite=/administration/organisations',
        );
      }
      expect(etat.lectures).toEqual([]);
    },
  );

  it('l’administration n’y mène pas ; ouvert, elle y mène', async () => {
    etat.compte = compte('equipe', { estAdmin: true });
    expect(liens(await rendre(() => administration.default()))).toContain('/administration/organisations');
    vi.stubEnv('RUNAX_ORGANISATIONS', 'false');
    expect(await rendre(() => administration.default())).not.toContain('/administration/organisations');
  });

  it('la page publique ne lit ni ne montre rien d’une personne connectée', async () => {
    vi.stubEnv('RUNAX_ORGANISATIONS', 'false');
    etat.miennes = { membre: [], invitations: [], fermees: [{ id: ID, nom: 'Organisation fictive' }] };
    const html = await rendreEspace('parti');
    expect(html).toContain('Cet espace n’est pas ouvert.');
    expect(html).not.toMatch(/<(form|button|input)\b/);
    expect(html).not.toContain('Organisation fictive');
    expect(etat.lectures).toEqual([]);
  });
});

describe('/organisations, espace ouvert', () => {
  it.each(['fr', 'en'] as const)('en %s, un visiteur lit ce qui s’y fait et peut se connecter', async (langue) => {
    etat.langue = langue;
    etat.compte = null;
    const html = await rendreEspace('parti');
    const t = textesOrganisations[langue];
    expect(dit(html)).toContain(t.accueil.kicker);
    expect(dit(html)).not.toMatch(/n’est pas ouvert|is not open/);
    expect(html).not.toMatch(/<(form|button|input)\b/);
    expect(html).not.toContain(t.reponses.parti);
    const prefixe = langue === 'en' ? '/en' : '';
    expect(liens(html)).toContain(`${prefixe}/compte/connexion?suite=%2Forganisations`);
    expect(etat.lectures).toEqual([]);
    if (langue === 'en') verifierAnglais(html);
  });

  it.each(['fr', 'en'] as const)(
    'en %s, une invitation dit le rôle, l’échéance et ce que l’organisation verra, avant le bouton',
    async (langue) => {
      etat.langue = langue;
      etat.miennes.invitations = [{ organisationId: ID, nom: 'Organisation fictive', role: 'membre', expireLe: FIN }];
      const html = await rendreEspace();
      const { voit, accueil, roles } = textesOrganisations[langue];
      const carte = /<article [\s\S]*?<\/article>/.exec(html)?.[0] ?? '';
      const lu = dit(carte);
      const accepter = carte.indexOf('btn--primary');
      for (const phrase of [voit.connait, voit.jamais, voit.partage, voit.journal]) {
        const lisible = phrase.replace(/[\u00a0\u202f]/g, ' ');
        expect(carte.indexOf(lisible), lisible).toBeGreaterThan(-1);
        expect(carte.indexOf(lisible)).toBeLessThan(accepter);
      }
      expect(lu).toContain(roles.membre.permet);
      expect(lu).toMatch(langue === 'fr' ? /jusqu’au 3 janvier 2027/ : /until January 3, 2027/);
      expect(boutons(carte)).toEqual([accueil.invitations.accepter, accueil.invitations.refuser]);
      // Le bouton « Accepter » se lit avec le nom de l'organisation et ce qu'elle verra.
      const decrit = /btn--primary[^>]*aria-describedby="([^"]*)"/.exec(carte)?.[1]?.split(' ') ?? [];
      expect(decrit).toHaveLength(2);
      for (const id of decrit) expect(carte).toContain(`id="${id}"`);
      expect(etat.lectures).toEqual(['mesOrganisations maud']);
      if (langue === 'en') verifierAnglais(html.replaceAll('Organisation fictive', ''));
    },
  );

  it('sans adresse confirmée, dit quoi faire au lieu d’un bouton qui échoue ; refuser reste possible', async () => {
    etat.compte = compte('nora', { adresseConfirmee: false });
    etat.miennes.invitations = [{ organisationId: ID, nom: 'Organisation fictive', role: 'membre', expireLe: FIN }];
    const html = await rendreEspace();
    expect(boutons(html)).toEqual(['Refuser']);
    expect(html).toContain('role="note"');
    expect(liens(html)).toContain('/mon-espace/securite');
  });

  it('mène à une organisation ouverte ; suspendue ou fermée, elle se quitte sans se lire', async () => {
    const [ouverte, suspendue, fermee] = ['a', 'b', 'c'].map((fin) => `${ID.slice(0, -1)}${fin}`) as [
      string,
      string,
      string,
    ];
    etat.miennes = {
      membre: [
        { id: ouverte, nom: 'Première', role: 'gestion', rejointLe: LE, suspendu: false },
        { id: suspendue, nom: 'Deuxième', role: 'membre', rejointLe: LE, suspendu: true },
      ],
      invitations: [],
      fermees: [{ id: fermee, nom: 'Troisième' }],
    };
    const html = await rendreEspace();
    expect(liens(html).filter((href) => href.startsWith('/organisations/'))).toEqual([`/organisations/${ouverte}`]);
    expect(dit(html)).toContain('Gestion, depuis le 20 décembre 2026');
    expect(boutons(html)).toEqual(['Quitter l’organisation', 'Quitter l’organisation']);
    const envoyees = [...html.matchAll(/name="organisationId" value="([^"]*)"/g)].map(([, id]) => id);
    expect(envoyees).toEqual([suspendue, fermee]);
    expect(dit(html)).toContain('Quitter l’organisation (Deuxième)');
    expect(dit(html)).toContain('Votre accès est suspendu.');
  });

  it('après un départ, le dit', async () => {
    expect(await rendreEspace('parti')).toContain('Vous avez quitté l’organisation.');
    for (const avis of ['bienvenue', 'inconnu']) expect(await rendreEspace(avis)).not.toContain('form-status');
  });
});

describe('/mon-espace/notifications', () => {
  it('annonce une invitation en attente, et n’en dit rien sinon', async () => {
    const invitation = { organisationId: ID, nom: 'Organisation fictive', role: 'membre' as const, expireLe: FIN };
    const annonce = async () => {
      const html = await rendre(() => notifications.default());
      return { html, vers: liens(html).filter((href) => href.endsWith('/organisations')) };
    };
    expect((await annonce()).vers).toEqual([]);
    etat.miennes.invitations = [invitation];
    const une = await annonce();
    expect(dit(une.html)).toContain('Une organisation vous invite. Voir l’invitation');
    expect(une.vers).toEqual(['/organisations']);
    // Le nom de l'organisation se lit sur la page des invitations seulement.
    expect(une.html).not.toContain('Organisation fictive');
    etat.langue = 'en';
    etat.miennes.invitations = [invitation, { ...invitation, organisationId: 'autre' }];
    const deux = await annonce();
    expect(dit(deux.html)).toContain('2 organisations invite you. See the invitations');
    expect(deux.vers).toEqual(['/en/organisations']);
  });
});

describe('/organisations/[id]', () => {
  it('sans compte, passe par la connexion ; inconnue ou d’autrui, elle n’existe pas', async () => {
    await expect(rendreFiche()).rejects.toThrow('page introuvable');
    expect(etat.lectures).toEqual([`pageOrganisation maud ${ID}`]);
    etat.compte = null;
    await expect(rendreFiche()).rejects.toThrow(`connexion, puis /organisations/${ID}`);
    expect(etat.lectures).toHaveLength(1);
  });

  it('un membre lit qui l’administre et ce qu’elle sait de lui, et peut partir : rien d’autre', async () => {
    etat.page = page('membre');
    const html = await rendreFiche('bienvenue');
    expect(titres(html)).toEqual(['Qui l’administre', 'Ce qu’une organisation voit de vous', 'Partir']);
    expect(dit(html)).toContain('Vous faites maintenant partie de cette organisation.');
    expect(dit(html)).toContain('Votre rôle : Membre, depuis le 20 décembre 2026.');
    expect(boutons(html)).toEqual(['Quitter l’organisation']);
    expect(html).not.toMatch(/test-(gina|maud|nora|omar)/);
  });

  it('la gestion invite et retire des membres, sans toucher aux autres rôles', async () => {
    etat.compte = compte('gina');
    etat.page = page('gestion');
    const html = await rendreFiche();
    expect(titres(html)).toEqual([
      'Qui l’administre',
      'Membres',
      'Inviter une personne',
      'Invitations en attente',
      'Ce qu’une organisation voit de vous',
      'Partir',
    ]);
    // Un seul rôle à proposer, un seul membre à gérer, une seule invitation à retirer.
    expect([...html.matchAll(/<option [^>]*>([^<]*)/g)].map(([, nom]) => nom)).toEqual(['Membre']);
    expect(boutons(html)).toEqual([
      'Retirer de l’organisation',
      'Inviter',
      'Retirer l’invitation (test-omar)',
      'Quitter l’organisation',
    ]);
    const vises = [...html.matchAll(/name="usagerId" value="([^"]*)"/g)].map(([, id]) => id);
    expect(vises).toEqual(['maud', 'omar']);
  });

  it('l’administration donne les rôles, renomme et lit le journal ; seule, elle confie son rôle avant de partir', async () => {
    etat.compte = compte('alix');
    etat.page = page('administration');
    const html = await rendreFiche();
    expect(titres(html)).toEqual([
      'Qui l’administre',
      'Membres',
      'Inviter une personne',
      'Invitations en attente',
      'Nom de l’organisation',
      'Journal des gestes',
      'Ce qu’une organisation voit de vous',
      'Partir',
    ]);
    expect(boutons(html)).toEqual([
      ...['Enregistrer le rôle', 'Retirer de l’organisation'],
      ...['Enregistrer le rôle', 'Retirer de l’organisation'],
      'Inviter',
      'Retirer l’invitation (test-nora)',
      'Retirer l’invitation (test-omar)',
      'Enregistrer le nom',
    ]);
    expect(dit(html)).toContain('Personne d’autre n’administre cette organisation.');
    expect(dit(html)).toContain('Départ : compte supprimé.');
    expect(dit(html)).toContain('Invitation : test-maud, par test-alix. Rôle : Membre.');
    // Sa propre ligne n'a pas de geste : partir est plus bas.
    expect([...html.matchAll(/<summary>/g)]).toHaveLength(2);
    expect(dit(html)).toContain('3 personnes');
  });

  it('à deux pour administrer, ou seule dans l’organisation, la personne peut partir', async () => {
    etat.compte = compte('alix');
    const [alix, gina] = page('administration').membres ?? [];
    if (!alix || !gina) throw new Error('Deux membres attendus.');
    etat.page = page('administration', { membres: [alix, { ...gina, role: 'administration' }] });
    expect(boutons(await rendreFiche())).toContain('Quitter l’organisation');
    etat.page = page('administration', { membres: [alix], invitations: [], journal: [] });
    const html = await rendreFiche();
    expect(boutons(html)).toContain('Quitter l’organisation');
    expect(dit(html)).toContain('elle restera vide');
    expect(dit(html)).toContain('1 personne');
    expect(dit(html)).toContain('Aucune invitation en attente.');
    expect(dit(html)).toContain('Aucun geste pour l’instant.');
  });

  it('en anglais, chaque rôle lit la même chose', async () => {
    etat.langue = 'en';
    for (const role of ['membre', 'gestion', 'administration'] as const) {
      etat.compte = compte({ membre: 'maud', gestion: 'gina', administration: 'alix' }[role]);
      etat.page = page(role);
      const html = await rendreFiche('bienvenue');
      verifierAnglais(html.replaceAll('Organisation fictive', ''));
      expect(dit(html)).toContain('You are now part of this organisation.');
      expect(liens(html)).toContain('/en/organisations');
    }
  });

  it('un refus se lit sous son champ, avec ce qui était écrit', async () => {
    etat.compte = compte('alix');
    etat.page = page('administration');
    etat.reponses.actionInviterOrganisation = {
      message: 'Corrigez.',
      erreurs: { pseudo: 'Aucun compte.' },
      valeurs: { pseudo: 'test-inconnu', role: 'gestion' },
    };
    const html = await rendreFiche();
    const champ = /<input [^>]*name="pseudo"[^>]*>/.exec(html)?.[0] ?? '';
    expect(champ).toContain('value="test-inconnu"');
    expect(champ).toContain('aria-invalid="true"');
    const [erreur] = /aria-describedby="([^"]*)"/.exec(champ)?.slice(1) ?? [];
    expect(html).toContain(`<p id="${erreur}" class="field__error">Aucun compte.</p>`);
  });
});

describe('/administration/organisations', () => {
  it('sans compte, la connexion ; hors de l’équipe, la page n’existe pas', async () => {
    await expect(rendreEquipe()).rejects.toThrow('page introuvable');
    etat.compte = null;
    await expect(rendreEquipe()).rejects.toThrow('/compte/connexion?suite=/administration/organisations');
    expect(etat.lectures).toEqual([]);
  });

  it('l’équipe lit des nombres, désigne quelqu’un si personne n’administre, ferme et rouvre', async () => {
    etat.compte = compte('equipe', { estAdmin: true });
    const commun = { creeLe: LE, fermeeLe: null };
    etat.equipe = [
      { ...commun, id: 'o1', nom: 'Sans administration', membres: { administration: 0, gestion: 0, membre: 0 } },
      { ...commun, id: 'o2', nom: 'En marche', membres: { administration: 1, gestion: 2, membre: 40 } },
      {
        ...commun,
        id: 'o3',
        nom: 'Close',
        fermeeLe: LE,
        membres: { administration: 0, gestion: 0, membre: 3 },
      },
    ];
    const html = await rendreEquipe();
    const [sans = '', marche = '', close = ''] = html.split('<article ').slice(1);
    expect(boutons(sans)).toEqual(['Inviter à l’administrer', 'Fermer l’organisation']);
    expect(boutons(marche)).toEqual(['Fermer l’organisation']);
    expect(dit(marche)).toMatch(/Administration 1 Gestion 2 Membre 40/);
    expect(boutons(close.split('</article>')[0] ?? '')).toEqual(['Rouvrir l’organisation']);
    expect(close).toContain('name="geste" value="rouvrir"');
    expect(marche).toContain('name="geste" value="fermer"');
    expect(boutons(html).at(-1)).toBe('Créer l’organisation');
    expect(html).not.toMatch(/test-|@example/);
  });

  it('sans organisation, le dit', async () => {
    etat.compte = compte('equipe', { estAdmin: true });
    expect(await rendreEquipe()).toContain('Aucune organisation pour l’instant.');
  });
});
