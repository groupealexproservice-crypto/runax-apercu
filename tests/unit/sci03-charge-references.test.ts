// SCI-03 F01–F12: synthetic reference fixtures, not physiological thresholds.
// Source: docs/science/phase3-lab-contract.md at e8d66b3e (see companion report).
import { describe, expect, it } from 'vitest';
import { chargeCumulee, chargeComparable } from '@/lib/domain/charge';
import { assemblerIntelligenceEtContrat } from '@/lib/intelligence/moteur';
import { lireChargeFenetre } from '@/lib/intelligence/charge-interne';
import {
  adapterDepuisDomaine,
  adapterDepuisIntelligence,
  adapterDepuisLab,
  envelopperChargeIntelligence,
  fenetreGlissante,
  lecturesEquivalentes,
  lireChargeFoster,
  optionsCanoniques,
  retenirSeances,
  valeurComparable,
} from '@/lib/science';
import { versJournalPourIa } from '@/lib/serveur/journal';
import type { SortieStockee } from '@/lib/serveur/modele';
import { lireContratDomaineDe, lireContratIntelligenceDe, lireContratLabDe } from '@/lib/serveur/science';
import { insererUsagers, stockageJsonDeTest, usagerDeTest } from '../partages/stockages';

import {
  A,
  B,
  C,
  CAS,
  COPIE,
  FENETRE,
  JOUR,
  PILES,
  ligneStockee,
  verifierLecture,
  verifierProvenanceSemaineDomaine,
} from '../partages/sci03-charge-fixtures';

const ADAPTATEURS = [adapterDepuisIntelligence, adapterDepuisLab, adapterDepuisDomaine] as const;

describe('SCI-03 : douze fixtures sur le noyau et les trois adaptateurs réels', () => {
  it.each(CAS)('$id : lecture, comparabilité, provenance et permutation', (fixture) => {
    const options = optionsCanoniques(fenetreGlissante(JOUR, 7));
    expect(options.fenetre).toEqual(FENETRE);
    const lecture = lireChargeFoster(fixture.seances, options);
    verifierLecture(lecture, fixture);
    expect(lecture.provenance).toEqual({ pile: 'core', fonction: 'lireChargeFoster' });
    const permutees = [...fixture.seances].reverse();
    expect(lireChargeFoster(permutees, options)).toEqual(lecture);
    for (const [i, adapter] of ADAPTATEURS.entries()) {
      const charge = adapter(fixture.seances, JOUR).charge7;
      verifierLecture(charge, fixture);
      expect(lecturesEquivalentes(lecture, charge)).toBe(true);
      expect(charge.fenetre).toEqual(lecture.fenetre);
      expect(charge.sources).toEqual(lecture.sources);
      expect(charge.provenance).toEqual({ pile: PILES[i], fonction: `adaptateur-${PILES[i]}` });
      expect(adapter(permutees, JOUR).charge7).toEqual(charge);
    }
    const { retenues } = retenirSeances(fixture.seances, options);
    expect(retenues).toHaveLength(fixture.attendu.connues + fixture.attendu.inconnues);
    expect(chargeCumulee(retenues)).toEqual(fixture.attendu);
    expect(lireChargeFenetre(retenues)).toEqual({ ...fixture.attendu, comparable: valeurComparable(lecture) });
    expect(chargeComparable(retenues)).toBe(valeurComparable(lecture));
  });

  it('F02 : couverture 2/3 et F04 : couverture absente ne donnent jamais un total comparable', () => {
    const options = optionsCanoniques(FENETRE);
    const partielle = lireChargeFoster(CAS[1]!.seances, options);
    expect(partielle.connues / (partielle.connues + partielle.inconnues)).toBe(2 / 3);
    expect(valeurComparable(partielle)).toBeNull();
    expect(lireChargeFoster(CAS[3]!.seances, options)).toMatchObject({
      valeur: null,
      etat: 'vide',
      connues: 0,
      inconnues: 0,
    });
  });
});

function lireProjection(sorties: SortieStockee[]) {
  return versJournalPourIa(sorties);
}
function assemblage(sorties: ReturnType<typeof lireProjection>) {
  return assemblerIntelligenceEtContrat({
    aujourdhui: JOUR,
    sorties,
    accordRecuperation: false,
    bilans: [],
    distanceCibleM: null,
    discipline: null,
    objectif: null,
    versionProfil: null,
    tests: [],
    seancesManquees: null,
  });
}

