import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  administre,
  administreSeul,
  agitSur,
  estRoleOrganisation,
  finInvitation,
  gere,
  invitationOuverte,
  NOM_ORGANISATION_MAX,
  NOM_ORGANISATION_MIN,
  ROLES_ORGANISATION,
  validerNomOrganisation,
} from '@/lib/domain/organisations';
import type { Locale } from '@/lib/i18n/locales';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';
import { estHorsIndex } from '@/lib/seo';
import { liens, textes, verifierAnglais } from '../partages/pages-rendues';

/** Organisations : règles sans stockage, cloison avec le reste du site, et page qui dit que l'espace n'est pas ouvert. */
const etat = vi.hoisted(() => ({ langue: 'fr' as Locale }));
vi.mock('server-only', () => ({}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));

const RACINE = process.cwd();
const lire = (fichier: string) => readFileSync(path.join(RACINE, fichier), 'utf8');

describe('règles', () => {
  it('l’administration agit sur tous, la gestion sur les membres, un membre sur personne', () => {
    const portee = ROLES_ORGANISATION.map((role) => ROLES_ORGANISATION.filter((vise) => agitSur(role, vise)));
    expect(portee).toEqual([['administration', 'gestion', 'membre'], ['membre'], []]);
    expect(ROLES_ORGANISATION.map(administre)).toEqual([true, false, false]);
    expect(ROLES_ORGANISATION.map(gere)).toEqual([true, true, false]);
    for (const role of ['', 'admin', 'Membre', 'toString']) expect(estRoleOrganisation(role)).toBe(false);
  });

  it('reconnaît le seul compte qui administre', () => {
    const alix = { usagerId: 'alix', role: 'administration' } as const;
    const maud = { usagerId: 'maud', role: 'membre' } as const;
    expect(administreSeul([alix, maud], 'alix')).toBe(true);
    expect(administreSeul([alix, maud], 'maud')).toBe(false);
    expect(administreSeul([alix, { ...maud, role: 'administration' }], 'alix')).toBe(false);
    expect(administreSeul([], 'alix')).toBe(false);
  });

  it('une invitation vaut quatorze jours, borne non comprise, et un nom se compte en caractères', () => {
    const envoi = new Date('2026-03-01T12:00:00.000Z');
    const invitation = { expireLe: finInvitation(envoi) };
    expect(invitation.expireLe).toBe('2026-03-15T12:00:00.000Z');
    expect(invitationOuverte(invitation, new Date('2026-03-15T11:59:59.999Z'))).toBe(true);
    expect(invitationOuverte(invitation, new Date('2026-03-15T12:00:00.000Z'))).toBe(false);
    expect(validerNomOrganisation('  École du Nord ')).toEqual({ ok: true, valeur: 'École du Nord' });
    expect(validerNomOrganisation('🏃'.repeat(NOM_ORGANISATION_MAX)).ok).toBe(true);
    for (const nom of ['', '   ', 'x', 'x'.repeat(NOM_ORGANISATION_MAX + 1)]) {
      expect(validerNomOrganisation(nom).ok).toBe(false);
    }
    for (const langue of ['fr', 'en'] as const) {
      const { nom } = textesOrganisations[langue].refus;
      expect(nom.match(/\d+/g)).toEqual([String(NOM_ORGANISATION_MIN), String(NOM_ORGANISATION_MAX)]);
    }
  });
});

