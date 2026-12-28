// SCI-03 F01–F12 — PostgreSQL réel, sur schémas isolés et uniquement synthétiques.
// La validation d'écriture PG n'est pas l'abstention de la lecture scientifique.
import { expect, it } from 'vitest';
import { lecturesEquivalentes } from '@/lib/science';
import { lireContratDomaineDe, lireContratIntelligenceDe, lireContratLabDe } from '@/lib/serveur/science';
import {
  C,
  CAS,
  PILES,
  ligneStockee,
  verifierLecture,
  verifierProvenanceSemaineDomaine,
  type Cas,
} from '../partages/sci03-charge-fixtures';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

const REFUS = {
  F06: { code: '23502', column: 'duree_s' }, // 0001 : durée NOT NULL
  F07: { code: '23514', constraint: 'sorties_rpe_check' }, // 0010 : RPE 1–10 ou null
} as const;

function motifRefus(id: string) {
  if (id === 'F06' || id === 'F07') return REFUS[id];
  return null;
}

// Une ligne rejetée à l'écriture n'est pas une séance connue du journal.
// La première séance valide reste 150, complète et comparable, sans inventer l'inconnue.
function attenduApresRefus(fixture: Cas): Cas {
  return {
    ...fixture,
    seances: fixture.seances.filter((s) => s.id !== 'd'),
    attendu: { valeur: 150, etat: 'complete', connues: 1, inconnues: 0 },
  };
}

decrireSiPostgres('SCI-03 : trois services réels sur PostgreSQL jetable', () => {
  it('provenance native de la semaine Domaine', async () => {
    const base = await stockagePostgresDeTest();
    try {
      await verifierProvenanceSemaineDomaine(base.stockage);
    } finally {
      await base.fermer();
    }
  });

  it.each(CAS)('$id : validation d’écriture, lectures canoniques et intégrité', async (fixture) => {
    const base = await stockagePostgresDeTest();
    const { stockage } = base;
    // F10 : le 27 UTC à 02 h est encore le 26 à Montréal.
    const maintenant = new Date(fixture.id === 'F10' ? '2026-12-27T02:00:00.000Z' : '2026-12-26T15:00:00.000Z');
    const options = { stockage, maintenant };
    try {
      await insererUsagers(stockage, usagerDeTest('sci03-ana'), usagerDeTest('sci03-temoin'));
      const lireStock = () => stockage.lire((d) => d.sorties.deAuteur('sci03-ana'));
      const lireTemoinStock = () => stockage.lire((d) => d.sorties.deAuteur('sci03-temoin'));
      const refus = motifRefus(fixture.id);
      const attendu = refus === null ? fixture : attenduApresRefus(fixture);

      // Les autres lignes légitimes et le témoin sont persistés dans une première transaction.
      await stockage.transaction(async (d) => {
        for (const s of attendu.seances) await d.sorties.inserer(ligneStockee(s));
        await d.sorties.inserer({ ...ligneStockee(C), id: 'temoin', auteurId: 'sci03-temoin' });
      });
      const avant = await lireStock();
      const avantTemoin = await lireTemoinStock();
      expect(avant).toHaveLength(attendu.seances.length);
      expect(avantTemoin).toHaveLength(1);
      if (refus !== null) {
        const invalide = fixture.seances.find((s) => s.id === 'd');
        expect(invalide).toBeDefined();
        // Les erreurs DB doivent être exactes, la transaction annulée, et non converties en un faux succès.
        await expect(stockage.transaction((d) => d.sorties.inserer(ligneStockee(invalide!)))).rejects.toMatchObject(
          refus,
        );
        expect((await lireStock()).find((s) => s.id === 'd')).toBeUndefined();
        expect(await lireStock()).toEqual(avant);
      }
      if (fixture.id === 'F12') {
        // Une colonne double precision sait représenter NaN. Contrairement au JSON, la valeur peut
        // être lue comme NaN ; le calcul doit s'abstenir sans modifier la ligne.
        expect(avant.find((s) => s.id === 'd')?.dureeS).toBeNaN();
      }
      const intel = await lireContratIntelligenceDe('sci03-ana', options);
      const lab = await lireContratLabDe('sci03-ana', options);
      const domaine = await lireContratDomaineDe('sci03-ana', options);
      const lectures = [intel.canonique.charge7, lab.lab.charge7, domaine.canonique.charge7];
      for (const [i, lecture] of lectures.entries()) {
        verifierLecture(lecture, attendu);
        expect(lecture.provenance.pile).toBe(PILES[i]);
        expect(lecturesEquivalentes(lectures[0]!, lecture)).toBe(true);
      }
      expect(intel.chargeNative).toMatchObject(attendu.attendu);
      expect(intel.chargeNative.sources).toEqual(intel.canonique.charge7.sources);
      expect(await lireStock()).toEqual(avant);
      expect(await lireTemoinStock()).toEqual(avantTemoin);
      const temoin = await lireContratIntelligenceDe('sci03-temoin', options);
      expect(temoin.canonique.charge7).toMatchObject({ valeur: 150, etat: 'complete', connues: 1, inconnues: 0 });
    } finally {
      await base.fermer();
    }
  });
});
