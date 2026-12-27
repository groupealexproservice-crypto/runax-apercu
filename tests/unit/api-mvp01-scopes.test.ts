import { describe, expect, it, vi } from 'vitest';
import { fixtureAutorisee, lireVolumeFixture, type AutoriteFixture } from '../fixtures/api-mvp01-scopes';

const REFUS = { ok: false, erreur: 'lecture-refusee' };
function scenario() {
  const f = fixtureAutorisee();
  const lire = vi.fn((): unknown => f.agregat);
  const apres = vi.fn(() => structuredClone(f.autorite));
  return { ...f, lire, apres };
}
describe('API-MVP-01 capacité fictive - projection minimale', () => {
  it('lecture unique, aucune identité/scope/secret ni liste source ne sort', () => {
    const { demande, autorite, lire, apres } = scenario();
    const r = lireVolumeFixture(demande, autorite, lire, apres);
    expect(r.reponse).toEqual({
      ok: true,
      donnees: {
        version: 1,
        ressource: 'volume-7j',
        fenetreJours: 7,
        unite: 'm',
        etat: 'complet',
        valeur: 12000,
        motif: null,
      },
    });
    expect(JSON.stringify(r.reponse)).not.toMatch(
      /fixture-|"acteur"|"organisation"|"sujet"|"capacite"|"scope"|"source"|"sources"|"courriel"|"token"|"secret"/,
    );
    expect(lire).toHaveBeenCalledTimes(1);
    expect(apres).toHaveBeenCalledTimes(1);
    expect(autorite.utilisees).toEqual([]);
    expect(r.etat.utilisees).toEqual([demande.capacite]);
    expect(r.etat.requetes).toEqual([demande.requete]);
  });
  it.each([0, 1, 2100000])('volume complet %d conservé sans arrondi', (metres) => {
    const { demande, autorite, agregat, apres } = scenario();
    const r = lireVolumeFixture(demande, autorite, () => ({ ...agregat, metres }), apres);
    expect(r.reponse).toMatchObject({ ok: true, donnees: { etat: 'complet', valeur: metres, motif: null } });
  });
  it.each([
    ['absent', [], 'donnees-absentes'],
    ['partiel', ['fixture-direct'], 'couverture-partielle'],
  ])('abstention %s : null et non zéro', (etat, sources, motif) => {
    const { demande, autorite, agregat, apres } = scenario();
    const r = lireVolumeFixture(demande, autorite, () => ({ ...agregat, etat, sources, metres: null }), apres);
    expect(r.reponse).toEqual({
      ok: true,
      donnees: {
        version: 1,
        ressource: 'volume-7j',
        fenetreJours: 7,
        unite: 'm',
        etat: 'abstention',
        valeur: null,
        motif,
      },
    });
  });
  it.each([
    { metres: NaN },
    { metres: Infinity },
    { metres: -1 },
    { metres: 1.5 },
    { metres: 2100001 },
    { metres: null },
    { sources: [] },
    { sources: ['fixture-strava'] },
    { sources: ['fixture-direct', 'fixture-strava'] },
    { sources: ['fixture-sante'] },
    { sources: ['inconnu'] },
    { sources: ['fixture-direct', 'fixture-direct'] },
    { etat: 'partiel', metres: 0 },
    { etat: 'partiel', metres: 1200 },
    { etat: 'partiel', metres: null, sources: [] },
    { etat: 'absent', metres: 0, sources: [] },
    { etat: 'absent', metres: null },
    { etat: 'inconnu' },
    { sujet: 'fixture-sujet-b' },
    { organisation: 'fixture-orga-b' },
    { fenetre: { debut: '2026-12-02', finExclusive: '2026-12-09' } },
    { email: 'fixture' },
    { idInterne: 'fixture' },
    { raw: [1, 2] },
    { fc: 60 },
    { gps: [] },
    { score: 42 },
    { strava: [] },
  ])('agrégat invalide / non minimal refusé sans fuite : %j', (extra) => {
    const { demande, autorite, agregat, apres } = scenario();
    const r = lireVolumeFixture(demande, autorite, () => ({ ...agregat, ...extra }), apres);
    expect(r.reponse).toEqual(REFUS);
    expect(r.etat.utilisees).toContain(demande.capacite);
  });
});
describe('API-MVP-01 vérification portée et refus avant lecture', () => {
  it.each([
    null,
    {},
    'fixture',
    { version: 2 },
    { ressource: 'sante' },
    { ressource: 'strava' },
    { ressource: 'raw' },
    { scope: '*' },
    { scope: 'volume:write' },
    { scope: 'health:read' },
    { finalite: 'marketing' },
    { finalite: 'ia' },
    { operation: 'write' },
    { acteur: 'fixture-acteur-b' },
    { organisation: 'fixture-orga-b' },
    { sujet: 'fixture-sujet-b' },
    { capacite: 'fixture-cap-b' },
    { requete: 'id-externe' },
    { token: 'fixture' },
    { fenetre: { debut: '2026-12-01', finExclusive: '2026-12-09' } },
    { fenetre: { debut: '2026-12-02', finExclusive: '2026-12-09' } },
    { fenetre: { debut: '2026-02-30', finExclusive: '2026-03-09' } },
  ])('demande hors périmètre : %j', (extra) => {
    const { demande, autorite, lire, apres } = scenario();
    const brut =
      typeof extra === 'object' && extra !== null && Object.keys(extra).length ? { ...demande, ...extra } : extra;
    expect(lireVolumeFixture(brut, autorite, lire, apres).reponse).toEqual(REFUS);
    expect(lire).not.toHaveBeenCalled();
    expect(apres).not.toHaveBeenCalled();
    expect(autorite.utilisees).toEqual([]);
  });
  it('snapshot incomplet ou autorité absente : refus sans collecte', () => {
    const { demande, autorite, lire, apres } = scenario();
    Object.assign(autorite, { accord: undefined });
    expect(lireVolumeFixture(demande, autorite, lire, apres).reponse).toEqual(REFUS);
    expect(lire).not.toHaveBeenCalled();
  });
  const fautes: [string, (a: AutoriteFixture) => void][] = [
    [
      'liaison inactive',
      (a) => {
        a.liaison.actif = false;
      },
    ],
    [
      'autre orga',
      (a) => {
        a.liaison.organisation = 'fixture-orga-b';
      },
    ],
    [
      'autre acteur',
      (a) => {
        a.liaison.acteur = 'fixture-acteur-b';
      },
    ],
    [
      'accord refusé',
      (a) => {
        a.accord.accepte = false;
      },
    ],
    [
      'accord inactif',
      (a) => {
        a.accord.actif = false;
      },
    ],
    [
      'accord retiré',
      (a) => {
        a.accord.retireLe = a.maintenant;
      },
    ],
    [
      'accord ancien',
      (a) => {
        a.accord.accordVersion = 0;
      },
    ],
    [
      'génération remplacée',
      (a) => {
        a.accord.generation = 2;
      },
    ],
    [
      'accord autre sujet',
      (a) => {
        a.accord.sujet = 'fixture-sujet-b';
      },
    ],
    [
      'accord autre orga',
      (a) => {
        a.accord.organisation = 'fixture-orga-b';
      },
    ],
    [
      'accord autre acteur',
      (a) => {
        a.accord.acteur = 'fixture-acteur-b';
      },
    ],
    [
      'accord autre finalité',
      (a) => {
        Object.assign(a.accord, { finalite: 'autre' });
      },
    ],
    [
      'accord autre scope',
      (a) => {
        Object.assign(a.accord, { scope: '*' });
      },
    ],
    [
      'accord autre fenêtre',
      (a) => {
        a.accord.fenetre = { debut: '2026-11-01', finExclusive: '2026-11-08' };
      },
    ],
    [
      'capacité révoquée',
      (a) => {
        a.capacite.retireLe = a.maintenant;
      },
    ],
    [
      'capacité ancienne version',
      (a) => {
        a.capacite.accordVersion = 0;
      },
    ],
    [
      'capacité autre acteur',
      (a) => {
        a.capacite.acteur = 'fixture-acteur-b';
      },
    ],
    [
      'capacité autre orga',
      (a) => {
        a.capacite.organisation = 'fixture-orga-b';
      },
    ],
    [
      'capacité autre sujet',
      (a) => {
        a.capacite.sujet = 'fixture-sujet-b';
      },
    ],
    [
      'capacité autre ressource',
      (a) => {
        Object.assign(a.capacite, { ressource: 'sante' });
      },
    ],
    [
      'capacité autre fenêtre',
      (a) => {
        a.capacite.fenetre = { debut: '2026-11-01', finExclusive: '2026-11-08' };
      },
    ],
    [
      'expiration exacte',
      (a) => {
        a.maintenant = a.capacite.expireLe;
      },
    ],
    [
      'avant émission',
      (a) => {
        a.maintenant = '2026-12-07T23:59:59.999Z';
      },
    ],
    [
      'expiration dépassée',
      (a) => {
        a.maintenant = '2026-12-08T00:05:00.001Z';
      },
    ],
    [
      'durée excessive',
      (a) => {
        a.capacite.expireLe = '2026-12-08T00:05:00.001Z';
      },
    ],
    [
      'durée nulle',
      (a) => {
        a.capacite.expireLe = a.capacite.emisLe;
      },
    ],
    [
      'horloge invalide',
      (a) => {
        a.maintenant = '2026-02-30T00:00:00.000Z';
      },
    ],
    [
      'rejeu capacité',
      (a) => {
        a.utilisees.push('fixture-cap-a');
      },
    ],
    [
      'rejeu requête',
      (a) => {
        a.requetes.push('fixture-req-a');
      },
    ],
  ];
  it.each(fautes)('autorité refuse avant lecture : %s', (_nom, modifier) => {
    const { demande, autorite, lire, apres } = scenario();
    modifier(autorite);
    expect(lireVolumeFixture(demande, autorite, lire, apres).reponse).toEqual(REFUS);
    expect(lire).not.toHaveBeenCalled();
  });
});
describe('API-MVP-01 rejeu et retrait entre deux snapshots', () => {
  it('référence consommée refuse même requête et changement ID requête ; requête consommée refuse nouvelle capacité', () => {
    const { demande, autorite, lire, apres } = scenario();
    const r = lireVolumeFixture(demande, autorite, lire, apres);
    expect(r.reponse.ok).toBe(true);
    expect(lireVolumeFixture(demande, r.etat, lire, apres).reponse).toEqual(REFUS);
    expect(lireVolumeFixture({ ...demande, requete: 'fixture-req-b' }, r.etat, lire, apres).reponse).toEqual(REFUS);
    const nouvelle = structuredClone(r.etat);
    nouvelle.capacite.capacite = 'fixture-cap-b';
    expect(lireVolumeFixture({ ...demande, capacite: 'fixture-cap-b' }, nouvelle, lire, apres).reponse).toEqual(REFUS);
    expect(lire).toHaveBeenCalledTimes(1);
  });
  it.each([
    [
      'retrait accord',
      (a: AutoriteFixture) => {
        a.accord.retireLe = a.maintenant;
        a.accord.actif = false;
      },
    ],
    [
      'retrait capacité',
      (a: AutoriteFixture) => {
        a.capacite.retireLe = a.maintenant;
      },
    ],
    [
      'liaison retirée',
      (a: AutoriteFixture) => {
        a.liaison.actif = false;
      },
    ],
    [
      'expiration',
      (a: AutoriteFixture) => {
        a.maintenant = a.capacite.expireLe;
      },
    ],
    [
      'ancienne version',
      (a: AutoriteFixture) => {
        a.accord.accordVersion = 0;
      },
    ],
    [
      'réaccord génération',
      (a: AutoriteFixture) => {
        a.accord.generation = 2;
        a.capacite.generation = 2;
      },
    ],
    [
      'horloge rétrograde',
      (a: AutoriteFixture) => {
        a.maintenant = '2026-12-08T00:01:00.000Z';
      },
    ],
    [
      'autre échéance',
      (a: AutoriteFixture) => {
        a.capacite.expireLe = '2026-12-08T00:04:00.000Z';
      },
    ],
    [
      'rejeu concurrent simulé',
      (a: AutoriteFixture) => {
        a.utilisees.push('fixture-cap-a');
      },
    ],
  ] as const)('après collecte %s, aucun DTO', (_nom, modifier) => {
    const { demande, autorite, lire } = scenario();
    const a = structuredClone(autorite);
    modifier(a);
    const r = lireVolumeFixture(demande, autorite, lire, () => a);
    expect(lire).toHaveBeenCalledTimes(1);
    expect(r.reponse).toEqual(REFUS);
    expect(r.etat.utilisees).toContain(demande.capacite);
  });
  it('erreur collecte/autorité sans message brut ni réouverture', () => {
    const { demande, autorite, apres, lire } = scenario();
    const erreur = () => {
      throw new Error('fixture-data-privee');
    };
    const r = lireVolumeFixture(demande, autorite, erreur, apres);
    const r2 = lireVolumeFixture(demande, autorite, lire, erreur);
    for (const x of [r, r2]) {
      expect(x.reponse).toEqual(REFUS);
      expect(x.etat.utilisees).toContain(demande.capacite);
    }
    expect(lireVolumeFixture(demande, r.etat, lire, apres).reponse).toEqual(REFUS);
  });
  it('accord renouvelé sans nouvelle capacité refuse ; B a uniquement sa projection propre', () => {
    const a = scenario();
    const renouvelle = structuredClone(a.autorite);
    renouvelle.accord.generation = 2;
    expect(lireVolumeFixture(a.demande, renouvelle, a.lire, a.apres).reponse).toEqual(REFUS);
    const b = fixtureAutorisee();
    b.demande.sujet = 'fixture-sujet-b';
    b.demande.organisation = 'fixture-orga-b';
    b.demande.acteur = 'fixture-acteur-b';
    b.autorite.liaison = { acteur: b.demande.acteur, organisation: b.demande.organisation, actif: true };
    Object.assign(b.autorite.accord, {
      sujet: b.demande.sujet,
      organisation: b.demande.organisation,
      acteur: b.demande.acteur,
    });
    Object.assign(b.autorite.capacite, {
      sujet: b.demande.sujet,
      organisation: b.demande.organisation,
      acteur: b.demande.acteur,
    });
    b.agregat.sujet = b.demande.sujet;
    b.agregat.organisation = b.demande.organisation;
    b.agregat.metres = 22000;
    expect(
      lireVolumeFixture(
        b.demande,
        b.autorite,
        () => a.agregat,
        () => b.autorite,
      ).reponse,
    ).toEqual(REFUS);
    expect(
      lireVolumeFixture(
        b.demande,
        b.autorite,
        () => b.agregat,
        () => b.autorite,
      ).reponse,
    ).toMatchObject({ ok: true, donnees: { valeur: 22000 } });
    expect(
      lireVolumeFixture(
        a.demande,
        b.autorite,
        () => b.agregat,
        () => b.autorite,
      ).reponse,
    ).toEqual(REFUS);
  });
});
