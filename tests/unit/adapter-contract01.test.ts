import { describe, expect, it } from 'vitest';
import { estConnecteur, secretsDuConnecteur, sortieDeSource } from '../../lib/domain/connecteurs';
import {
  appliquer,
  normaliser,
  ouvrirFixture,
  projectionsDedoublonnees,
  versActiviteRecue,
  type EvenementNormalise,
} from '../fixtures/adapter-contract01';

const T0 = '2026-11-01T01:30:00.000-04:00';
const T1 = '2026-11-01T07:30:00.000Z';
const T2 = '2026-11-01T08:30:00.000Z';
const m = (valeur: number, unite: string) => ({ valeur, unite, motif: null });
const absent = (motif = 'non-fourni') => ({ valeur: null, unite: null, motif });
const activite = () => ({
  id: 'fixture-act-a',
  debut: T0,
  fuseau: 'America/New_York',
  sport: 'running',
  distance: m(5, 'km'),
  active: m(30, 'min'),
  ecoulee: m(1800, 's'),
  denivelePositif: m(0, 'm'),
});
const event = (extra: Record<string, unknown> = {}) => ({
  version: 1,
  fournisseur: 'fixture-non-activable',
  liaison: 'fixture-lien-a',
  generation: 1,
  evenement: 'fixture-evt-a',
  revision: 1,
  emisLe: T1,
  source: 'fixture-cloud',
  amont: 'fixture-direct',
  type: 'upsert',
  activite: activite(),
  ...extra,
});
const eAct = (extra: Record<string, unknown>) => event({ activite: { ...activite(), ...extra } });
function ok(brut: unknown): EvenementNormalise {
  const n = normaliser(brut);
  if (!n.ok) throw new Error(n.raison);
  return n.evenement;
}
const ouvert = () => ouvrirFixture('fixture-lien-a', 1, ['fixture-cloud', 'fixture-native']);
describe('ADAPTER-CONTRACT-01 normalisation sans activation', () => {
  it('sépare les unités, normalise UTC et conserve offset fiable, zéro réel', () => {
    const e = ok(event());
    expect(e.type).toBe('upsert');
    expect(e.activite).toMatchObject({
      debut: '2026-11-01T05:30:00.000Z',
      fuseau: 'America/New_York',
      decalageSourceMin: -240,
      distance: m(5000, 'm'),
      active: m(1800, 's'),
      ecoulee: m(1800, 's'),
      denivelePositif: m(0, 'm'),
    });
    const p = versActiviteRecue(e);
    expect(p).toMatchObject({ distanceM: 5000, dureeS: 1800, deniveleM: 0, nom: 'Activité fictive' });
    expect(sortieDeSource(p!, new Date(T2))).toMatchObject({
      valeur: { distanceM: 5000, dureeS: 1800, sport: 'course' },
    });
    expect(estConnecteur('fixture-non-activable')).toBe(false);
    expect(secretsDuConnecteur('fixture-non-activable', {})).toEqual([]);
  });
  it('heure DST répétée avec -05:00 = autre instant, aucun regroupement calendaire inventé', () => {
    expect(ok(eAct({ debut: '2026-11-01T01:30:00.000-05:00' })).activite).toMatchObject({
      debut: '2026-11-01T06:30:00.000Z',
      decalageSourceMin: -300,
    });
    expect(normaliser(eAct({ debut: '2026-11-01T01:30:00.000-06:00' }))).toEqual({ ok: false, raison: 'temps' });
  });
  it.each([
    { distance: absent('non-mesure') },
    { distance: m(0, 'm') },
    { active: absent('non-autorise') },
    { ecoulee: absent('non-supporte') },
    { active: m(0, 's') },
    { ecoulee: m(1801, 's') },
    { distance: m(5000.5, 'm') },
    { active: m(30.005, 'min'), ecoulee: m(1800.3, 's') },
    { denivelePositif: m(2.5, 'm') },
    { sport: 'unknown' },
    { fuseau: null },
    { debut: null, fuseau: null },
  ])('abstention sans fabriquer un résumé existant : %j', (extra) => {
    const e = ok(eAct(extra));
    expect(versActiviteRecue(e)).toBeNull();
    expect(e.type).toBe('upsert');
  });
  it('dénivelé inconnu conserve null et motif avant adaptation', () => {
    const e = ok(eAct({ denivelePositif: absent('non-supporte') }));
    expect(e.activite).toMatchObject({ denivelePositif: absent('non-supporte') });
    expect(versActiviteRecue(e)?.deniveleM).toBeNull();
  });
  it.each([
    { distance: m(NaN, 'm') },
    { distance: m(Infinity, 'm') },
    { distance: m(-1, 'm') },
    { distance: m(301, 'km') },
    { distance: m(1, 'mi') },
    { active: m(73 * 60, 'min') },
    { denivelePositif: m(10001, 'm') },
    { active: m(1900, 's') },
    { distance: { valeur: null, unite: null, motif: null } },
    { distance: null },
    { distance: { valeur: 1, unite: 'm', motif: 'non-autorise' } },
  ])('mesure invalide refusée : %j', (extra) => {
    expect(normaliser(eAct(extra))).toEqual({ ok: false, raison: 'mesure' });
  });
  it.each([
    { debut: '2026-02-30T01:00:00.000Z' },
    { debut: '2026-11-01T01:30:00.000' },
    { debut: '2026-11-01T01:30:00.000-00:00' },
    { debut: '2026-11-01T01:30:00.000+15:00' },
    { debut: '2026-11-01T01:30:00.000+00:61' },
    { debut: '2026-11-01T24:00:00.000Z' },
    { debut: T2, fuseau: null },
    { fuseau: 'Not/AZone' },
    { fuseau: '+04:00' },
    { debut: null, fuseau: 'UTC' },
  ])('temps incohérent refusé : %j', (extra) => {
    expect(normaliser(eAct(extra))).toEqual({ ok: false, raison: 'temps' });
  });
  it.each(['fc', 'HRV', 'gps', 'sleep', 'nom', 'email', 'secret', 'compteExterne'])(
    'champ interdit %s non sérialisé',
    (champ) => {
      expect(normaliser(eAct({ [champ]: 'fixture' }))).toEqual({ ok: false, raison: 'schema' });
    },
  );
  it.each([
    { version: 2 },
    { fournisseur: 'strava' },
    { fournisseur: 'essai' },
    { liaison: 'user123' },
    { evenement: 'evt1' },
    { revision: 0 },
    { generation: 1.5 },
    { source: 'garmin' },
    { amont: 'arbitraire' },
    { token: 'fixture' },
    { type: 'revoke', activite: activite() },
  ])('enveloppe refusée : %j', (extra) => {
    expect(normaliser(event(extra)).ok).toBe(false);
  });
  it('date future relative à émission refusée, absence de fuseau ne choisit pas Montréal', () => {
    expect(normaliser(eAct({ debut: T2, fuseau: null })).ok).toBe(false);
    expect(ok(eAct({ fuseau: null })).activite).toMatchObject({ fuseau: null, decalageSourceMin: -240 });
  });
});
describe('ADAPTER-CONTRACT-01 réduction et provenance', () => {
  it('rejeu 100 fois, identité contradictoire et correction monotone', () => {
    const initial = ouvert();
    let etat = appliquer(initial, event()).etat;
    for (let i = 0; i < 100; i++) {
      const r = appliquer(etat, event());
      expect(r.verdict).toBe('ignore');
      etat = r.etat;
    }
    expect(projectionsDedoublonnees(etat)).toHaveLength(1);
    expect(projectionsDedoublonnees(initial)).toHaveLength(0);
    expect(appliquer(etat, eAct({ distance: m(6, 'km') })).verdict).toBe('conflit');
    const corrige = event({
      evenement: 'fixture-evt-c',
      revision: 2,
      emisLe: T2,
      activite: { ...activite(), distance: m(6, 'km') },
    });
    const r = appliquer(etat, corrige);
    expect(r.verdict).toBe('applique');
    expect(projectionsDedoublonnees(r.etat)[0]?.distanceM).toBe(6000);
    expect(appliquer(r.etat, event({ evenement: 'fixture-evt-old' })).verdict).toBe('ignore');
    expect(appliquer(r.etat, event({ evenement: 'fixture-evt-time', revision: 3 })).verdict).toBe('conflit');
  });
  it('suppression, replay et ancien upsert n’ouvrent pas une tombstone', () => {
    let etat = appliquer(ouvert(), event()).etat;
    const efface = event({
      evenement: 'fixture-evt-d',
      revision: 2,
      emisLe: T2,
      type: 'delete',
      activite: { id: 'fixture-act-a' },
    });
    etat = appliquer(etat, efface).etat;
    expect(projectionsDedoublonnees(etat)).toEqual([]);
    expect(JSON.stringify(etat)).not.toContain('"distance"');
    expect(appliquer(etat, efface).verdict).toBe('ignore');
    expect(appliquer(etat, event()).verdict).toBe('ignore');
    expect(appliquer(etat, event({ evenement: 'fixture-evt-old', revision: 3, emisLe: T2 })).verdict).toBe('ignore');
    expect(appliquer(etat, event({ activite: { ...activite(), id: 'fixture-act-b' } })).verdict).toBe('conflit');
  });
  it('delete avant upsert est tombstone, ancien delete ne détruit pas correction', () => {
    const efface = event({ type: 'delete', activite: { id: 'fixture-act-a' }, revision: 2 });
    const etat = appliquer(ouvert(), efface).etat;
    expect(appliquer(etat, event({ evenement: 'fixture-evt-b' })).verdict).toBe('ignore');
    expect(projectionsDedoublonnees(etat)).toEqual([]);
    const recent = appliquer(ouvert(), event({ revision: 3, emisLe: T2 })).etat;
    expect(appliquer(recent, { ...efface, evenement: 'fixture-evt-d' }).verdict).toBe('ignore');
    expect(projectionsDedoublonnees(recent)).toHaveLength(1);
  });
  it('retrait purge, génération ancienne refusée, réaccord ne ressuscite pas, B intact', () => {
    const a = appliquer(ouvert(), event()).etat;
    const b = appliquer(
      ouvrirFixture('fixture-lien-b', 1, ['fixture-cloud']),
      event({ liaison: 'fixture-lien-b' }),
    ).etat;
    const retrait = appliquer(a, event({ evenement: 'fixture-evt-r', type: 'revoke', activite: null }));
    expect(retrait.verdict).toBe('applique');
    expect(retrait.etat.actif).toBe(false);
    expect(JSON.stringify(retrait.etat)).not.toContain('"distance"');
    expect(projectionsDedoublonnees(retrait.etat)).toEqual([]);
    expect(appliquer(retrait.etat, event()).verdict).toBe('refus');
    expect(() => ouvrirFixture('fixture-lien-a', 1, ['fixture-cloud'], retrait.etat)).toThrow();
    const renouvelle = ouvrirFixture('fixture-lien-a', 2, ['fixture-cloud'], retrait.etat);
    expect(appliquer(renouvelle, event()).verdict).toBe('refus');
    expect(appliquer(renouvelle, event({ generation: 2 })).verdict).toBe('ignore');
    expect(projectionsDedoublonnees(b)).toHaveLength(1);
  });
  it('un retrait authentique simulé prime sur provenance et collision d’événement', () => {
    const etat = appliquer(ouvert(), event()).etat;
    const r = appliquer(etat, event({ type: 'revoke', activite: null, source: 'fixture-fichier', amont: 'inconnu' }));
    expect(r.verdict).toBe('applique');
    expect(r.etat.actif).toBe(false);
    expect(projectionsDedoublonnees(r.etat)).toEqual([]);
  });
  it.each(['fixture-strava', 'inconnu'])('source amont %s filtrée avant toute déduplication', (amont) => {
    const exclu = event({ amont, source: 'fixture-native', evenement: 'fixture-evt-x' });
    expect(versActiviteRecue(ok(exclu))).toBeNull();
    let etat = appliquer(ouvert(), exclu).etat;
    etat = appliquer(etat, event()).etat;
    expect(appliquer(etat, exclu).verdict).toBe('refus');
    expect(projectionsDedoublonnees(etat)).toMatchObject([{ distanceM: 5000 }]);
    expect(Object.keys(etat.ressources)).toEqual(['fixture-cloud:fixture-act-a']);
  });
  it('source non opt-in, liaison et génération discordantes ne modifient rien', () => {
    const etat = ouvert();
    for (const extra of [{ source: 'fixture-fichier' }, { liaison: 'fixture-lien-b' }, { generation: 2 }]) {
      const r = appliquer(etat, event(extra));
      expect(r.verdict).toBe('refus');
      expect(r.etat).toBe(etat);
    }
  });
  it('déduplique cloud/native même séance, ne réunit pas deux sports ou instants distincts', () => {
    let etat = appliquer(ouvert(), event()).etat;
    etat = appliquer(etat, event({ source: 'fixture-native', evenement: 'fixture-evt-n' })).etat;
    expect(projectionsDedoublonnees(etat)).toHaveLength(1);
    etat = appliquer(
      etat,
      event({
        source: 'fixture-native',
        evenement: 'fixture-evt-w',
        activite: { ...activite(), id: 'fixture-act-w', sport: 'walking' },
      }),
    ).etat;
    expect(projectionsDedoublonnees(etat)).toHaveLength(2);
    etat = appliquer(
      etat,
      event({
        evenement: 'fixture-evt-deux',
        activite: { ...activite(), id: 'fixture-act-deux', debut: '2026-11-01T01:30:00.000-05:00' },
      }),
    ).etat;
    expect(projectionsDedoublonnees(etat)).toHaveLength(3);
  });
});