describe('SCI-03 : projection réelle du journal et moteur Intelligence', () => {
  it.each(CAS)('$id : filtres et marqueurs calculés par le journal, puis charge native et canonique', (fixture) => {
    const lignes = fixture.seances.map(ligneStockee);
    const projection = lireProjection(lignes);
    const { instantane, contrat } = assemblage(projection);
    expect(projection).toHaveLength(lignes.length);
    if (fixture.id === 'F08') {
      expect(projection.find((s) => s.id === COPIE.id)?.doublonDe).toBe(A.id);
    }
    if (fixture.id === 'F09') {
      // La sortie Strava ressemble exactement à B, mais ne doit pas en installer le doublon.
      expect(projection.find((s) => s.id === B.id)?.doublonDe).toBeNull();
    }
    verifierLecture(contrat.charge7, fixture);
    expect({
      valeur: instantane.charge7,
      etat: instantane.charge7Etat,
      connues: instantane.charge7Connues,
      inconnues: instantane.charge7Inconnues,
    }).toEqual(fixture.attendu);
    // Le moteur natif expose un compteur Strava du journal global, également dans ces fixtures.
    expect(instantane.stravaExclues).toBe(fixture.sources.stravaExclues);
    expect(assemblage(lireProjection([...lignes].reverse())).contrat.charge7).toEqual(contrat.charge7);
  });

  it('la provenance native couvre la fenêtre et les séances réellement retenues', () => {
    const { instantane } = assemblage(
      lireProjection([
        ligneStockee(A),
        ligneStockee({ ...B, origine: 'fichier', rpe: null }),
        ligneStockee(COPIE),
        ligneStockee({ ...C, id: 'strava-dans', origine: 'strava' }),
        ligneStockee({ ...C, id: 'strava-avant', origine: 'strava', date: FENETRE.debutExclus }),
        ligneStockee({ ...C, id: 'strava-apres', origine: 'strava', date: '2026-12-27' }),
        ligneStockee({ ...C, id: 'distance-invalide', origine: 'direct', distanceM: 0 }),
      ]),
    );
    expect(instantane.stravaExclues).toBe(2);
    expect(envelopperChargeIntelligence(instantane, FENETRE)).toMatchObject({
      valeur: 280,
      etat: 'partielle',
      connues: 1,
      inconnues: 1,
      sources: {
        origines: ['fichier', 'saisie'],
        sports: ['course'],
        manuelles: 1,
        importees: 1,
        stravaExclues: 1,
        doublonsIgnores: 1,
      },
    });
  });
});

describe('SCI-03 : trois services réels sur stockage JSON jetable', () => {
  it('provenance native de la semaine Domaine', async () => {
    const base = await stockageJsonDeTest();
    try {
      await verifierProvenanceSemaineDomaine(base.stockage);
    } finally {
      await base.fermer();
    }
  });

  it.each(CAS)('$id : même périmètre projeté persisté, sans réécriture', async (fixture) => {
    const base = await stockageJsonDeTest();
    const { stockage } = base;
    // F10 : le 27 UTC à 02 h est encore le 26 à Montréal.
    const maintenant = new Date(fixture.id === 'F10' ? '2026-12-27T02:00:00.000Z' : '2026-12-26T15:00:00.000Z');
    const options = { stockage, maintenant };
    try {
      await insererUsagers(stockage, usagerDeTest('sci03-ana'), usagerDeTest('sci03-temoin'));
      await stockage.transaction(async (d) => {
        for (const s of fixture.seances) await d.sorties.inserer(ligneStockee(s));
        await d.sorties.inserer({ ...ligneStockee(C), id: 'temoin', auteurId: 'sci03-temoin' });
      });
      const lireStock = () => stockage.lire((d) => d.sorties.deAuteur('sci03-ana'));
      const avant = await lireStock();
      expect(avant).toHaveLength(fixture.seances.length);
      if (fixture.id === 'F06') expect(avant.find((s) => s.id === 'd')?.dureeS).toBeUndefined();
      if (fixture.id === 'F07') expect(avant.find((s) => s.id === 'd')?.rpe).toBe(11);
      if (fixture.id === 'F12') expect(avant.find((s) => s.id === 'd')?.dureeS).toBeNull();
      const intel = await lireContratIntelligenceDe('sci03-ana', options);
      const lab = await lireContratLabDe('sci03-ana', options);
      const domaine = await lireContratDomaineDe('sci03-ana', options);
      const lectures = [intel.canonique.charge7, lab.lab.charge7, domaine.canonique.charge7];
      for (const [i, lecture] of lectures.entries()) {
        verifierLecture(lecture, fixture);
        expect(lecture.provenance.pile).toBe(PILES[i]);
        expect(lecturesEquivalentes(lectures[0]!, lecture)).toBe(true);
      }
      expect(intel.chargeNative).toMatchObject(fixture.attendu);
      expect(intel.chargeNative.sources).toEqual(intel.canonique.charge7.sources);
      expect(await lireStock()).toEqual(avant);
      const temoin = await lireContratIntelligenceDe('sci03-temoin', options);
      expect(temoin.canonique.charge7).toMatchObject({ valeur: 150, etat: 'complete', connues: 1, inconnues: 0 });
    } finally {
      await base.fermer();
    }
  });
});
