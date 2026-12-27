import { describe, expect, it } from 'vitest';
import {
  appliquerProjection,
  JournalFixture,
  reconcilierFixture,
  SourceFixture,
  verifierFlux,
  type Etat,
  type Retrait,
} from '../fixtures/sec-p0b-durable-proof-reference';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-01T00:01:00.000Z';
const T2 = '2026-01-01T00:02:00.000Z';
const T3 = '2026-01-01T00:03:00.000Z';
const T4 = '2026-01-01T00:04:00.000Z';
// Clés publiques de test, jamais secrets ou identifiants réels.
const CLE = new Uint8Array(32).fill(7);
const ADAPT = new Uint8Array(32).fill(9);
const CLES = new Map([['fixture-1', CLE]]);
const accord = () => ({ accord: true, donneesHistoriques: true });
const initial = (): Etat => ({
  'fixture-a': { sante: accord(), recuperation: accord() },
  'fixture-b': { sante: accord(), recuperation: accord() },
});
const R1: Retrait = { version: 1, id: 'evt-a1', compte: 'fixture-a', finalite: 'sante', instant: T2 };
const R2: Retrait = { ...R1, id: 'evt-a2', finalite: 'recuperation', instant: T3 };
function scenario() {
  const journal = new JournalFixture('fixture-1', CLE);
  let source: SourceFixture | undefined = new SourceFixture(journal, initial());
  const copie = source.sauvegarde(T1);
  source.retraitLocal(R1);
  source.publier(R1.id);
  source.retraitLocal(R2);
  source.publier(R2.id, true); // commit durable, ack local perdu
  source.publier(R2.id); // replay identique
  source.reaccord('fixture-a', 'sante');
  source.retraitLocal(R1); // même id : ne purge pas une deuxième fois
  expect(source.etat['fixture-a']!.sante).toEqual({ accord: true, donneesHistoriques: false });
  source = undefined; // ancienne DB/outbox indisponible
  const attendues = { sauvegarde: copie.ancre, coupure: journal.coupure(T4) };
  return { copie, attendues, flux: journal.flux() };
}
describe('référence pure SEC-P0-B durable (sans I/O)', () => {
  it('rejoue deux retraits depuis journal seul, B intact, réaccord non restauré, preuve adaptée sans ouverture', () => {
    const { copie, attendues, flux } = scenario();
    const r = reconcilierFixture(copie.etat, flux, attendues, CLES, ADAPT);
    expect(r.etat['fixture-a']).toEqual({
      sante: { accord: false, donneesHistoriques: false },
      recuperation: { accord: false, donneesHistoriques: false },
    });
    expect(r.etat['fixture-b']).toEqual(copie.etat['fixture-b']);
    expect(copie.etat).toEqual(initial());
    expect(r.ouvertureReelle).toBe(false);
    expect(r.quarantaine).toBe(true);
    expect(r.enveloppe.preuve.retraits.map((e) => e.sequence)).toEqual([1, 2]);
    expect(appliquerProjection(r.etat, verifierFlux(flux, attendues, CLES))).toEqual(r.etat);
  });
  it('refuse coupure si transaction locale/outbox non publiée, même après perte de source', () => {
    const journal = new JournalFixture('fixture-1', CLE);
    let source: SourceFixture | undefined = new SourceFixture(journal, initial());
    source.sauvegarde(T1);
    source.retraitLocal(R1);
    source = undefined;
    expect(() => journal.coupure(T4)).toThrow();
    expect(() => journal.flux()).toThrow();
  });
  it('refuse coupure après réservation avant transaction locale, ou publication sans réservation', () => {
    const journal = new JournalFixture('fixture-1', CLE);
    new SourceFixture(journal, initial()).sauvegarde(T1);
    expect(() => journal.durable(R1)).toThrow();
    journal.reserve(R1);
    expect(() => journal.coupure(T4)).toThrow();
  });
  it('préserve un préfixe avant S, renumérote seulement après vérification du watermark global', () => {
    const journal = new JournalFixture('fixture-1', CLE);
    const source = new SourceFixture(journal, initial());
    const ancien = { ...R1, id: 'evt-ancien', compte: 'fixture-b', instant: T0 };
    source.retraitLocal(ancien);
    source.publier(ancien.id);
    const copie = source.sauvegarde(T1);
    source.retraitLocal(R1);
    source.publier(R1.id);
    const attendues = { sauvegarde: copie.ancre, coupure: journal.coupure(T4) };
    const flux = journal.flux();
    expect(flux.entrees[0]!.sequence).toBe(2);
    expect(flux.entrees[0]!.precedent).toBe(copie.ancre.tete);
    const r = reconcilierFixture(copie.etat, flux, attendues, CLES, ADAPT);
    expect(r.enveloppe.preuve.retraits[0]!.sequence).toBe(1);
    expect(r.etat['fixture-b']).toEqual(copie.etat['fixture-b']);
  });
  it('accepte une fenêtre vide uniquement avec deux ancres valides et identiques quant au curseur', () => {
    const journal = new JournalFixture('fixture-1', CLE);
    const copie = new SourceFixture(journal, initial()).sauvegarde(T1);
    const attendues = { sauvegarde: copie.ancre, coupure: journal.coupure(T4) };
    expect(verifierFlux(journal.flux(), attendues, CLES)).toEqual([]);
    expect(reconcilierFixture(copie.etat, journal.flux(), attendues, CLES, ADAPT).etat).toEqual(initial());
  });
  it('refuse doublon contradictoire en attente et après commit, ordre de publication incorrect', () => {
    const journal = new JournalFixture('fixture-1', CLE);
    journal.reserve(R1);
    expect(() => journal.reserve({ ...R1, compte: 'fixture-b' })).toThrow();
    journal.reserve(R2);
    expect(() => journal.durable(R2)).toThrow();
    journal.durable(R1);
    journal.durable(R1);
    expect(() => journal.durable({ ...R1, finalite: 'recuperation' })).toThrow();
  });
  it('refuse ancienne coupure authentique (rollback) malgré signature et chaîne valides', () => {
    const { attendues } = scenario();
    const ancien = new JournalFixture('fixture-1', CLE);
    const copie = new SourceFixture(ancien, initial()).sauvegarde(T1);
    expect(copie.ancre).toEqual(attendues.sauvegarde);
    ancien.coupure(T2);
    expect(() => verifierFlux(ancien.flux(), attendues, CLES)).toThrow();
  });
  it('refuse toute écriture nouvelle après coupure', () => {
    const journal = new JournalFixture('fixture-1', CLE);
    new SourceFixture(journal, initial()).sauvegarde(T1);
    journal.coupure(T4);
    expect(() => journal.reserve(R1)).toThrow();
  });
  it('refuse source de preuve, ancrages attendus ou clé absents', () => {
    const { attendues, flux } = scenario();
    expect(() => verifierFlux(undefined, attendues, CLES)).toThrow();
    expect(() => verifierFlux(flux, undefined, CLES)).toThrow();
    expect(() => verifierFlux(flux, attendues, new Map())).toThrow();
    expect(() => verifierFlux(flux, attendues, new Map([['fixture-1', ADAPT]]))).toThrow();
  });
  it.each([
    'omission',
    'suffixe',
    'permutation',
    'doublon',
    'alteration',
    'chaine',
    'sequence',
    'version',
    'version-ancre',
    'signature',
    'cle',
    'watermark',
    'ouvert',
    'extra',
  ])('refuse flux altéré : %s', (cas) => {
    const { attendues, flux } = scenario();
    switch (cas) {
      case 'omission':
        flux.entrees.splice(0, 1);
        break;
      case 'suffixe':
        flux.entrees.pop();
        break;
      case 'permutation':
        flux.entrees.reverse();
        break;
      case 'doublon':
        flux.entrees[1] = { ...flux.entrees[0]! };
        break;
      case 'alteration':
        flux.entrees[0]!.compte = 'fixture-b';
        break;
      case 'chaine':
        flux.entrees[1]!.precedent = 'f'.repeat(64);
        break;
      case 'sequence':
        flux.entrees[0]!.sequence = 900;
        break;
      case 'version':
        Object.assign(flux.entrees[0]!, { version: 2 });
        break;
      case 'version-ancre':
        Object.assign(flux.coupure, { version: 2 });
        break;
      case 'signature':
        flux.coupure.signature = 'f'.repeat(64);
        break;
      case 'cle':
        flux.coupure.cle = 'inconnue';
        break;
      case 'watermark':
        flux.sauvegarde.sequence = 1;
        break;
      case 'ouvert':
        Object.assign(flux.coupure, { ouverts: 1 });
        break;
      case 'extra':
        Object.assign(flux.entrees[0]!, { interdit: true });
        break;
    }
    expect(() => verifierFlux(flux, attendues, CLES)).toThrow();
  });
  it('refuse artefact différent et compte inconnu sans mutation partielle', () => {
    const { copie, attendues, flux } = scenario();
    const mauvais = initial();
    delete mauvais['fixture-b'];
    expect(() => reconcilierFixture(mauvais, flux, attendues, CLES, ADAPT)).toThrow();
    const etat = initial();
    const retraits = verifierFlux(flux, attendues, CLES);
    retraits[1]!.compte = 'fixture-inconnu';
    expect(() => appliquerProjection(etat, retraits)).toThrow();
    expect(etat).toEqual(copie.etat);
  });
});
