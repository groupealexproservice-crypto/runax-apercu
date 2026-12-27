import { describe, expect, it, vi } from 'vitest';
import { fixtureCatalogue, lireCatalogueFixture, type Autorite } from '../fixtures/enterprise-mvp01-roles';
const REFUS = { ok: false, erreur: 'lecture-refusee' };
function scenario() {
  const f = fixtureCatalogue();
  return { ...f, lire: vi.fn(() => f.ressource), relire: vi.fn(() => structuredClone(f.autorite)) };
}
describe('catalogue organisation test-only', () => {
  it('lecteur A : DTO minimal, recherche bornée, B distinct', () => {
    const a = scenario(),
      b = fixtureCatalogue('b');
    const r = lireCatalogueFixture(a.demande, a.autorite, a.lire, a.relire);
    expect(a.lire).toHaveBeenCalledExactlyOnceWith(a.demande.organisation, a.demande.ressource);
    expect(r).toEqual({
      ok: true,
      donnees: { version: 1, type: 'evenement', code: 'calendrier-fictif', jour: '2027-01-01', statut: 'publie' },
    });
    expect(JSON.stringify(r)).not.toMatch(/fixture-(orga|acteur|ressource)-/);
    expect(
      lireCatalogueFixture(
        b.demande,
        b.autorite,
        () => b.ressource,
        () => b.autorite,
      ).ok,
    ).toBe(true);
    expect(lireCatalogueFixture(a.demande, a.autorite, () => b.ressource, a.relire)).toEqual(REFUS);
    expect(lireCatalogueFixture(b.demande, a.autorite, a.lire, a.relire)).toEqual(REFUS);
  });
  it('publication fictive et distinction brouillon par rôle explicite', () => {
    const a = scenario(),
      publication = { ...a.ressource, type: 'publication', code: 'annonce-fictive', statut: 'brouillon' };
    expect(lireCatalogueFixture(a.demande, a.autorite, () => publication, a.relire)).toEqual(REFUS);
    a.autorite.role = 'gestionnaire';
    expect(lireCatalogueFixture(a.demande, a.autorite, () => publication, a.relire)).toEqual({
      ok: true,
      donnees: { version: 1, type: 'publication', code: 'annonce-fictive', jour: '2027-01-01', statut: 'brouillon' },
    });
  });
  it.each([
    { version: 2 },
    { operation: 'catalogue:write' },
    { operation: '*' },
    { role: 'gestionnaire' },
    { acteur: 'fixture-acteur-b' },
    { organisation: 'fixture-orga-b' },
    { generation: 2 },
    { generation: 0 },
    { ressource: 'raw-id' },
    { ressource: null },
    { sujet: 'fixture-sujet-a' },
    { token: 'fake' },
  ])('demande hors périmètre : %j', (extra) => {
    const a = scenario();
    expect(lireCatalogueFixture({ ...a.demande, ...extra }, a.autorite, a.lire, a.relire)).toEqual(REFUS);
    expect(a.lire).not.toHaveBeenCalled();
  });
  it('identifiant fictif forgeable mais ne permet pas lecture autre ressource', () => {
    const a = scenario();
    expect(
      lireCatalogueFixture({ ...a.demande, ressource: 'fixture-ressource-b' }, a.autorite, a.lire, a.relire),
    ).toEqual(REFUS);
    expect(a.lire).toHaveBeenCalledExactlyOnceWith(a.demande.organisation, 'fixture-ressource-b');
  });
  const fautes: [string, (a: Autorite) => void][] = [
    ['role club admin', (a) => Object.assign(a, { role: 'admin' })],
    ['coach', (a) => Object.assign(a, { role: 'coach' })],
    [
      'inactif',
      (a) => {
        a.actif = false;
      },
    ],
    [
      'version ancienne',
      (a) => {
        a.version = 0;
      },
    ],
    [
      'retrait',
      (a) => {
        a.retireLe = a.maintenant;
      },
    ],
    [
      'génération',
      (a) => {
        a.generation = 2;
      },
    ],
    [
      'autre orga',
      (a) => {
        a.organisation = 'fixture-orga-b';
      },
    ],
    [
      'autre acteur',
      (a) => {
        a.acteur = 'fixture-acteur-b';
      },
    ],
    [
      'expiration exacte',
      (a) => {
        a.maintenant = a.expireLe;
      },
    ],
    [
      'avant commencement',
      (a) => {
        a.maintenant = '2026-12-27T08:59:59.999Z';
      },
    ],
    [
      'date invalide',
      (a) => {
        a.maintenant = '2026-02-30T00:00:00.000Z';
      },
    ],
  ];
  it.each(fautes)('autorité %s refuse avant lecture', (_nom, modifier) => {
    const a = scenario();
    modifier(a.autorite);
    expect(lireCatalogueFixture(a.demande, a.autorite, a.lire, a.relire)).toEqual(REFUS);
    expect(a.lire).not.toHaveBeenCalled();
  });
  it.each([
    ...fautes,
    [
      'rétrogradation',
      (a: Autorite) => {
        a.role = 'gestionnaire';
      },
    ],
    [
      'horloge rétrograde',
      (a: Autorite) => {
        a.maintenant = '2026-12-27T09:59:59.999Z';
      },
    ],
    [
      'échéance déplacée',
      (a: Autorite) => {
        a.expireLe = '2026-12-27T12:00:00.000Z';
      },
    ],
  ] as [string, (a: Autorite) => void][])('après collecte %s, aucun DTO', (_nom, modifier) => {
    const a = scenario(),
      apres = structuredClone(a.autorite);
    modifier(apres);
    expect(lireCatalogueFixture(a.demande, a.autorite, a.lire, () => apres)).toEqual(REFUS);
    expect(a.lire).toHaveBeenCalledTimes(1);
  });
  it.each([
    { organisation: 'fixture-orga-b' },
    { id: 'fixture-ressource-b' },
    { version: 0 },
    { jour: '2027-02-30' },
    { statut: 'archive' },
    { type: 'athlete' },
    { code: 'profil' },
    { type: 'publication' },
    { courriel: 'fake' },
    { titre: 'free text' },
    { fc: 60 },
    { distance: 5 },
    { strava: [] },
    { participants: [] },
    { gps: [] },
    { idInterne: 'x' },
  ])('projection interdit champ/donnée : %j', (extra) => {
    const a = scenario();
    expect(lireCatalogueFixture(a.demande, a.autorite, () => ({ ...a.ressource, ...extra }), a.relire)).toEqual(REFUS);
  });
  it('absence ou erreur du dépôt / autorité, refus générique', () => {
    const a = scenario();
    const erreur = () => {
      throw new Error('fixture-confidentiel');
    };
    expect(lireCatalogueFixture(a.demande, a.autorite, () => null, a.relire)).toEqual(REFUS);
    expect(lireCatalogueFixture(a.demande, a.autorite, erreur, a.relire)).toEqual(REFUS);
    expect(lireCatalogueFixture(a.demande, a.autorite, a.lire, erreur)).toEqual(REFUS);
  });
});
