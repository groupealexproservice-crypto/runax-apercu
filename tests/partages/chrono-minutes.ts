import { describe, expect, it } from 'vitest';
import { clock, duration } from '@/lib/domain/activite-fusion';
import { semainesDe } from '@/lib/domain/fenetres';
import { DUREE_MAX_S, validerSortie } from '@/lib/domain/sorties';
import { creerSortie, journalDe } from '@/lib/serveur/journal';
import { insererUsagers, usagerDeTest, type FabriqueStockage } from './stockages';

const JOUR = '2026-12-12';
const valider = (duree: string, date = JOUR) =>
  validerSortie(
    {
      date,
      type: 'longue',
      titre: 'Chrono fictif',
      distance: '100',
      duree,
      denivele: '',
      notes: '',
    },
    JOUR,
  );

export function suiteChronoMinutes(fabrique: FabriqueStockage) {
  describe('CHRONO-MINUTES-01', () => {
    it('préserve le seuil 999:59 → 1000:00 et la borne 72h', () => {
      for (const [s, representation] of [
        [59999, '999:59'],
        [60000, '1000:00'],
        [259200, '4320:00'],
      ] as const) {
        expect(clock(s)).toBe(representation);
        expect(duration(representation)).toBe(s);
        const resultat = valider(representation);
        expect(resultat.ok && resultat.valeur.dureeS).toBe(s);
      }
    });
    it('aller-retour exact des secondes entières du journal', () => {
      for (let s = 1; s <= DUREE_MAX_S; s++) {
        if (duration(clock(s)) !== s) throw new Error('Aller-retour perdu à ' + s);
      }
    });
    it('heures, zéro, syntaxe invalide et limite du journal distincte du parseur', () => {
      expect(duration('16:40:00')).toBe(60000);
      expect(duration('72:00:00')).toBe(259200);
      expect(duration('999:59:59')).toBe(3599999);
      for (const texte of [
        '1000:00:00',
        '10000:00',
        '1:60',
        '1:60:00',
        '1:00:60',
        '0:00',
        '-1:00',
        '1:2',
        '1.5:00',
        '1:00:00:00',
      ]) {
        expect(() => duration(texte)).toThrow();
      }
      for (const texte of ['4320:01', '72:00:01', '999:59:59']) {
        const resultat = valider(texte);
        expect(resultat.ok).toBe(false);
        if (!resultat.ok) expect(resultat.erreurs.map((e) => e.champ)).toContain('duree');
      }
    });
    it('temps des autres appelants : représentation minutes identique à heures, sans changement des unités', () => {
      expect(duration('1000:00')).toBe(duration('16:40:00'));
      expect(duration('4320:00')).toBe(duration('72:00:00'));
      expect(duration('4:30')).toBe(270);
    });
    it('vrai journal : validation puis écriture et total exact, compte témoin intact', async () => {
      const base = await fabrique();
      try {
        const stockage = base.stockage;
        const options = { stockage, maintenant: new Date(JOUR + 'T15:00:00Z') };
        await insererUsagers(stockage, usagerDeTest('chrono-a'), usagerDeTest('chrono-b'));
        for (const [texte, date, s] of [
          ['999:59', '2026-12-10', 59999],
          ['1000:00', '2026-12-11', 60000],
          ['4320:00', JOUR, 259200],
        ] as const) {
          const resultat = valider(texte, date);
          if (!resultat.ok) throw new Error('Durée valide refusée : ' + texte);
          expect(resultat.valeur.dureeS).toBe(s);
          await creerSortie('chrono-a', resultat.valeur, 'saisie', options);
        }
        const journal = await journalDe('chrono-a', options);
        expect(journal.map((s) => s.dureeS).sort((a, b) => a - b)).toEqual([59999, 60000, 259200]);
        expect(semainesDe(journal, JOUR, 1)[0]).toMatchObject({ dureeS: 379199, dureeCourseS: 379199, seances: 3 });
        expect(await journalDe('chrono-b', options)).toEqual([]);
      } finally {
        await base.fermer();
      }
    });
  });
}
