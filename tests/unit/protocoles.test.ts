import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  approbationEnVigueur,
  blocageDe,
  CODES_PROTOCOLE,
  PROTOCOLES,
  PROTOCOLES_DU_SITE,
  validerApprobation,
  type Approbation,
} from '@/lib/domain/protocoles';
import { locales } from '@/lib/i18n/locales';
import { textesProtocoles } from '@/lib/i18n/textes/protocoles';

/**
 * Un protocole approuvé ne change plus en silence : ses consignes, ses champs et ses sources ont une empreinte par
 * version. Changer l'un d'eux demande d'augmenter `version` (lib/domain/protocoles.ts), donc une nouvelle approbation.
 */
const EMPREINTES: Record<string, string> = {};

const APPROBATION: Approbation = {
  id: 'approbation-1',
  protocole: 'palier-fixe',
  version: 1,
  nom: 'Camille Exemple',
  qualite: 'Physiologiste de l’effort',
  reference: 'Courriel du 3 janvier 2027',
  approuveLe: '2027-01-03',
  creeLe: '2027-01-04T10:00:00.000Z',
  retireeLe: null,
};

describe('contenu des protocoles', () => {
  it.each(CODES_PROTOCOLE)('%s : le contenu correspond à sa version', (code) => {
    const { version, encadrement, maximal, champs, sources } = PROTOCOLES[code];
    const contenu = {
      encadrement,
      maximal,
      champs,
      sources,
      textes: locales.map((l) => textesProtocoles[l].protocoles[code]),
    };
    const empreinte = createHash('sha256').update(JSON.stringify(contenu)).digest('hex').slice(0, 16);
    expect(`${code}@${version}:${empreinte}`).toBe(EMPREINTES[code]);
  });

  it('un protocole du site cite au moins une étude ; un effort maximal ne se fait jamais seul', () => {
    for (const code of PROTOCOLES_DU_SITE) {
      const { sources, maximal, encadrement } = PROTOCOLES[code];
      expect(sources.length).toBeGreaterThan(0);
      for (const { url } of sources) expect(url).toMatch(/^https:\/\/(pubmed|pmc)\.ncbi\.nlm\.nih\.gov\//);
      if (maximal) expect(encadrement).not.toBe('seul');
    }
  });

  it('un test de laboratoire est encadré par un professionnel, et n’est pas un protocole du site', () => {
    expect(PROTOCOLES.laboratoire.encadrement).toBe('professionnel');
    expect(PROTOCOLES_DU_SITE as readonly string[]).not.toContain('laboratoire');
  });
});

describe('approbation d’un protocole', () => {
  it('vaut pour la version approuvée, tant qu’elle n’est pas retirée', () => {
    const version = PROTOCOLES['palier-fixe'].version;
    expect(approbationEnVigueur([{ ...APPROBATION, version }], 'palier-fixe')?.id).toBe('approbation-1');
    expect(approbationEnVigueur([{ ...APPROBATION, version: version + 1 }], 'palier-fixe')).toBeNull();
    expect(
      approbationEnVigueur([{ ...APPROBATION, version, retireeLe: '2027-02-01T10:00:00.000Z' }], 'palier-fixe'),
    ).toBeNull();
    expect(approbationEnVigueur([{ ...APPROBATION, version }], 'parole')).toBeNull();
  });

  it('demande un nom, une qualité, une date passée et une pièce', () => {
    const saisie = {
      protocole: 'parole',
      nom: '  Camille Exemple ',
      qualite: 'Kinésiologue',
      reference: 'Lettre signée du 3 janvier',
      date: '2027-01-03',
    };
    const valide = validerApprobation(saisie, '2027-01-04', 'fr');
    expect(valide.ok && valide.valeur).toEqual({
      protocole: 'parole',
      version: PROTOCOLES.parole.version,
      nom: 'Camille Exemple',
      qualite: 'Kinésiologue',
      reference: 'Lettre signée du 3 janvier',
      approuveLe: '2027-01-03',
    });
    const champs = (changements: Partial<typeof saisie>) => {
      const resultat = validerApprobation({ ...saisie, ...changements }, '2027-01-04', 'fr');
      return resultat.ok ? [] : resultat.erreurs.map(({ champ }) => champ);
    };
    expect(champs({ nom: ' ', qualite: '', reference: '', date: '2027-01-05' })).toEqual([
      'nom',
      'qualite',
      'reference',
      'date',
    ]);
    expect(champs({ nom: 'x'.repeat(121) })).toEqual(['nom']);
    // Un test de laboratoire suit le protocole du laboratoire : il n'y a rien à approuver ici.
    expect(champs({ protocole: 'laboratoire' })).toEqual(['protocole']);
  });
});

describe('ce qui empêche de proposer un test', () => {
  const libre = { approuve: true, coach: true, alerte: false };

  it('rien, une fois approuvé et encadré', () => {
    for (const code of CODES_PROTOCOLE) expect(blocageDe(code, libre)).toBeNull();
  });

  it('un protocole sans approbation, même avec un coach', () => {
    for (const code of PROTOCOLES_DU_SITE) expect(blocageDe(code, { ...libre, approuve: false })).toBe('a-approuver');
    expect(blocageDe('laboratoire', { ...libre, approuve: false })).toBeNull();
  });

  it('un effort maximal sans coach, ou pendant qu’une alerte attend', () => {
    expect(blocageDe('cinq-minutes', { ...libre, coach: false })).toBe('coach');
    expect(blocageDe('trente-minutes', { ...libre, alerte: true })).toBe('alerte');
    expect(blocageDe('palier-fixe', { approuve: true, coach: false, alerte: true })).toBeNull();
    expect(blocageDe('laboratoire', { approuve: false, coach: false, alerte: true })).toBeNull();
  });
});