describe('cloison avec le reste du site', () => {
  /** Les écrans de l'espace, et les deux pages qui n'y mènent que s'il est ouvert. */
  const ECRANS = [
    'app/administration/organisations/page.tsx',
    'app/administration/page.tsx',
    'app/mon-espace/notifications/page.tsx',
    'app/organisations/[id]/page.tsx',
    'app/organisations/page.tsx',
    'lib/actions/aides-organisations.ts',
    'lib/actions/organisations-equipe.ts',
    'lib/actions/organisations.ts',
  ];
  const fichiers = ['app', 'components', 'lib', 'scripts'].flatMap((dossier) =>
    readdirSync(path.join(RACINE, dossier), { recursive: true, encoding: 'utf8' })
      .filter((nom) => /\.(ts|tsx|mjs)$/.test(nom))
      .map((nom) => path.posix.join(dossier, nom)),
  );

  it('personne d’autre ne lit ces tables : export, purge, reprise, descriptions, et leurs propres écrans', () => {
    const tables = /\borganisation(?:Membres|Invitations|Gestes|_[a-z]+)\b|\.organisations\b|serveur\/organisations/;
    const citent = fichiers.filter((fichier) => {
      const source = lire(fichier);
      return tables.test(source) || (fichier.startsWith('lib/serveur/') && /'\.\.?\/organisations'/.test(source));
    });
    expect(citent.toSorted()).toEqual([
      ...ECRANS,
      'lib/serveur/comptes.ts',
      'lib/serveur/depots/decrites.ts',
      'lib/serveur/modele-decrit.ts',
      'lib/serveur/modele.ts',
      'lib/serveur/organisations.ts',
      'lib/serveur/sauvegarde/fermeture.ts',
      'lib/serveur/taches.ts',
      'scripts/donnees-fictives.ts',
    ]);
    // Ces deux pages ne demandent qu'une chose : l'espace est-il ouvert ; la personne y est-elle invitée ?
    expect(lire('app/administration/page.tsx')).toContain(
      "import { organisationsOuvertes } from '@/lib/serveur/organisations';",
    );
    expect(lire('app/mon-espace/notifications/page.tsx')).toContain(
      "import { mesOrganisations } from '@/lib/serveur/organisations';",
    );
  });

  it('leurs écrans n’appellent ni journal, ni santé, ni messages, ni suivi', () => {
    const siens = fichiers.filter((fichier) =>
      /^(?:app\/(?:administration\/)?organisations|components\/organisations)\/|^lib\/actions\/.*organisations/.test(
        fichier,
      ),
    );
    expect(siens.length).toBeGreaterThanOrEqual(10);
    const appeles = siens.flatMap((fichier) =>
      [...lire(fichier).matchAll(/from '@\/lib\/serveur\/([^']+)'/g)].map(([, nom]) => nom),
    );
    expect([...new Set(appeles)].toSorted()).toEqual(['limitation', 'organisations', 'vue']);
  });

  it('le service ne lit que ses tables et les comptes, et n’appelle ni journal, ni santé, ni messages, ni suivi', () => {
    const service = lire('lib/serveur/organisations.ts');
    const depots = new Set([...service.matchAll(/\bd\.([a-zA-Z]+)\b/g)].map(([, nom]) => nom));
    expect([...depots].toSorted()).toEqual([
      'organisationGestes',
      'organisationInvitations',
      'organisationMembres',
      'organisations',
      'usagers',
    ]);
    const voisins = [...service.matchAll(/from '(\.[^']+)'/g)].map(([, nom]) => nom);
    expect(voisins.toSorted()).toEqual([
      './acces-equipe',
      './audit',
      './depots',
      './erreurs',
      './modele-decrit',
      './securite-compte',
      './social',
    ]);
  });
});

describe('page', () => {
  const rendre = async (langue: Locale) => {
    etat.langue = langue;
    const { default: Page, generateMetadata } = await import('@/app/organisations/page');
    const { FournisseurLangue } = await import('@/components/i18n/Langue');
    const html = renderToStaticMarkup(
      createElement(
        FournisseurLangue,
        { langue, langues: ['fr', 'en'] },
        await Page({ searchParams: Promise.resolve({ avis: 'parti' }) }),
      ),
    );
    return {
      html,
      dit: textes(html)
        .join(' ')
        .replace(/[\u00a0\u202f]/g, ' '),
      entete: await generateMetadata(),
    };
  };

  it.each(['fr', 'en'] as const)(
    'en %s, dit d’abord que l’espace n’est pas ouvert, et ne recueille rien',
    async (langue) => {
      const { html, dit, entete } = await rendre(langue);
      expect(dit).toContain(langue === 'fr' ? 'Cet espace n’est pas ouvert.' : 'This space is not open.');
      expect(html).not.toMatch(/<(form|button|input|select|textarea)\b|class="[^"]*\bbtn\b/);
      expect(entete.robots).toEqual({ index: false, follow: true });
      const prefixe = langue === 'fr' ? '' : '/en';
      expect(liens(html).filter((href) => href !== `${prefixe}/` && href !== '/en')).toEqual(
        ['/clubs', '/challenges', '/partenaires'].map((href) => prefixe + href),
      );
      if (langue === 'en') verifierAnglais(html);
    },
  );

  it('reste hors indexation, et aucun menu ni aucune page n’y mène', () => {
    expect(estHorsIndex('/organisations')).toBe(true);
    for (const fichier of ['lib/navigation.ts', 'lib/navigation-membre.ts', 'lib/ecosysteme/espaces.ts']) {
      expect(lire(fichier)).not.toContain('/organisations');
    }
  });
});
